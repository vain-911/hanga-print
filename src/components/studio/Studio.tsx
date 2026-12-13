"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Canvas as FCanvas, FabricObject } from "fabric";
import { createPortal, flushSync } from "react-dom";
import { openStudioDraft, StudioAutosave, type DraftData, type DraftStatus } from "./studioDraft";
import { ArtworkHistory, isArtwork, type ArtObject } from "./artworkHistory";
import { Icon } from "@/components/Icon";
import { fullTeeArea, onTee, sleevePoint, teeOutlines } from "@/lib/teePanels";
import { rwf } from "@/lib/format";
import { LOW_DPI_BLOCK, LOW_DPI_WARN, MAX_QTY_PER_LINE, PRINT_DPI } from "@/lib/config";
import type { ColorOption, PrintArea, DesignSide } from "@/db/schema";
import type { DragMode } from "./previewModel";
import type { PreviewArtwork } from "./ProductPreview";

const ProductPreview = dynamic(() => import("./ProductPreview"), {
  ssr: false,
  loading: () => (
    <div role="status" className="mx-auto grid aspect-square w-full max-w-[490px] place-items-center rounded-[10px] bg-stock text-sm text-slate">
      Loading 3D preview…
    </div>
  ),
});

type StudioProduct = {
  id: string; slug: string; name: string; kind: string; basePrice: number;
  colors: ColorOption[]; sizes: string[]; printAreas: PrintArea[]; leadTime: string;
};
type SavedDesign = {
  itemId: string; designId: string; color: string; size: string | null; quantity: number; uploadCount: number;
  sides: Pick<DesignSide, "side" | "canvas">[];
};

type PrintIssue = { side: PrintArea["side"]; layer: ArtObject; label: string; outside: boolean; dpi: number | null };
type SideState = { issues: PrintIssue[]; count: number; outOfBounds: boolean; minDpi: number | null };
const W = 800; // logical canvas size (mockup coordinate space)
const FONTS = [
  { label: "Outfit", value: "Outfit" },
  { label: "Brush", value: "Caveat Brush" },
  { label: "Serif", value: "Georgia" },
  { label: "Mono", value: "Courier New" },
  { label: "Bold", value: "Arial Black" },
];
const TEXT_COLORS = ["#17191F", "#FFFFFF", "#2448D8", "#F4A340", "#DC2626", "#15803D", "#7A1F2B", "#D9C9A8"];
const MAX_UPLOAD = 15 * 1024 * 1024;

function artworkDocument(canvas: FCanvas) {
  return { objects: canvas.getObjects().filter(isArtwork).map(layer => {
    const object: Record<string, unknown> = { ...layer.toObject(), hhArt: true };
    if (layer.type === "image") {
      object.hhUpload = layer.hhUpload;
      object.hhNatW = layer.hhNatW;
      object.src = `upload:${layer.hhUpload}`;
    }
    return object;
  }) };
}

const draftMessages: Record<DraftStatus, string> = {
  idle: "Progress saves on this device.",
  restored: "Draft restored from this device.",
  saving: "Saving changes…",
  saved: "Saved on this device.",
  failed: "Changes couldn’t be saved on this device.",
  unavailable: "Device storage is unavailable. Keep this page open to keep your edits.",
  conflict: "Another tab changed this draft. Reload to open the saved version, or add this design to your cart.",
};

export default function Studio({ product, initialColor, saved }: { product: StudioProduct; initialColor?: string; saved?: SavedDesign }) {
  const tee = product.kind === "tee";
  const areas = useMemo(() => tee ? product.printAreas.map(fullTeeArea) : product.printAreas, [product.printAreas, tee]);
  const kind = product.kind === "mug" || product.kind === "tee" ? product.kind : null;
  const [previewMode, setPreviewMode] = useState<"edit" | "preview">(kind ? "preview" : "edit");
  const [color, setColor] = useState(product.colors.find((c) => c.key === (saved?.color ?? initialColor))?.key ?? product.colors[0].key);
  const [side, setSide] = useState<PrintArea["side"]>(areas[0].side);
  const activeSide = useRef(side);
  activeSide.current = side;
  const [previewView, setPreviewView] = useState({ side: areas[0].side, angle: tee && !saved ? Math.PI / 8 : 0 });
  const [size, setSize] = useState<string | null>(saved?.size ?? null);
  const [qty, setQty] = useState(saved?.quantity ?? 1);
  const [sides, setSides] = useState<Record<string, SideState>>(() => Object.fromEntries(areas.map((a) => [a.side, { issues: [], count: 0, outOfBounds: false, minDpi: null }])));
  const [selected, setSelected] = useState<ArtObject | null>(null);
  const [, force] = useState(0);
  const [toolHost, setToolHost] = useState<HTMLDivElement | null>(null);
  const histories = useRef<Record<string, ArtworkHistory>>({});
  const [dragMode, setDragMode] = useState<DragMode>("move");
  const dragModeRef = useRef<DragMode>("move");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [draftStatus, setDraftStatus] = useState<DraftStatus>("idle");
  const [offline, setOffline] = useState(false);
  const autosave = useRef<StudioAutosave | null>(null);
  const draftOptions = useRef({ color, size, quantity: qty, side, mode: previewMode });
  useLayoutEffect(() => {
    draftOptions.current = { color, size, quantity: qty, side, mode: previewMode };
    autosave.current?.changed();
  }, [color, size, qty, side, previewMode]);

  const [error, setError] = useState<string | null>(null);

  const textField = useRef<HTMLInputElement>(null);
  const holders = useRef<Record<string, HTMLDivElement | null>>({});
  const wrap = useRef<HTMLDivElement | null>(null);
  const canvases = useRef<Record<string, FCanvas>>({});
  const guides = useRef<Record<string, FabricObject>>({});
  const guideStroke = useRef("#172244");
  const uploads = useRef<File[]>([]);
  const localUrls = useRef(new Set<string>());
  const fabricRef = useRef<typeof import("fabric") | null>(null);
  const onArtwork = useRef<((side: PrintArea["side"]) => void) | null>(null);

  const area = (s: string) => areas.find((a) => a.side === s)!;

  /** Recompute validation for one side. */
  const evaluate = useCallback((s: PrintArea["side"], duringGesture = false) => {
    const c = canvases.current[s];
    if (!c || histories.current[s]?.restoring) return;
    const a = area(s);
    const r = a.rect;
    let out = false;
    let minDpi: number | null = null;
    const arts = c.getObjects().filter(isArtwork).filter(o => o.text === undefined || o.text.trim().length > 0);
    const issues: PrintIssue[] = [];
    for (const [index, o] of arts.entries()) {
      let outside = false, dpi: number | null = null;
      if (tee) {
        outside = !onTee(s, o.getCenterPoint());
      } else {
        const bounds = o.getBoundingRect();
        if (bounds.left < r.x - 2 || bounds.top < r.y - 2 || bounds.left + bounds.width > r.x + r.w + 2 || bounds.top + bounds.height > r.y + r.h + 2) outside = true;
      }
      if (o.type === "image" && o.hhNatW) {
        const widthCm = o.getScaledWidth() / r.w * a.widthCm;
        const heightCm = o.getScaledHeight() / r.h * a.heightCm;
        dpi = 2.54 * Math.min(o.hhNatW / widthCm, o.height / heightCm);
        minDpi = minDpi === null ? Math.round(dpi) : Math.min(minDpi, Math.round(dpi));
      }
      out ||= outside;
      if (outside || (dpi !== null && Math.round(dpi) < LOW_DPI_WARN)) {
        const label = o.text?.trim() || `Image ${index + 1}`;
        issues.push({ side: s, layer: o, label, outside, dpi });
      }
    }
    const guide = guides.current[s];
    if (guide) {
      guide.set({ stroke: out ? "#C93441" : guideStroke.current });
      c.bringObjectToFront(guide);
    }
    c.requestRenderAll();
    onArtwork.current?.(s);
    autosave.current?.changed(duringGesture);
    setSides((prev) => ({ ...prev, [s]: { issues, count: arts.length, outOfBounds: out, minDpi } }));
  }, [areas]); // eslint-disable-line react-hooks/exhaustive-deps

  const previewArtwork = useMemo<PreviewArtwork>(() => ({
    subscribe(listener) {
      onArtwork.current = listener;
      return () => {
        onArtwork.current = null;
      };
    },
    snapshot(side) {
      const printArea = areas.find((entry) => entry.side === side);
      if (!printArea) return null;
      const c = canvases.current[side];
      if (!c?.getObjects().some(isArtwork)) return null;
      const { x, y, w, h } = printArea.rect;
      const zoom = c.getZoom();
      const { backgroundColor, backgroundImage } = c;
      const active = c.getActiveObject();
      const editing = active instanceof fabricRef.current!.IText && active.isEditing ? active : null;
      c.backgroundColor = "";
      c.backgroundImage = undefined;
      // Keep Fabric from drawing the text cursor on the editor during export.
      if (editing) editing.isEditing = false;
      try {
        // Fabric accepts crop coordinates in viewport pixels. Cancel its
        // responsive zoom so the texture always covers the same print area.
        return c.toCanvasElement(768 / (w * zoom), {
          left: x * zoom, top: y * zoom, width: w * zoom, height: h * zoom, filter: isArtwork,
        });
      } finally {
        c.backgroundColor = backgroundColor;
        c.backgroundImage = backgroundImage;
        if (editing) editing.isEditing = true;
      }
    },
    findTarget(point) {
      const { side, x, y } = point;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      const rect = areas.find((entry) => entry.side === side)?.rect;
      const c = canvases.current[side];
      const fabric = fabricRef.current;
      if (!rect || !c || !fabric) return;
      const anchor = new fabric.Point(rect.x + x * rect.w, rect.y + y * rect.h);
      const viewport = anchor.transform(c.viewportTransform);
      const object = c.getObjects().reverse().find((object) => (
        isArtwork(object) && object.visible && object.containsPoint(anchor)
        && (object.type !== "image" || !c.isTargetTransparent(object, viewport.x, viewport.y))
      ));
      if (!object) return;

      const mode = dragModeRef.current;
      const start = object.getXY();
      const centre = object.getCenterPoint();
      const scaleX = object.scaleX, scaleY = object.scaleY, angle = object.angle;
      const bounds = object.getBoundingRect();
      const minX = rect.x - bounds.left;
      const minY = rect.y - bounds.top;
      const maxX = rect.x + rect.w - bounds.left - bounds.width;
      const maxY = rect.y + rect.h - bounds.top - bounds.height;
      return {
        select() {
          const active = c.getActiveObject();
          if (active instanceof fabric.IText && active.isEditing) active.exitEditing();
          setSide(side);
          c.setActiveObject(object);
          c.requestRenderAll();
          setSelected(object as ArtObject);
        },
        finish() { autosave.current?.changed(); histories.current[side]?.commit(); force(n => n + 1); },
        move(next) {
          if (c.getActiveObject() !== object) return;
          const dx = (next.x - x) * rect.w;
          if (mode !== "move") {
            if (mode === "rotate") object.rotate(angle + (next.x - x) * 180);
            else {
              const factor = Math.max(0.1, Math.min(5, Math.exp(2.4 * (next.x - x))));
              object.set({ scaleX: scaleX * factor, scaleY: scaleY * factor });
            }
            object.setPositionByOrigin(centre, "center", "center");
            object.setCoords();
            evaluate(side, true);
            return;
          }
          const dy = (next.y - y) * rect.h;
          // Fit each axis independently. Oversize artwork can still be
          // repositioned, and the existing print checks flag it for resizing.
          if (tee && !onTee(side, { x: centre.x + dx, y: centre.y + dy })) return;
          const left = start.x + (!tee && minX <= maxX ? Math.max(minX, Math.min(maxX, dx)) : dx);
          const top = start.y + (!tee && minY <= maxY ? Math.max(minY, Math.min(maxY, dy)) : dy);
          const position = object.getXY();
          if (position.x === left && position.y === top) return;
          object.setXY(new fabric.Point(left, top));
          object.setCoords();
          evaluate(side, true);
        },
      };
    },
  }), [areas, evaluate, tee]);

  /* ---------- set up one fabric canvas per print side ---------- */
  useEffect(() => {
    let disposed = false;
    let store: Awaited<ReturnType<typeof openStudioDraft>> | undefined;
    const urls = localUrls.current;
    const onVisibility = () => { if (document.hidden) autosave.current?.flush(); };
    const onPageHide = () => autosave.current?.flush();
    const onConnection = () => { setOffline(!navigator.onLine); autosave.current?.flush(); };
    onConnection();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("online", onConnection);
    window.addEventListener("offline", onConnection);
    (async () => {
      const fabric = await import("fabric");
      fabricRef.current = fabric;
      await Promise.all(["Outfit", "Caveat Brush"].map((f) => document.fonts.load(`40px "${f}"`).catch(() => null)));
      if (disposed) return;
      const key = JSON.stringify([product.id, saved?.itemId ?? null, saved?.designId ?? null]);
      try {
        store = await openStudioDraft(key);
      } catch {
        if (!disposed) setDraftStatus("unavailable");
      }
      if (disposed) { store?.close(); return; }
      const draft = store?.data;
      if (draft) {
        const options = {
          color: product.colors.some(c => c.key === draft.color) ? draft.color : color,
          size: draft.size && product.sizes.includes(draft.size) ? draft.size : null,
          quantity: Math.max(1, Math.min(MAX_QTY_PER_LINE, draft.quantity)),
          side: areas.find(a => a.side === draft.side)?.side ?? areas[0].side,
          mode: draft.mode,
        };
        draftOptions.current = options;
        setColor(options.color);
        setSize(options.size);
        setQty(options.quantity);
        setSide(options.side);
        setPreviewView({ side: options.side, angle: 0 });
        setPreviewMode(options.mode);
        uploads.current = store!.files;
      }
      for (const a of areas) {
        const holder = holders.current[a.side];
        if (!holder || canvases.current[a.side]) continue;
        const el = document.createElement("canvas");
        holder.appendChild(el);
        const c = new fabric.Canvas(el, { width: W, height: W, preserveObjectStacking: true, selection: false, selectionKey: null, targetFindTolerance: 2, backgroundColor: "#FAF9F6" });
        const guideStyle = { fill: "transparent", stroke: guideStroke.current, strokeWidth: 2.4,
          strokeDashArray: [8, 6], selectable: false, evented: false, excludeFromExport: true };
        const guide = tee ? new fabric.Polygon(teeOutlines[a.side], guideStyle) : new fabric.Rect({
          ...guideStyle, left: a.rect.x, top: a.rect.y, width: a.rect.w, height: a.rect.h,
          originX: "left", originY: "top",
        });
        c.add(guide);
        guides.current[a.side] = guide;
        canvases.current[a.side] = c;
        const ev = () => evaluate(a.side);
        c.on("object:modified", () => { histories.current[a.side]?.commit(); ev(); });
        c.on("text:editing:exited", () => { histories.current[a.side]?.commit(); ev(); });
        const moving = () => evaluate(a.side, true);
        c.on("object:moving", moving);
        c.on("object:scaling", moving);
        c.on("object:rotating", moving);
        c.on("object:added", ({ target }) => {
          if (tee && isArtwork(target) && !target.clipPath) {
            // The clip is rebuilt on restore and remains fixed while the layer moves.
            target.set({ clipPath: new fabric.Polygon(teeOutlines[a.side], {
              absolutePositioned: true, strokeWidth: 0, excludeFromExport: true,
            }) });
          }
          ev();
        });
        c.on("object:removed", ev);
        if (kind) c.on("text:changed", ev);
        c.on("selection:created", (e) => setSelected((e.selected?.[0] as ArtObject) ?? null));
        c.on("selection:updated", (e) => setSelected((e.selected?.[0] as ArtObject) ?? null));
        c.on("selection:cleared", () => setSelected(null));
      }
      resize();
      await loadBackgrounds(draftOptions.current.color);
      if (disposed) return;
      const fileUrls = uploads.current.map(file => {
        const url = URL.createObjectURL(file);
        urls.add(url);
        return url;
      });
      for (const entry of draft?.sides ?? saved?.sides ?? []) {
        const canvas = canvases.current[entry.side];
        const document = entry.canvas as { objects?: Record<string, unknown>[] } | null;
        if (!canvas || !Array.isArray(document?.objects)) continue;
        const objects = document.objects.filter((object) => ["image", "itext", "i-text", "text"].includes(String(object.type).toLowerCase())).map((object) => {
          if (String(object.type).toLowerCase() !== "image") return object;
          const index = object.hhUpload;
          const existing = saved?.uploadCount ?? 0;
          if (!Number.isInteger(index) || Number(index) < 0 || Number(index) >= existing + fileUrls.length) {
            throw new Error("A saved image could not be restored.");
          }
          return { ...object, src: Number(index) < existing
            ? `/api/media/design/${saved!.designId}?upload=${index}` : fileUrls[Number(index) - existing] };
        });
        const restored = await fabric.util.enlivenObjects<ArtObject>(objects);
        if (disposed) return;
        for (const [index, object] of restored.entries()) {
          object.hhArt = true;
          if (object.type === "image") {
            object.hhUpload = Number(objects[index].hhUpload);
            object.hhNatW = Number(objects[index].hhNatW) || object.width;
          }
          canvas.add(object);
          object.setCoords();
        }
        evaluate(entry.side);
      }
      if (!disposed) {
        for (const a of areas) histories.current[a.side] = new ArtworkHistory(canvases.current[a.side]);
        if (store) {
          const snapshot = (): DraftData => ({
            ...draftOptions.current,
            sides: areas.map(a => ({ side: a.side, canvas: artworkDocument(canvases.current[a.side]) })),
          });
          autosave.current = new StudioAutosave(store, snapshot, () => uploads.current, setDraftStatus);
          setDraftStatus(draft ? "restored" : "idle");
        }
        setReady(true);
      }
    })().catch(() => { if (!disposed) setError("The design could not be loaded. Refresh this page to try again."); });
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("online", onConnection);
      window.removeEventListener("offline", onConnection);
      if (autosave.current) autosave.current.close();
      else store?.close();
      autosave.current = null;
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
      Object.values(canvases.current).forEach((c) => c.dispose());
      canvases.current = {};
      histories.current = {};
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const resize = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    const w = Math.min(el.clientWidth, 490);
    if (w === 0) return;
    for (const c of Object.values(canvases.current)) {
      c.setDimensions({ width: w, height: w });
      c.setZoom(w / W);
    }
  }, []);
  useEffect(() => {
    const ro = new ResizeObserver(resize);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [resize]);

  const backgroundVersion = useRef(0);
  const loadBackgrounds = useCallback(async (colorKey: string) => {
    const fabric = fabricRef.current;
    if (!fabric) return;
    const version = ++backgroundVersion.current;
    const hex = product.colors.find((option) => option.key === colorKey)?.hex ?? "#FFFFFF";
    const [red, green, blue] = (hex.match(/[\da-f]{2}/gi) ?? ["FF", "FF", "FF"]).map((value) => parseInt(value, 16));
    guideStroke.current = 0.2126 * red + 0.7152 * green + 0.0722 * blue < 150 ? "#FFFFFF" : "#172244";
    for (const a of areas) {
      const c = canvases.current[a.side];
      if (!c) continue;
      const img = await fabric.FabricImage.fromURL(`${a.mockup}-${colorKey}.webp`);
      img.scale(W / (img.width || W));
      if (canvases.current[a.side] !== c || version !== backgroundVersion.current) return;
      c.backgroundImage = img;
      evaluate(a.side);
    }
  }, [areas, evaluate, product.colors]);

  useEffect(() => {
    if (ready && !offline) loadBackgrounds(color).catch(() => setError("Couldn’t load the product photo. Reconnect and try again."));
  }, [color, ready, offline, loadBackgrounds]);

  // Only the visible side keeps a selection.
  useEffect(() => {
    for (const [s, c] of Object.entries(canvases.current)) if (s !== side) { c.discardActiveObject(); c.requestRenderAll(); }
    setSelected((canvases.current[side]?.getActiveObject() as ArtObject | undefined) ?? null);
  }, [side]);

  const current = () => canvases.current[side];

  /* ---------- tools ---------- */
  const placeCentered = (o: ArtObject, maxFrac = 0.8) => {
    const r = product.printAreas.find(a => a.side === side)!.rect;
    const scale = Math.min((r.w * maxFrac) / (o.width || 1), (r.h * maxFrac) / (o.height || 1), 1e9);
    o.set({ originX: "center", originY: "center", left: r.x + r.w / 2, top: r.y + r.h / 2 });
    o.scale(scale);
    o.set({ cornerColor: "#2448D8", cornerStyle: "circle", borderColor: "#2448D8", transparentCorners: false, cornerSize: 12 });
    o.hhArt = true;
    const c = current();
    if (!c) return;
    c.add(o);
    if (side === activeSide.current) c.setActiveObject(o);
    histories.current[side]?.commit();
    evaluate(side);
  };

  const addText = () => {
    const fabric = fabricRef.current!;
    const t = new fabric.IText("Your text", { fontFamily: "Outfit", fontSize: 56, fill: color === "black" || color === "maroon" || color === "cobalt" ? "#FFFFFF" : "#17191F", fontWeight: "700", textAlign: "center" }) as unknown as ArtObject;
    // Focus during the original tap so phone browsers can open their keyboard.
    flushSync(() => placeCentered(t, 0.7));
    textField.current?.focus();
    textField.current?.select();
  };

  const onFile = async (file: File | undefined, issue?: PrintIssue) => {
    const targetSide = issue?.side ?? side;
    const canvas = canvases.current[targetSide];
    setError(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError("Please upload a PNG, JPG or WEBP image.");
    if ((saved?.uploadCount ?? 0) + uploads.current.length >= 10) return setError("This design already has the maximum of 10 image uploads.");
    if (file.size > MAX_UPLOAD) return setError("That image is larger than 15 MB. Please use a smaller file.");
    const url = URL.createObjectURL(file);
    localUrls.current.add(url);
    try {
      const fabric = fabricRef.current!;
      const img = (await fabric.FabricImage.fromURL(url)) as unknown as ArtObject;
      if (canvases.current[targetSide] !== canvas || !canvas || (issue && !canvas.contains(issue.layer))) return;
      if ((saved?.uploadCount ?? 0) + uploads.current.length >= 10) {
        setError("This design already has the maximum of 10 image uploads.");
        return;
      }
      img.hhNatW = img.width;
      uploads.current.push(file);
      img.hhUpload = (saved?.uploadCount ?? 0) + uploads.current.length - 1;
      if (issue) {
        const old = issue.layer;
        const center = old.getCenterPoint();
        const index = canvas.getObjects().indexOf(old);
        img.hhArt = true;
        img.set({ originX: "center", originY: "center", angle: old.angle, flipX: old.flipX, flipY: old.flipY });
        img.scale(Math.min(old.getScaledWidth() / img.width, old.getScaledHeight() / img.height));
        img.setPositionByOrigin(center, "center", "center");
        canvas.remove(old);
        canvas.insertAt(index, img);
        img.setCoords();
        if (activeSide.current === targetSide) canvas.setActiveObject(img);
        histories.current[targetSide]?.commit();
        evaluate(targetSide);
      } else {
        placeCentered(img, 0.75);
      }
    } catch {
      setError("We couldn't read that image. Try another file.");
    }
  };

  const mutate = (fn: (o: ArtObject) => void) => {
    const o = current()?.getActiveObject() as ArtObject | undefined;
    if (!o || !isArtwork(o)) return;
    fn(o);
    o.setCoords();
    histories.current[side]?.commit();
    evaluate(side);
    force((n) => n + 1);
  };
  async function duplicateLayer() {
    const canvas = current();
    const original = canvas?.getActiveObject() as ArtObject | undefined;
    if (!original?.hhArt) return;
    try {
      const copy = await original.clone(["hhArt", "hhUpload", "hhNatW"]) as ArtObject;
      if (canvases.current[side] !== canvas) return;
      copy.set({ left: copy.left + 6, top: copy.top + 6 });
      copy.setCoords();
      canvas.add(copy);
      if (activeSide.current === side) canvas.setActiveObject(copy);
      histories.current[side]?.commit();
      evaluate(side);
    } catch {
      setError("Couldn’t duplicate this layer. Try again.");
    }
  }

  const removeSelected = () => {
    const c = current();
    const o = c.getActiveObject();
    if (o) { c.remove(o); c.discardActiveObject(); histories.current[side]?.commit(); setSelected(null); }
  };
  const history = histories.current[side];
  const stepHistory = (direction: -1 | 1) => {
    history?.step(direction);
    setSelected(current()?.getActiveObject() ?? null);
    evaluate(side);
  };
  const layers = current()?.getObjects().filter(isArtwork) ?? [];

  function placeAtChest(o: ArtObject, leftChest: boolean) {
    const r = product.printAreas.find(a => a.side === side)!.rect;
    // Wearer's left appears on the viewer's right when facing the front.
    o.rotate(0);
    const width = r.w * (leftChest ? 0.29 : 0.72);
    const height = r.h * (leftChest ? 0.28 : 0.48);
    o.scale(Math.min(width / o.width, height / o.height));
    o.setPositionByOrigin(new (fabricRef.current!.Point)(
      r.x + r.w * (leftChest ? 0.76 : 0.5), r.y + r.h * (leftChest ? 0.23 : 0.31)
    ), "center", "center");
  }

  function placeOnSleeve(o: ArtObject, sign: number) {
    const [x, y] = sleevePoint(side, sign, 0.6, 0.5);
    const maxWidth = area(side).rect.w * 0.11;
    o.rotate(0);
    o.scale(Math.min(maxWidth / o.width, maxWidth / o.height));
    o.setPositionByOrigin(new (fabricRef.current!.Point)(x, y), "center", "center");
  }

  const centerSelected = () => mutate((o) => { const r = area(side).rect; o.setPositionByOrigin(new (fabricRef.current!.Point)(r.x + r.w / 2, r.y + r.h / 2), "center", "center"); });
  const fitSelected = () => mutate((o) => {
    const r = area(side).rect;
    o.set({ angle: 0 });
    o.scale(Math.min((r.w * 0.95) / (o.width || 1), (r.h * 0.95) / (o.height || 1)));
    o.setPositionByOrigin(new (fabricRef.current!.Point)(r.x + r.w / 2, r.y + r.h / 2), "center", "center");
  });

  /* ---------- pricing (display only — the server recomputes) ---------- */
  const decorated = areas.filter((a) => sides[a.side]?.count > 0);
  const unit = product.basePrice + decorated.reduce((s, a) => s + a.extraFee, 0);
  const anyArt = decorated.length > 0;
  const anyOut = areas.some((a) => sides[a.side]?.outOfBounds);
  const dpis = areas.map((a) => sides[a.side]?.minDpi).filter((d): d is number => d !== null);
  const minDpi = dpis.length ? Math.min(...dpis) : null;
  const blockingDpi = minDpi !== null && minDpi < LOW_DPI_BLOCK;
  const lowDpi = minDpi !== null && minDpi < LOW_DPI_WARN;
  const needSize = product.sizes.length > 0 && !size;

  /* ---------- export & add to cart ---------- */
  async function exportSide(a: PrintArea) {
    const c = canvases.current[a.side];
    const guide = guides.current[a.side];
    const prevVpt = c.viewportTransform.slice() as typeof c.viewportTransform;
    const prevW = c.getWidth();
    c.discardActiveObject();
    c.setDimensions({ width: W, height: W });
    c.setViewportTransform([1, 0, 0, 1, 0, 0]);
    guide.visible = false;
    const bg = c.backgroundImage;
    const bgc = c.backgroundColor;
    let preview: string, print: string;
    try {
      c.renderAll();
      preview = c.toDataURL({ format: "jpeg", quality: 0.85, multiplier: 0.75 });
      c.backgroundImage = undefined;
      c.backgroundColor = "";
      const targetPx = Math.min(4000, Math.round((a.widthCm / 2.54) * PRINT_DPI));
      c.renderAll();
      print = c.toDataURL({ format: "png", left: a.rect.x, top: a.rect.y, width: a.rect.w, height: a.rect.h, multiplier: targetPx / a.rect.w });
    } finally {
      c.backgroundImage = bg;
      c.backgroundColor = bgc;
      guide.visible = true;
      c.setDimensions({ width: prevW, height: prevW });
      c.setViewportTransform(prevVpt);
      c.requestRenderAll();
    }
    return { preview, print, json: artworkDocument(c) };
  };

  const addToCart = async () => {
    setError(null);
    if (!ready) return;
    if (!navigator.onLine) return setError("Reconnect to add this design to your cart.");
    if (!anyArt) return setError("Add an image or some text first.");
    if (anyOut) return setError(tee ? "Move the centre of each layer onto the shirt." : "Part of your design is outside the print area (red box). Move or resize it to continue.");
    if (blockingDpi) return setError("Your image resolution is too low to print well. Make it smaller or upload a larger image.");
    if (needSize) return setError("Choose a size.");
    setBusy(true);
    try {
      await loadBackgrounds(color);
      const fd = new FormData();
      const meta: Record<string, unknown>[] = [];
      for (const a of areas) {
        const has = (sides[a.side]?.count ?? 0) > 0;
        const out = await exportSide(a);
        if (has) {
          fd.append(`print_${a.side}`, await (await fetch(out.print)).blob(), `${a.side}.png`);
          fd.append(`preview_${a.side}`, await (await fetch(out.preview)).blob(), `${a.side}.jpg`);
        }
        meta.push({ side: a.side, hasArtwork: has, minDpi: sides[a.side]?.minDpi ?? null, canvas: has ? out.json : null });
      }
      uploads.current.forEach((f, i) => fd.append(`upload_${i}`, f));
      fd.append("data", JSON.stringify({ edit: saved && { itemId: saved.itemId, designId: saved.designId }, productId: product.id, layout: tee ? "full-tee-v1" : undefined, color, size, quantity: qty, sides: meta, checks: { outOfBounds: anyOut, lowResolution: lowDpi, minDpi } }));
      const res = await fetch("/api/designs", { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not add to cart. Please try again.");
      // The server now owns this design. Preserve any newer draft in another tab.
      await autosave.current?.clear().catch(() => undefined);
      window.location.assign("/cart");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  function selectSide(next: PrintArea["side"], angle = 0) {
    setSide(next);
    setPreviewView({ side: next, angle });
  }

  const sel = selected;
  const isText = sel?.type === "i-text" || sel?.type === "text";
  const colorOption = product.colors.find((c) => c.key === color);
  const colorName = colorOption?.name;
  const curArea = area(side);

  function selectIssue(issue: PrintIssue) {
    const canvas = canvases.current[issue.side];
    selectSide(issue.side);
    canvas.setActiveObject(issue.layer);
    setSelected(issue.layer);
    canvas.requestRenderAll();
    setError(null);
  }

  function fixIssue(issue: PrintIssue, action: "fit" | "shrink") {
    selectIssue(issue);
    const { layer } = issue;
    const center = layer.getCenterPoint();
    if (action === "shrink" && issue.dpi !== null) {
      const factor = Math.min(1, issue.dpi / (LOW_DPI_WARN + 1));
      layer.set({ scaleX: layer.scaleX * factor, scaleY: layer.scaleY * factor });
    } else {
      const r = product.printAreas.find(a => a.side === issue.side)!.rect;
      center.setXY(r.x + r.w / 2, r.y + r.h / 2);
      if (!tee) {
        const bounds = layer.getBoundingRect();
        const factor = Math.min(1, r.w / bounds.width, r.h / bounds.height);
        layer.set({ scaleX: layer.scaleX * factor, scaleY: layer.scaleY * factor });
      }
    }
    layer.setPositionByOrigin(center, "center", "center");
    layer.setCoords();
    histories.current[issue.side]?.commit();
    evaluate(issue.side);
  }

  const printChecks = (
        <div className="space-y-2" aria-live="polite">
          {areas.flatMap(a => sides[a.side].issues.map((issue, index) => {
            const dpi = issue.dpi === null ? null : Math.round(issue.dpi);
            const blurry = dpi !== null && dpi < LOW_DPI_WARN;
            const blocked = issue.outside || (dpi !== null && dpi < LOW_DPI_BLOCK);
            return <div key={a.side + index} role="group" aria-label={`${a.label} · ${issue.label}`} className={`space-y-2 rounded-xl p-3 text-sm ${blocked ? "bg-danger-container text-danger" : "bg-warning-container text-warning"}`}>
              <p className="break-words font-semibold">{a.label} · {issue.label}</p>
              {issue.outside && <p>Outside the print area.</p>}
              {blurry && <p>{dpi < LOW_DPI_BLOCK ? "Too small to print at this size." : "May print blurry at this size."} ({dpi} DPI)</p>}
              <div className="flex flex-wrap gap-2">
                {issue.outside && <button className="btn-ghost btn-sm" onClick={() => fixIssue(issue, "fit")}>Move into print area</button>}
                {blurry && <>
                  <button className="btn-ghost btn-sm" onClick={() => fixIssue(issue, "shrink")}>Make smaller</button>
                  <label className="btn-ghost btn-sm cursor-pointer focus-within:ring-2">Replace image
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
                      onClick={() => selectIssue(issue)} onChange={e => { onFile(e.target.files?.[0], issue); e.target.value = ""; }} />
                  </label>
                </>}
              </div>
            </div>;
          }))}
          {decorated.length > 0 && !anyOut && !lowDpi && !blockingDpi && <p className="rounded-xl bg-success-container p-3 text-sm font-semibold text-success"><Icon name="check" size={17} /> {tee ? "Artwork is on the shirt" : "Artwork fits the print area"}</p>}
          {error && <p role="alert" className="rounded-xl bg-danger-container p-3 text-sm text-danger">{error}</p>}
        </div>
  );

  const quickTools = <section aria-label="Add and place artwork" className="mb-3 space-y-2">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn-primary px-4 py-2" disabled={!ready} onClick={addText}>Add text</button>
      <label className="btn-ghost cursor-pointer focus-within:ring-2 focus-within:ring-primary">
        Upload image
        <input type="file" disabled={!ready} accept="image/png,image/jpeg,image/webp" className="sr-only"
          onChange={e => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <button type="button" className="btn-ghost btn-sm ml-auto" disabled={!history?.canUndo} onClick={() => stepHistory(-1)}>Undo</button>
    </div>
    {isText && sel && <label className="block text-sm font-medium">Your text
      <input ref={textField} className="input mt-1 w-full" aria-label="Text" value={sel.text ?? ""}
        onChange={e => mutate(o => o.set("text", e.target.value))} />
    </label>}
    {sel && <div role="group" aria-label="Artwork placement" className="flex flex-wrap gap-1.5">
      {kind === "tee" && <>
        <button className="btn-ghost btn-sm" onClick={() => mutate(o => placeAtChest(o, false))}>{side === "front" ? "Centre chest" : "Upper back"}</button>
        {side === "front" && <button className="btn-ghost btn-sm" onClick={() => mutate(o => placeAtChest(o, true))}>Left chest</button>}
        <button className="btn-ghost btn-sm" onClick={() => mutate(o => placeOnSleeve(o, 1))}>Left sleeve</button>
        <button className="btn-ghost btn-sm" onClick={() => mutate(o => placeOnSleeve(o, -1))}>Right sleeve</button>
      </>}
      {kind === "mug" && <>
        <button className="btn-ghost btn-sm" onClick={centerSelected}>Centre on mug</button>
        <button className="btn-ghost btn-sm" onClick={fitSelected}>Fit to print area</button>
      </>}
    </div>}
  </section>;

  const artworkTools = <section aria-label="Artwork tools">
          <div className="mb-3 flex flex-wrap items-center gap-x-2 text-xs text-slate">
            <span role="status">{offline ? "Offline. " : ""}{ready ? draftMessages[draftStatus] : "Loading design…"}</span>
            {draftStatus === "failed" && <button type="button" className="font-semibold text-primary underline" onClick={() => autosave.current?.changed()}>Retry save</button>}
            {(draftStatus === "saved" || draftStatus === "restored") && (
              <button type="button" className="font-semibold underline" onClick={async () => {
                if (!window.confirm("Discard the edits saved on this device for this design?")) return;
                setBusy(true);
                try { await autosave.current?.clear(); window.location.reload(); }
                catch { setBusy(false); }
              }}>Discard draft</button>
            )}
          </div>
        {layers.length > 0 && <details className="rounded-xl border border-line p-3">
          <summary className="cursor-pointer text-sm font-semibold">Fine-tune</summary>
          <button type="button" className="btn-ghost btn-sm mt-2" disabled={!history?.canRedo} onClick={() => stepHistory(1)}>Redo</button>
          <label className="mt-3 block text-sm font-medium">Layer
            <select aria-label="Artwork layer" className="input mt-1 w-full" value={sel ? layers.indexOf(sel) : ""}
              onChange={e => { const layer = layers[Number(e.target.value)]; current().setActiveObject(layer); current().requestRenderAll(); setSelected(layer); }}>
              <option value="" disabled>Select artwork</option>
              {layers.map((o, index) => <option key={index} value={index}>{index + 1}. {o.text?.trim() || (o.type === "image" ? "Uploaded image" : "Text")}</option>).reverse()}
            </select>
          </label>
        {/* Selected object controls (keyboard / non-drag alternatives) */}
        {sel && (
          <div className="mt-4 border-t border-line pt-4">
            <div className="flex flex-wrap items-center gap-2">

              <button className="btn-ghost btn-sm" onClick={() => mutate((o) => o.set({ left: (o.left ?? 0) - 5 }))} aria-label="Move left"><Icon name="arrow_back" size={16} /></button>
              <button className="btn-ghost btn-sm" onClick={() => mutate((o) => o.set({ left: (o.left ?? 0) + 5 }))} aria-label="Move right"><Icon name="arrow_forward" size={16} /></button>
              <button className="btn-ghost btn-sm" onClick={() => mutate((o) => o.set({ top: (o.top ?? 0) - 5 }))} aria-label="Move up"><Icon name="arrow_upward" size={16} /></button>
              <button className="btn-ghost btn-sm" onClick={() => mutate((o) => o.set({ top: (o.top ?? 0) + 5 }))} aria-label="Move down"><Icon name="arrow_downward" size={16} /></button>
              <button className="btn-ghost btn-sm" onClick={() => mutate((o) => o.scale((o.scaleX ?? 1) * 1.08))} aria-label="Bigger"><Icon name="zoom_in" size={16} /></button>
              <button className="btn-ghost btn-sm" onClick={() => mutate((o) => o.scale((o.scaleX ?? 1) / 1.08))} aria-label="Smaller"><Icon name="zoom_out" size={16} /></button>
              <button className="btn-ghost btn-sm" onClick={() => mutate((o) => o.rotate(((o.angle ?? 0) + 15) % 360))} aria-label="Rotate"><Icon name="rotate_right" size={16} /></button>
              <button className="btn-ghost btn-sm" onClick={centerSelected}><Icon name="center_focus_strong" size={16} /> Center</button>
              <button className="btn-ghost btn-sm" onClick={fitSelected}><Icon name="fit_screen" size={16} /> Fit</button>
              <button className="btn-danger btn-sm ml-auto" onClick={removeSelected}><Icon name="delete" size={16} /> Remove</button>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button className="btn-ghost btn-sm" onClick={duplicateLayer}>Duplicate</button>
              {layers.length > 1 && <>
                <button className="btn-ghost btn-sm" disabled={sel === layers.at(-1)} onClick={() => mutate(o => { current().bringObjectForward(o); })}>Raise layer</button>
                <button className="btn-ghost btn-sm" disabled={sel === layers[0]} onClick={() => mutate(o => { current().sendObjectBackwards(o); })}>Lower layer</button>
              </>}

            </div>
            {kind === "tee" && previewMode === "preview" && (
              <label className="mt-3 block text-sm text-slate">Drag on shirt
                <select className="input mt-1 w-full" aria-label="Drag on shirt" value={dragMode} onChange={e => {
                  const mode = e.target.value as DragMode;
                  dragModeRef.current = mode;
                  setDragMode(mode);
                }}>
                  <option value="move">Move artwork</option>
                  <option value="resize">Resize artwork</option>
                  <option value="rotate">Rotate artwork</option>
                </select>
              </label>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <MeasureField label="Width (cm)" value={sel.getScaledWidth() * curArea.widthCm / curArea.rect.w} min={0.1} max={curArea.widthCm}
                change={width => mutate(o => o.scale(o.scaleX * width * curArea.rect.w / (curArea.widthCm * o.getScaledWidth())))} />
              <MeasureField label="Angle (°)" value={sel.angle} min={-360} max={360} change={angle => mutate(o => o.rotate(angle))} />
            </div>
            {isText && (
              <div className="mt-4 grid gap-3">
                <div className="flex flex-wrap gap-2">
                  {FONTS.map((f) => (
                    <button key={f.value} onClick={() => mutate((o) => o.set({ fontFamily: f.value } as never))}
                      className={`rounded-lg border px-3 py-1 text-sm ${(sel as unknown as { fontFamily: string }).fontFamily === f.value ? "border-primary bg-primary-container" : "border-line bg-surface"}`}
                      style={{ fontFamily: f.value }}>{f.label}</button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Text colour">
                  <label className="flex cursor-pointer items-center gap-1 text-xs text-slate">
                    <input type="color" aria-label="Custom text colour" className="h-8 w-8 cursor-pointer rounded" value={String(sel.fill)}
                      onChange={event => mutate(o => o.set({ fill: event.target.value }))} /> Custom
                  </label>
                  {TEXT_COLORS.map((c) => (
                    <button key={c} aria-label={`Colour ${c}`} onClick={() => mutate((o) => o.set({ fill: c }))}
                      className={`h-8 w-8 rounded-full border-2 ${(sel as unknown as { fill: string }).fill === c ? "border-primary" : "border-line"}`} style={{ background: c }} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        </details>}
        {toolHost && <div className="mt-3">{printChecks}</div>}
    </section>;

  return (
    <div aria-busy={busy} inert={busy || undefined} onKeyDown={event => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || !history) return;
      if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable=true]")) return;
      const key = event.key.toLowerCase();
      if (key === "z" || key === "y") {
        event.preventDefault();
        stepHistory(key === "y" || event.shiftKey ? 1 : -1);
      }
    }} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(310px,33.3%)] lg:items-start">
      <section className="card min-w-0 p-3 md:p-[18px] lg:sticky lg:top-4" aria-label="Product preview">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {kind && (
          <div className={`inline-flex flex-wrap gap-1 rounded-xl bg-ivory p-1 ${kind === "mug" ? "lg:hidden" : ""}`} role="group" aria-label="Preview mode">
            {([["preview", "3D preview"], ["edit", "Edit design"]] as const).map(([view, label]) => (
              <button key={view} type="button" aria-pressed={previewMode === view} disabled={!ready}
                className={`rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50 ${previewMode === view ? "bg-primary-container text-primary-on" : "text-slate hover:text-ink"}`}
                onClick={() => setPreviewMode(view)}>{label}</button>
            ))}
          </div>
        )}
        {areas.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Print side" className="inline-flex flex-wrap rounded-xl bg-ivory p-1">
              {areas.map((a) => (
                <button key={a.side} disabled={!ready} role="tab" aria-selected={side === a.side} onClick={() => selectSide(a.side)}
                  className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${side === a.side ? "bg-primary-container text-primary-on" : "text-slate hover:text-ink"}`}>
                  {a.label}{a.extraFee ? ` (+${rwf(a.extraFee)})` : ""}{sides[a.side]?.count ? " •" : ""}
                </button>
              ))}
            </div>

          </div>
        )}
        </div>
        {!toolHost && quickTools}
        <div className={kind === "mug" ? "min-w-0 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3" : "min-w-0"}>
          <div className={kind && previewMode === "preview" ? (kind === "mug" ? "hidden lg:block" : "hidden") : undefined}>

            {kind === "mug" && <h2 className="mb-2 hidden text-sm font-semibold lg:block">Edit design</h2>}
            <div ref={wrap} className="w-full overflow-hidden rounded-[10px] bg-stock">
              {areas.map((a) => (
                <div key={a.side} ref={(el) => { holders.current[a.side] = el; }} className={`${a.side === side ? "" : "hidden"} mx-auto w-fit overflow-hidden`} />
              ))}
            </div>
            <p className="mt-2 text-center text-xs text-slate">
              {tee ? "The dashed outline follows the printable fabric, including both sleeves." : `Dashed box = printable area (${curArea.widthCm} × ${curArea.heightCm} cm).`} Mockup colours are approximate.
            </p>
          </div>
          {kind && (
            <div className={previewMode === "edit" ? (kind === "mug" ? "hidden lg:block" : "hidden") : undefined}>

              {kind === "mug" && <h2 className="mb-2 hidden text-sm font-semibold lg:block">3D preview</h2>}
              {ready ? (
                <ProductPreview kind={kind} color={colorOption?.hex ?? "#FAFAFA"} areas={areas} side={side} view={previewView}
                  dragMode={dragMode} setToolHost={setToolHost} artwork={previewArtwork} selectSide={selectSide} showEditor={() => setPreviewMode("edit")} />
              ) : <div className="mx-auto aspect-square w-full max-w-[490px] rounded-[10px] bg-stock" />}
            </div>
          )}
        </div>


      </section>

      <aside className="card space-y-4 p-4 sm:p-[22px]" aria-label="Product options">
        {toolHost ? createPortal(<>{quickTools}{artworkTools}</>, toolHost) : artworkTools}
        <h2 className="border-t border-line pt-4 text-[23px] font-semibold">{product.name}</h2>
        <div className="space-y-4">
          <div>
            <p className="label">Colour: <span className="font-normal text-slate">{colorName}</span></p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {product.colors.map((c) => (
                <button key={c.key} role="radio" disabled={!ready} aria-checked={color === c.key} aria-label={c.name} onClick={() => setColor(c.key)}
                  className={`h-9 w-9 rounded-full border-2 ${color === c.key ? "border-primary ring-2 ring-primary/30" : "border-line"}`} style={{ background: c.hex }} />
              ))}
            </div>
          </div>
          {product.sizes.length > 0 && (
            <div>
              <p className="label">Size</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
                {product.sizes.map((s) => (
                  <button key={s} role="radio" disabled={!ready} aria-checked={size === s} onClick={() => setSize(s)}
                    className={`min-w-12 rounded-xl border px-3 py-2 text-sm font-semibold ${size === s ? "border-primary bg-primary-container text-primary-on" : "border-line bg-surface"}`}>{s}</button>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="label">Quantity</p>
            <div className="inline-flex items-center rounded-xl border border-line bg-surface">
              <button className="px-3 py-2" aria-label="Decrease" disabled={!ready} onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span className="tabular w-10 text-center font-semibold" aria-live="polite">{qty}</span>
              <button className="px-3 py-2" aria-label="Increase" disabled={!ready} onClick={() => setQty((q) => Math.min(MAX_QTY_PER_LINE, q + 1))}>+</button>
            </div>
            {qty >= MAX_QTY_PER_LINE && <p className="hint">Need more? <a className="text-primary underline" href="/bulk">Request a group quote</a>.</p>}
          </div>
        </div>

        {!toolHost && printChecks}

        <div className="border-t border-line pt-3">
          <div className="space-y-1 text-sm">
            {decorated.filter((a) => a.extraFee > 0).map((a) => (
              <div key={a.side} className="flex justify-between text-slate"><span>{a.label} print</span><span className="tabular">+{rwf(a.extraFee)}</span></div>
            ))}
            <div className="flex items-center justify-between gap-3 text-base font-semibold"><span className="text-slate">Total</span><span className="tabular text-[23px]">{rwf(unit * qty)}</span></div>
          </div>
          <button className="btn-primary mt-4 w-full py-3 text-base" disabled={busy || !ready} onClick={addToCart}>
            {busy ? "Preparing print files…" : saved ? "Save design" : "Add to cart"}
          </button>
          <p className="hint text-center">Ready in {product.leadTime} after payment.</p>
        </div>
      </aside>
    </div>
  );
}


function MeasureField({ label, value, min, max, change }: {
  label: string; value: number; min: number; max: number; change: (value: number) => void;
}) {
  const shown = String(Math.round(value * 10) / 10);
  const [draft, setDraft] = useState<string | null>(null);
  function submit(input: string) {
    setDraft(null);
    const number = Number(input);
    if (input.trim() && Number.isFinite(number) && number >= min && number <= max) {
      if (number !== Number(shown)) change(number);
    }
  }
  return <label className="text-sm text-slate">{label}
    <input type="number" step="0.1" min={min} max={max} className="input mt-1 w-full"
      value={draft ?? shown} onChange={e => setDraft(e.target.value)} onBlur={e => submit(e.currentTarget.value)}
      onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
  </label>;
}

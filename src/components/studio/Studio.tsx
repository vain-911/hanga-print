"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Canvas as FCanvas, FabricObject, Rect as FRect } from "fabric";
import { Icon } from "@/components/Icon";
import { rwf } from "@/lib/format";
import { LOW_DPI_BLOCK, LOW_DPI_WARN, MAX_QTY_PER_LINE, PRINT_DPI } from "@/lib/config";
import type { ColorOption, PrintArea } from "@/db/schema";

type StudioProduct = {
  id: string; slug: string; name: string; kind: string; basePrice: number;
  colors: ColorOption[]; sizes: string[]; printAreas: PrintArea[]; leadTime: string;
};
type SideState = { count: number; outOfBounds: boolean; minDpi: number | null };
type ArtObject = FabricObject & { hhArt?: boolean; hhUpload?: number; hhNatW?: number };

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

export default function Studio({ product, initialColor }: { product: StudioProduct; initialColor?: string }) {
  const router = useRouter();
  const areas = product.printAreas;
  const [color, setColor] = useState(product.colors.find((c) => c.key === initialColor)?.key ?? product.colors[0].key);
  const [side, setSide] = useState<PrintArea["side"]>(areas[0].side);
  const [size, setSize] = useState<string | null>(product.sizes.length ? null : null);
  const [qty, setQty] = useState(1);
  const [sides, setSides] = useState<Record<string, SideState>>(() => Object.fromEntries(areas.map((a) => [a.side, { count: 0, outOfBounds: false, minDpi: null }])));
  const [selected, setSelected] = useState<ArtObject | null>(null);
  const [, force] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const holders = useRef<Record<string, HTMLDivElement | null>>({});
  const wrap = useRef<HTMLDivElement | null>(null);
  const canvases = useRef<Record<string, FCanvas>>({});
  const guides = useRef<Record<string, FRect>>({});
  const uploads = useRef<File[]>([]);
  const fabricRef = useRef<typeof import("fabric") | null>(null);

  const area = (s: string) => areas.find((a) => a.side === s)!;

  /** Recompute validation for one side. */
  const evaluate = useCallback((s: string) => {
    const c = canvases.current[s];
    if (!c) return;
    const a = area(s);
    const r = a.rect;
    let out = false;
    let minDpi: number | null = null;
    const arts = c.getObjects().filter((o) => (o as ArtObject).hhArt) as ArtObject[];
    for (const o of arts) {
      const pts = o.getCoords();
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      if (Math.min(...xs) < r.x - 2 || Math.max(...xs) > r.x + r.w + 2 || Math.min(...ys) < r.y - 2 || Math.max(...ys) > r.y + r.h + 2) out = true;
      if (o.type === "image" && o.hhNatW) {
        const printedCm = (o.getScaledWidth() / r.w) * a.widthCm;
        const dpi = Math.round(o.hhNatW / (printedCm / 2.54));
        minDpi = minDpi === null ? dpi : Math.min(minDpi, dpi);
      }
    }
    const guide = guides.current[s];
    if (guide) {
      guide.set({ stroke: out ? "#DC2626" : "#2448D8" });
      c.bringObjectToFront(guide);
    }
    c.requestRenderAll();
    setSides((prev) => ({ ...prev, [s]: { count: arts.length, outOfBounds: out, minDpi } }));
  }, [areas]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- set up one fabric canvas per print side ---------- */
  useEffect(() => {
    let disposed = false;
    (async () => {
      const fabric = await import("fabric");
      fabricRef.current = fabric;
      await Promise.all(["Outfit", "Caveat Brush"].map((f) => document.fonts.load(`40px "${f}"`).catch(() => null)));
      if (disposed) return;
      for (const a of areas) {
        const holder = holders.current[a.side];
        if (!holder || canvases.current[a.side]) continue;
        const el = document.createElement("canvas");
        holder.appendChild(el);
        const c = new fabric.Canvas(el, { width: W, height: W, preserveObjectStacking: true, selection: false, backgroundColor: "#FAF9F6" });
        const guide = new fabric.Rect({
          left: a.rect.x, top: a.rect.y, width: a.rect.w, height: a.rect.h, fill: "transparent",
          stroke: "#2448D8", strokeWidth: 1.5, strokeDashArray: [6, 5], selectable: false, evented: false, excludeFromExport: true,
          originX: "left", originY: "top",
        });
        c.add(guide);
        guides.current[a.side] = guide;
        canvases.current[a.side] = c;
        const ev = () => evaluate(a.side);
        c.on("object:modified", ev);
        c.on("object:moving", ev);
        c.on("object:scaling", ev);
        c.on("object:rotating", ev);
        c.on("object:added", ev);
        c.on("object:removed", ev);
        c.on("selection:created", (e) => setSelected((e.selected?.[0] as ArtObject) ?? null));
        c.on("selection:updated", (e) => setSelected((e.selected?.[0] as ArtObject) ?? null));
        c.on("selection:cleared", () => setSelected(null));
      }
      resize();
      await loadBackgrounds(color);
    })();
    return () => {
      disposed = true;
      Object.values(canvases.current).forEach((c) => c.dispose());
      canvases.current = {};
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const resize = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    const w = Math.min(el.clientWidth, 640);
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

  const loadBackgrounds = useCallback(async (colorKey: string) => {
    const fabric = fabricRef.current;
    if (!fabric) return;
    for (const a of areas) {
      const c = canvases.current[a.side];
      if (!c) continue;
      const img = await fabric.FabricImage.fromURL(`${a.mockup}-${colorKey}.webp`);
      img.scale(W / (img.width || W));
      c.backgroundImage = img;
      c.requestRenderAll();
    }
  }, [areas]);

  useEffect(() => { loadBackgrounds(color); }, [color, loadBackgrounds]);

  // Only the visible side keeps a selection.
  useEffect(() => {
    for (const [s, c] of Object.entries(canvases.current)) if (s !== side) { c.discardActiveObject(); c.requestRenderAll(); }
    setSelected(null);
  }, [side]);

  const current = () => canvases.current[side];

  /* ---------- tools ---------- */
  const placeCentered = (o: ArtObject, maxFrac = 0.8) => {
    const r = area(side).rect;
    const scale = Math.min((r.w * maxFrac) / (o.width || 1), (r.h * maxFrac) / (o.height || 1), 1e9);
    o.set({ originX: "center", originY: "center", left: r.x + r.w / 2, top: r.y + r.h / 2 });
    o.scale(scale);
    o.set({ cornerColor: "#2448D8", cornerStyle: "circle", borderColor: "#2448D8", transparentCorners: false, cornerSize: 12 });
    o.hhArt = true;
    const c = current();
    c.add(o);
    c.setActiveObject(o);
    evaluate(side);
  };

  const addText = async () => {
    const fabric = fabricRef.current!;
    const t = new fabric.IText("Your text", { fontFamily: "Outfit", fontSize: 56, fill: color === "black" || color === "maroon" || color === "cobalt" ? "#FFFFFF" : "#17191F", fontWeight: "700", textAlign: "center" }) as unknown as ArtObject;
    placeCentered(t, 0.7);
  };

  const onFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError("Please upload a PNG, JPG or WEBP image.");
    if (file.size > MAX_UPLOAD) return setError("That image is larger than 15 MB. Please use a smaller file.");
    const url = URL.createObjectURL(file);
    try {
      const fabric = fabricRef.current!;
      const img = (await fabric.FabricImage.fromURL(url)) as unknown as ArtObject;
      img.hhNatW = img.width;
      uploads.current.push(file);
      img.hhUpload = uploads.current.length - 1;
      placeCentered(img, 0.9);
    } catch {
      setError("We couldn't read that image. Try another file.");
    }
  };

  const mutate = (fn: (o: ArtObject) => void) => {
    const o = current()?.getActiveObject() as ArtObject | undefined;
    if (!o) return;
    fn(o);
    o.setCoords();
    evaluate(side);
    force((n) => n + 1);
  };
  const removeSelected = () => {
    const c = current();
    const o = c.getActiveObject();
    if (o) { c.remove(o); c.discardActiveObject(); setSelected(null); }
  };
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
    // 1) mockup preview (with garment)
    c.renderAll();
    const preview = c.toDataURL({ format: "jpeg", quality: 0.85, multiplier: 0.75 });
    // 2) transparent print file of the print area only
    c.backgroundImage = undefined;
    c.backgroundColor = "";
    const targetPx = Math.min(4000, Math.round((a.widthCm / 2.54) * PRINT_DPI));
    c.renderAll();
    const print = c.toDataURL({ format: "png", left: a.rect.x, top: a.rect.y, width: a.rect.w, height: a.rect.h, multiplier: targetPx / a.rect.w });
    c.backgroundImage = bg;
    c.backgroundColor = bgc;
    guide.visible = true;
    c.setDimensions({ width: prevW, height: prevW });
    c.setViewportTransform(prevVpt);
    c.requestRenderAll();
    const json = c.toObject(["hhArt", "hhUpload", "hhNatW"]) as { objects: Record<string, unknown>[] };
    json.objects = json.objects.filter((o) => o.hhArt).map((o) => (o.type === "Image" || o.type === "image" ? { ...o, src: `upload:${o.hhUpload}` } : o));
    delete (json as Record<string, unknown>).backgroundImage;
    return { preview, print, json };
  }

  const addToCart = async () => {
    setError(null);
    if (!anyArt) return setError("Add an image or some text first.");
    if (anyOut) return setError("Part of your design is outside the print area (red box). Move or resize it to continue.");
    if (blockingDpi) return setError("Your image resolution is too low to print well. Make it smaller or upload a larger image.");
    if (needSize) return setError("Choose a size.");
    setBusy(true);
    try {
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
      fd.append("data", JSON.stringify({ productId: product.id, color, size, quantity: qty, sides: meta, checks: { outOfBounds: anyOut, lowResolution: lowDpi, minDpi } }));
      const res = await fetch("/api/designs", { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not add to cart. Please try again.");
      router.push("/cart");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const sel = selected;
  const isText = sel?.type === "i-text" || sel?.type === "text";
  const colorName = product.colors.find((c) => c.key === color)?.name;
  const curArea = area(side);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* Canvas column */}
      <div>
        {areas.length > 1 && (
          <div role="tablist" aria-label="Print side" className="mb-3 inline-flex rounded-xl border border-line bg-white p-1">
            {areas.map((a) => (
              <button key={a.side} role="tab" aria-selected={side === a.side} onClick={() => setSide(a.side)}
                className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${side === a.side ? "bg-primary text-white" : "text-slate hover:text-ink"}`}>
                {a.label}{a.extraFee ? ` (+${rwf(a.extraFee)})` : ""}{sides[a.side]?.count ? " •" : ""}
              </button>
            ))}
          </div>
        )}
        <div ref={wrap} className="w-full">
          {areas.map((a) => (
            <div key={a.side} ref={(el) => { holders.current[a.side] = el; }} className={`${a.side === side ? "" : "hidden"} mx-auto w-fit overflow-hidden rounded-2xl border border-line bg-white`} />
          ))}
        </div>
        <p className="mt-2 text-center text-xs text-slate">
          Dashed box = printable area ({curArea.widthCm} × {curArea.heightCm} cm). Mockup colours are approximate.
        </p>

        {/* Selected object controls (keyboard / non-drag alternatives) */}
        {sel && (
          <div className="card mt-4 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-2 text-sm font-semibold">{isText ? "Text" : "Image"}</span>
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
            {isText && (
              <div className="mt-4 grid gap-3">
                <input className="input" aria-label="Text" value={(sel as unknown as { text: string }).text}
                  onChange={(e) => mutate((o) => (o as unknown as { set: (k: string, v: string) => void }).set("text", e.target.value || " "))} />
                <div className="flex flex-wrap gap-2">
                  {FONTS.map((f) => (
                    <button key={f.value} onClick={() => mutate((o) => o.set({ fontFamily: f.value } as never))}
                      className={`rounded-lg border px-3 py-1 text-sm ${(sel as unknown as { fontFamily: string }).fontFamily === f.value ? "border-primary bg-primary-container" : "border-line bg-white"}`}
                      style={{ fontFamily: f.value }}>{f.label}</button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Text colour">
                  {TEXT_COLORS.map((c) => (
                    <button key={c} aria-label={`Colour ${c}`} onClick={() => mutate((o) => o.set({ fill: c }))}
                      className={`h-8 w-8 rounded-full border-2 ${(sel as unknown as { fill: string }).fill === c ? "border-primary" : "border-line"}`} style={{ background: c }} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Options column */}
      <aside className="space-y-5">
        <div className="card p-4">
          <p className="label">Add to {curArea.label.toLowerCase()}</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="btn-ghost cursor-pointer py-3">
              <Icon name="upload_file" /> Upload image
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <button className="btn-ghost py-3" onClick={addText}><Icon name="title" /> Add text</button>
          </div>
          <p className="hint">PNG with transparent background prints best. Max 15 MB.</p>
        </div>

        <div className="card space-y-4 p-4">
          <div>
            <p className="label">Colour: <span className="font-normal text-slate">{colorName}</span></p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {product.colors.map((c) => (
                <button key={c.key} role="radio" aria-checked={color === c.key} aria-label={c.name} onClick={() => setColor(c.key)}
                  className={`h-9 w-9 rounded-full border-2 ${color === c.key ? "border-primary ring-2 ring-primary/30" : "border-line"}`} style={{ background: c.hex }} />
              ))}
            </div>
          </div>
          {product.sizes.length > 0 && (
            <div>
              <p className="label">Size</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
                {product.sizes.map((s) => (
                  <button key={s} role="radio" aria-checked={size === s} onClick={() => setSize(s)}
                    className={`min-w-12 rounded-xl border px-3 py-2 text-sm font-semibold ${size === s ? "border-primary bg-primary text-white" : "border-line bg-white"}`}>{s}</button>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="label">Quantity</p>
            <div className="inline-flex items-center rounded-xl border border-line bg-white">
              <button className="px-3 py-2" aria-label="Decrease" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span className="tabular w-10 text-center font-semibold" aria-live="polite">{qty}</span>
              <button className="px-3 py-2" aria-label="Increase" onClick={() => setQty((q) => Math.min(MAX_QTY_PER_LINE, q + 1))}>+</button>
            </div>
            {qty >= MAX_QTY_PER_LINE && <p className="hint">Need more? <a className="text-primary underline" href="/bulk">Request a group quote</a>.</p>}
          </div>
        </div>

        <div className="space-y-2" aria-live="polite">
          {anyOut && <p className="rounded-xl bg-danger-container p-3 text-sm text-danger"><b>Outside print area.</b> Move or resize your design into the dashed box.</p>}
          {blockingDpi && <p className="rounded-xl bg-danger-container p-3 text-sm text-danger"><b>Image too small to print sharply</b> ({minDpi} DPI). Make it smaller or upload a bigger image.</p>}
          {!blockingDpi && lowDpi && <p className="rounded-xl bg-warning-container p-3 text-sm text-warning"><b>Image may print slightly blurry</b> ({minDpi} DPI). You can continue — our team will check it and contact you if needed.</p>}
          {error && <p role="alert" className="rounded-xl bg-danger-container p-3 text-sm text-danger">{error}</p>}
        </div>

        <div className="card p-4">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span>{product.name}</span><span className="tabular">{rwf(product.basePrice)}</span></div>
            {decorated.filter((a) => a.extraFee > 0).map((a) => (
              <div key={a.side} className="flex justify-between text-slate"><span>{a.label} print</span><span className="tabular">+{rwf(a.extraFee)}</span></div>
            ))}
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><span>{qty} × {rwf(unit)}</span><span className="tabular">{rwf(unit * qty)}</span></div>
          </div>
          <button className="btn-primary mt-4 w-full py-3 text-base" disabled={busy} onClick={addToCart}>
            <Icon name="shopping_bag" /> {busy ? "Preparing print files…" : "Add to cart"}
          </button>
          <p className="hint text-center">Ready in {product.leadTime} after payment.</p>
        </div>
      </aside>
    </div>
  );
}

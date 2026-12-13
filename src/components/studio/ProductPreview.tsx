"use client";

import { useEffect, useRef, useState } from "react";
import type { Group } from "three";
import { loadTeeTemplate } from "./teeModel";
import { Icon } from "@/components/Icon";
import type { PrintArea } from "@/db/schema";
import type { DragMode, FindArtwork, PreviewProduct, PrintSide } from "./previewModel";
import { createPreviewScene } from "./previewScene";
import { teeBackdrops, type TeeBackdrop } from "./teeBackdrop";

export type PreviewArtwork = {
  snapshot: (side: PrintSide) => HTMLCanvasElement | null;
  subscribe: (listener: (side: PrintSide) => void) => () => void;
  findTarget: FindArtwork;
};

export default function ProductPreview({ kind, color, areas, side, view, artwork, showEditor, selectSide, setToolHost, dragMode }: {
  dragMode: DragMode;
  setToolHost: (node: HTMLDivElement | null) => void;
  kind: PreviewProduct;
  color: string;
  areas: PrintArea[];
  side: PrintSide;
  view: { side: PrintSide; angle: number };
  artwork: PreviewArtwork;
  showEditor: () => void;
  selectSide: (side: PrintSide, angle?: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createPreviewScene> | null>(null);
  const [teeTemplate, setTeeTemplate] = useState<Group | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);

  const [backdrop, setBackdrop] = useState<TeeBackdrop>("Light");
  const [guide, setGuide] = useState(false);
  const [editing, setEditing] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [top, bottom] = teeBackdrops[backdrop];

  async function savePreview() {
    const current = scene.current;
    if (!current || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      // Capture the latest edit even if its scheduled preview frame is still pending.
      areas.forEach(({ side }) => current.setArtwork(side, artwork.snapshot(side)));
      const png = await current.previewPng(backdrop);
      const url = URL.createObjectURL(png);
      const link = document.createElement("a");
      link.href = url;
      link.download = "hangaprint-tee-preview.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setSaveError("Couldn’t save this preview. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function expand(withTools = false) {
    const element = dialog.current;
    if (!element) return;
    element.close();
    element.showModal();
    setExpanded(true);
    setEditing(withTools);
  }

  function collapse() {
    const element = dialog.current;
    if (!element) return;
    element.close();
    element.show();
    setExpanded(false);
    setEditing(false);
    requestAnimationFrame(() => expandButton.current?.focus({ preventScroll: true }));
  }

  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [expanded]);

  const label = kind === "tee" ? "T-shirt" : "mug";

  useEffect(() => {
    if (kind !== "tee") return;
    const controller = new AbortController();
    loadTeeTemplate(controller.signal).then(template => {
      if (!controller.signal.aborted) setTeeTemplate(template);
    }).catch(() => {
      if (!controller.signal.aborted) setUnavailable(true);
    });
    return () => controller.abort();
  }, [kind]);

  useEffect(() => {
    if (unavailable || (kind === "tee" && !teeTemplate)) return;
    const element = canvas.current!;
    try {
      scene.current = createPreviewScene(element, kind, areas, artwork.findTarget, setSpinning, teeTemplate);
    } catch {
      setUnavailable(true);
      return;
    }
    const loseContext = () => setUnavailable(true);
    element.addEventListener("webglcontextlost", loseContext);
    return () => {
      element.removeEventListener("webglcontextlost", loseContext);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [unavailable, kind, areas, artwork, teeTemplate]);

  useEffect(() => {
    scene.current?.setColor(color);
  }, [color, kind, areas, artwork, teeTemplate]);

  useEffect(() => {
    scene.current?.showSide(view.side, false, view.angle);
  }, [view, kind, areas, artwork, teeTemplate]);

  useEffect(() => {
    if (!scene.current || unavailable) return;
    let frame = 0;
    const pending = new Set<PrintSide>();
    const update = (side: PrintSide) => {
      pending.add(side);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        pending.forEach((side) => scene.current?.setArtwork(side, artwork.snapshot(side)));
        pending.clear();
      });
    };
    const unsubscribe = artwork.subscribe(update);
    areas.forEach(({ side }) => update(side));
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
    };
  }, [artwork, areas, kind, unavailable, teeTemplate]);

  useEffect(() => {
    scene.current?.setGuide(guide);
  }, [guide, kind, areas, artwork, teeTemplate]);

  const viewer = (
    <>
      <div className={`relative mx-auto w-full overflow-hidden ${expanded ? "min-h-0 flex-1" : kind === "tee" ? "h-[min(92vw,54svh)] rounded-xl lg:h-[clamp(360px,55svh,600px)]" : "aspect-square max-w-[490px] rounded-[10px]"} ${kind === "mug" ? "bg-stock" : ""}`}
        style={kind === "tee" ? { background: `linear-gradient(to bottom, ${top}, ${bottom})` } : undefined}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={`3D ${label} with your artwork`}
          hidden={unavailable}
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        />
        {kind === "tee" && !unavailable && (
          <label className="absolute left-2 top-2">
            <select aria-label="Camera angle" value="" className="btn-ghost btn-sm max-w-40"
              onChange={event => {
                const [face, degrees] = event.target.value.split("/");
                selectSide(face as PrintSide, Number(degrees) * Math.PI / 180);
              }}>
              <option value="" disabled>Camera angle</option>
              <option value="front/0">Front</option>
              <option value="front/40">Front three-quarter</option>
              <option value="front/-40">Opposite three-quarter</option>
              <option value="front/90">Side profile</option>
              <option value="back/0">Back</option>
              <option value="back/40">Back three-quarter</option>
            </select>
          </label>
        )}
        {kind === "tee" && !unavailable && !expanded && (
          <button ref={expandButton} type="button" className="btn-ghost btn-sm absolute right-2 top-2 shadow-sm"
            aria-haspopup="dialog" onClick={() => expand()}>Full screen</button>
        )}
        {kind === "tee" && !expanded && !unavailable && (
          <button type="button" aria-haspopup="dialog" className="btn-ghost btn-sm absolute bottom-2 right-2 lg:hidden"
            onClick={() => expand(true)}>Edit artwork</button>
        )}
        {kind === "tee" && !teeTemplate && !unavailable && <p role="status" className="absolute inset-0 grid place-items-center text-sm text-slate">Loading T-shirt…</p>}
        {unavailable && (
          <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-sm text-slate">3D preview is unavailable on this device.</p>
            <button className="btn-ghost btn-sm" onClick={() => { if (expanded) collapse(); showEditor(); }}>Edit design</button>
          </div>
        )}
      </div>
      {!unavailable && (
        <div className={expanded ? "flex shrink-0 flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-line bg-surface p-3" : "mt-2 flex flex-wrap items-center gap-x-3 gap-y-2"}>
          <div role="group" aria-label={`${label} view controls`} className="flex flex-wrap gap-1.5">
            <button className="btn-ghost btn-sm" aria-label={`Rotate ${label} left`} onClick={() => scene.current?.rotate(Math.PI / 6)}><Icon name="arrow_back" size={16} /></button>
            <button className="btn-ghost btn-sm" aria-label={`Rotate ${label} right`} onClick={() => scene.current?.rotate(-Math.PI / 6)}><Icon name="arrow_forward" size={16} /></button>
            <button className="btn-ghost btn-sm" aria-label="Zoom in" onClick={() => scene.current?.zoom(0.82)}><Icon name="zoom_in" size={16} /></button>
            <button className="btn-ghost btn-sm" aria-label="Zoom out" onClick={() => scene.current?.zoom(1 / 0.82)}><Icon name="zoom_out" size={16} /></button>
            <button className="btn-ghost btn-sm" onClick={() => scene.current?.showSide(side, true)}>{kind === "tee" ? "Reset view" : "Print side"}</button>
          </div>
          {kind === "tee" && (
            <details className={expanded && editing ? "relative hidden sm:block" : "relative"}>
              <summary className="cursor-pointer rounded-lg px-2 py-2 text-sm font-semibold text-primary">Background</summary>
              <div role="group" aria-label="Preview background" className="flex flex-wrap items-center gap-1.5 py-2">
                {(Object.keys(teeBackdrops) as TeeBackdrop[]).map(name => (
                  <button type="button" key={name} aria-label={name} aria-pressed={backdrop === name}
                    title={name} onClick={() => setBackdrop(name)}
                    className="btn-ghost btn-sm px-2 aria-pressed:border-primary">
                    <span aria-hidden="true" className="h-4 w-4 rounded-full border border-outline"
                      style={{ backgroundColor: teeBackdrops[name][1] }} />
                    {backdrop === name && name}
                  </button>
                ))}
              </div>
            </details>
          )}
          {kind === "tee" && (
            <>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className="btn-ghost btn-sm aria-pressed:border-primary aria-pressed:text-primary"
                  aria-pressed={guide} onClick={() => setGuide(!guide)}>Print guide</button>
                <button type="button" className={`btn-ghost btn-sm ${expanded && editing ? "hidden sm:inline-flex" : ""}`} onClick={() => scene.current?.toggleSpin()}>
                  {spinning ? "Stop spin" : "360° spin"}
                </button>
                <button type="button" className={`btn-ghost btn-sm ${expanded && editing ? "hidden sm:inline-flex" : ""}`} disabled={saving} onClick={savePreview}>
                  <Icon name="download" size={15} />{saving ? "Saving…" : "Save preview"}
                </button>
              </div>
              {saveError && <p role="alert" className="text-xs text-danger">{saveError}</p>}
            </>
          )}
          <p className={`text-xs text-slate ${expanded && editing ? "hidden sm:block" : ""}`}>{dragMode === "move" ? "Drag your design to move it." : dragMode === "resize" ? "Drag artwork right to enlarge or left to shrink." : "Drag artwork left or right to turn it."} Drag the product to rotate it.</p>
        </div>
      )}
    </>
  );
  if (kind !== "tee") return viewer;
  return (
    <dialog ref={dialog} open aria-label="T-shirt preview" onCancel={event => { event.preventDefault(); collapse(); }}
      className={expanded
        ? "fixed inset-0 m-0 flex h-[100dvh] max-h-none w-screen max-w-none flex-col bg-surface p-0 text-ink"
        : "static m-0 w-full max-w-none bg-transparent p-0 text-ink"}>
      {expanded && (
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2">
          <h2 className="hidden text-base font-semibold sm:block">T-shirt preview</h2>
          <div role="group" aria-label="View print side" className="flex gap-1">
            {areas.map(area => (
              <button key={area.side} type="button" aria-pressed={area.side === side} onClick={() => selectSide(area.side)}
                className="btn-ghost btn-sm aria-pressed:border-primary aria-pressed:text-primary">{area.label}</button>
            ))}
          </div>
          <button type="button" className="btn-ghost btn-sm" aria-expanded={editing} onClick={() => setEditing(!editing)}>Artwork tools</button>
          <button type="button" autoFocus onClick={collapse} className="btn-ghost btn-sm">Close preview</button>
        </header>
      )}
      <div className={expanded ? "flex min-h-0 flex-1 flex-col sm:flex-row" : undefined}>
        <div className={expanded ? "flex min-h-0 min-w-0 flex-1 flex-col" : undefined}>{viewer}</div>
        {expanded && editing && <div ref={setToolHost} className="max-h-[38dvh] shrink-0 overflow-y-auto border-t border-line p-4 sm:max-h-none sm:w-72 sm:border-l sm:border-t-0 lg:w-80" />}
      </div>
    </dialog>
  );
}

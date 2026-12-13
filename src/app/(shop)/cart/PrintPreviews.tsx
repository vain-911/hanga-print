"use client";

import { useRef, useState } from "react";

type Face = { side: string; label: string };

export function PrintPreviews({ designId, productName, faces }: { designId: string; productName: string; faces: Face[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(faces[0]);
  const url = (face: Face) => `/api/media/design/${encodeURIComponent(designId)}?side=${encodeURIComponent(face.side)}`;
  if (!active) return null;
  return <div className="flex flex-wrap gap-2">
    {faces.map(face => <button key={face.side} type="button" aria-haspopup="dialog"
      aria-label={`View ${face.label} preview`} className="grid justify-items-center gap-1 text-sm font-medium"
      onClick={() => { setActive(face); dialog.current?.showModal(); }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url(face)} alt="" className="h-20 w-20 rounded-xl bg-stock object-contain sm:h-28 sm:w-28" />
      {face.label}
    </button>)}
    <dialog ref={dialog} aria-label={`${productName} print preview`}
      className="m-auto w-[min(94vw,600px)] rounded-xl bg-surface p-4 text-ink backdrop:bg-black/60">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{productName} · {active.label}</h2>
        <button type="button" className="btn-ghost" onClick={() => dialog.current?.close()}>Close</button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url(active)} alt={`${active.label} artwork on ${productName}`} className="max-h-[65dvh] w-full rounded-lg object-contain" />
      {faces.length > 1 && <div className="mt-3 flex gap-2">{faces.map(face =>
        <button type="button" key={face.side} className="btn-ghost aria-pressed:border-primary" aria-pressed={face.side === active.side}
          onClick={() => setActive(face)}>{face.label}</button>)}</div>}
    </dialog>
  </div>;
}

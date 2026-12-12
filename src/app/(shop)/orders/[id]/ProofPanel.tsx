"use client";
import { useActionState, useState } from "react";
import { decideProof } from "./actions";
import { Icon } from "@/components/Icon";

export function ProofPanel({ orderId, token, proof }: { orderId: string; token: string; proof: { id: string; version: number; note: string; src: string } }) {
  const [mode, setMode] = useState<"view" | "changes">("view");
  const [approveState, approve, approving] = useActionState(decideProof.bind(null, orderId, token, proof.id, true), null);
  const [changeState, change, changing] = useActionState(decideProof.bind(null, orderId, token, proof.id, false), null);
  const err = (approveState as { error?: string } | null)?.error || (changeState as { error?: string } | null)?.error;
  return (
    <section id="order-proof" tabIndex={-1} className="card scroll-mt-4 border-accent p-5 ring-2 ring-accent/40">
      <h2 className="flex items-center gap-2 font-semibold"><Icon name="fact_check" className="text-accent-on" /> Please check your print proof (v{proof.version})</h2>
      <p className="mt-1 text-sm text-slate">Our team prepared this proof before printing. We won’t print until you reply.</p>
      {proof.note && <p className="mt-3 rounded-xl bg-accent-container p-3 text-sm"><b>From HangaPrint:</b> {proof.note}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={proof.src} alt={`Print proof version ${proof.version}`} className="mt-4 w-full rounded-xl border border-line bg-ivory object-contain" />
      {mode === "view" ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <form action={approve}><button className="btn-primary w-full py-3" disabled={approving}><Icon name="check_circle" /> {approving ? "Saving…" : "Approve & print"}</button></form>
          <button className="btn-ghost py-3" onClick={() => setMode("changes")}>Request a change</button>
        </div>
      ) : (
        <form action={change} className="mt-4 space-y-2">
          <label htmlFor="comment" className="label">What should we change?</label>
          <textarea id="comment" name="comment" className="input min-h-24" required minLength={3} placeholder="e.g. Make the logo a bit smaller and move it up" />
          <div className="flex gap-2">
            <button className="btn-primary" disabled={changing}>{changing ? "Sending…" : "Send request"}</button>
            <button type="button" className="btn-ghost" onClick={() => setMode("view")}>Back</button>
          </div>
        </form>
      )}
      {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
    </section>
  );
}

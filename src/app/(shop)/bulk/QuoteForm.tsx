"use client";
import { useActionState } from "react";
import { submitQuote } from "./actions";
import { Icon } from "@/components/Icon";

export function QuoteForm() {
  const [state, action, pending] = useActionState(submitQuote, null);
  if ((state as { ok?: boolean } | null)?.ok) {
    return (
      <div className="card p-8 text-center">
        <Icon name="mark_email_read" size={40} className="text-success" />
        <h2 className="mt-3 text-xl font-semibold">Request received</h2>
        <p className="mt-2 text-slate">We’ll call or WhatsApp you within one working day with a quote and samples.</p>
      </div>
    );
  }
  return (
    <form action={action} className="card space-y-4 p-5">
      <div>
        <label className="label" htmlFor="product">Product</label>
        <select className="input" id="product" name="product" required>
          <option value="T-shirts">Classic Cotton Tee</option><option value="Mugs">Ceramic Mug</option><option>T-shirts and mugs</option><option>Something else</option>
        </select>
      </div>
      <div><label className="label" htmlFor="qty">Quantity</label><input className="input" id="qty" name="quantity" type="number" min={10} max={100000} required defaultValue={25} /></div>
      <div><label className="label" htmlFor="deadline">Needed by</label><input className="input" id="deadline" name="deadline" maxLength={40} placeholder="e.g. 21 December" /></div>
      <div><label className="label" htmlFor="name">Full name</label><input className="input" id="name" name="name" minLength={2} maxLength={80} required autoComplete="name" /></div>
      <div><label className="label" htmlFor="phone">Phone number</label><input className="input" id="phone" name="phone" required inputMode="tel" autoComplete="tel" placeholder="e.g. +250 78X XXX XXX" /></div>
      <details>
        <summary className="cursor-pointer text-sm font-medium text-primary">Add organisation or order details</summary>
        <div className="mt-3 space-y-3">
          <div><label className="label" htmlFor="org">Organisation (optional)</label><input className="input" id="org" name="organization" maxLength={120} /></div>
          <div><label className="label" htmlFor="notes">Details (optional)</label><textarea className="input min-h-24" id="notes" name="notes" maxLength={1500} placeholder="Colours, sizes, artwork or delivery location" /></div>
        </div>
      </details>
      {state && "error" in state && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Sending…" : "Request a quote"}</button>
    </form>
  );
}

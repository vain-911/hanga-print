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
    <form action={action} className="card grid gap-4 p-5 sm:grid-cols-2">
      <div><label className="label" htmlFor="name">Your name</label><input className="input" id="name" name="name" required autoComplete="name" /></div>
      <div><label className="label" htmlFor="phone">Phone / WhatsApp</label><input className="input" id="phone" name="phone" required inputMode="tel" placeholder="078…" /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="org">Organisation <span className="font-normal text-slate">(optional)</span></label><input className="input" id="org" name="organization" placeholder="Company, school, church, event…" /></div>
      <div>
        <label className="label" htmlFor="product">Product</label>
        <select className="input" id="product" name="product" required>
          <option>T-shirts</option><option>Mugs</option><option>T-shirts and mugs</option><option>Something else</option>
        </select>
      </div>
      <div><label className="label" htmlFor="qty">Approximate quantity</label><input className="input" id="qty" name="quantity" type="number" min={10} required defaultValue={30} /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="deadline">When do you need it?</label><input className="input" id="deadline" name="deadline" placeholder="e.g. before 20 January" /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="notes">Details</label><textarea className="input min-h-28" id="notes" name="notes" placeholder="Colours, sizes mix, logo/artwork, front/back, delivery location…" /></div>
      {(state as { error?: string } | null)?.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{(state as { error: string }).error}</p>}
      <button className="btn-primary py-3 sm:col-span-2" disabled={pending}>{pending ? "Sending…" : "Request a quote"}</button>
    </form>
  );
}

"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PhoneVerify } from "@/components/shop/PhoneVerify";
import type { CartLine } from "@/lib/data";
import { Icon } from "@/components/Icon";
import { rwf } from "@/lib/format";
import { KIGALI_DISTRICTS } from "@/lib/config";
import { displayPhone } from "@/lib/phone";

type Props = {
  idempotencyKey: string;
  items: Pick<CartLine, "designId" | "productName" | "colorName" | "size" | "quantity">[];
  verifiedPhone: string | null; defaultName: string; subtotal: number; deliveryFee: number;
  pickupLocation: string; deliveryNote: string; testMode: boolean;
};

export function CheckoutForm(p: Props) {
  const router = useRouter();
  const [verifiedPhone, setVerifiedPhone] = useState(p.verifiedPhone);
  const [guest, setGuest] = useState(false);
  const verified = !!verifiedPhone;
  const [name, setName] = useState(p.defaultName);
  const [fulfillment, setF] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [district, setDistrict] = useState<string>("");
  const [addressLine, setAddress] = useState("");
  const [addressNotes, setNotes] = useState("");
  const [printAsShown, setPAS] = useState(false);
  const [acceptPolicy, setPolicy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const idempotencyKey = useRef(p.idempotencyKey);
  const fee = fulfillment === "DELIVERY" ? p.deliveryFee : 0;

  const submit = async () => {
    setErr(null); setBusy(true);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, fulfillment, district: district || undefined, addressLine, addressNotes, printAsShown, acceptPolicy, deferPayment: true, idempotencyKey: idempotencyKey.current }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Checkout could not be completed.");
      router.push(result.next);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Checkout could not be completed.");
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,34.5%)]">
      <div className="card min-w-0 space-y-4 p-4 sm:p-6">
        <section className="space-y-4" aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-[22px] font-semibold">Contact details</h2>
          {verified && <div>
            <label htmlFor="name" className="label">Full name</label>
            <input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>}
          {verified ? (
            <div>
              <p className="label">Phone number</p>
              <p className="flex min-h-11 items-center rounded-xl border border-line px-3">{verifiedPhone}</p>
              <p className="badge-success mt-2">Phone verified</p>
            </div>
          ) : guest ? (
            <div className="space-y-2">
              <PhoneVerify purpose="checkout" onVerified={(phone) => setVerifiedPhone(displayPhone(phone))} />
              <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline" href="/account?next=checkout">Sign in instead</Link>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <Link className="btn-ghost" href="/account?next=checkout">Sign in</Link>
              <button className="btn-primary" type="button" onClick={() => setGuest(true)}>Continue as guest</button>
            </div>
          )}
        </section>

        <fieldset disabled={!verified || busy} className="space-y-4 border-t border-line pt-4 disabled:opacity-60">
          <legend className="sr-only">Delivery and print approval</legend>
          <h2 className="text-[22px] font-semibold">How should we get it to you?</h2>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Delivery or pickup">
            {([["DELIVERY", "Kigali delivery", rwf(p.deliveryFee)], ["PICKUP", "Pickup", "Free"]] as const).map(([value, text, price]) => (
              <label key={value} className={`cursor-pointer rounded-xl border p-3 focus-within:ring-2 focus-within:ring-primary ${fulfillment === value ? "border-primary bg-primary-container" : "border-line bg-surface"}`}>
                <input type="radio" name="fulfillment" className="sr-only" checked={fulfillment === value} onChange={() => setF(value)} />
                <span className="block text-sm font-semibold">{text}</span><span className="block text-[13px] text-slate">{price}</span>
              </label>
            ))}
          </div>
          {fulfillment === "DELIVERY" ? (
            <div className="space-y-3">
              <div>
                <label htmlFor="district" className="label">District</label>
                <select id="district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)} required>
                  <option value="">Choose a district</option>
                  {KIGALI_DISTRICTS.map((d) => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="addr" className="label">Delivery address <span className="sr-only">(Sector, street or landmark)</span></label>
                <input id="addr" className="input" value={addressLine} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. street and nearby landmark" required />
              </div>
              <details>
                <summary className="cursor-pointer text-sm font-medium text-primary">Add directions for the rider</summary>
                <label htmlFor="notes" className="label mt-2">Directions for the rider <span className="font-normal text-slate">(optional)</span></label>
                <input id="notes" className="input" value={addressNotes} onChange={(e) => setNotes(e.target.value)} />
              </details>
              {p.deliveryNote && <p className="hint">{p.deliveryNote}</p>}
            </div>
          ) : (
            <p className="rounded-xl bg-ivory p-3 text-sm"><Icon name="location_on" size={16} className="text-primary" /> {p.pickupLocation}. We’ll text you when it’s ready.</p>
          )}

          <section className="space-y-3 border-t border-line pt-4">
            <h2 className="text-[22px] font-semibold">Approve your print</h2>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" checked={printAsShown} onChange={(e) => setPAS(e.target.checked)} />
              <span><b className="block font-semibold">Print as shown</b><span className="text-slate">I approve the design placement, spelling and size in my preview. Colours on screen are approximate.</span></span>
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" checked={acceptPolicy} onChange={(e) => setPolicy(e.target.checked)} />
              <span><b className="block font-semibold">Order policies</b><span className="text-slate">I own or have permission to use this artwork and accept the <a href="/help#policies" target="_blank" className="text-primary underline">order, refund and privacy terms</a>.</span></span>
            </label>
          </section>
        </fieldset>
      </div>

      <aside className="card h-fit space-y-3 p-5 lg:sticky lg:top-6">
        <h2 className="text-[22px] font-semibold">Order summary</h2>
        <ul className="space-y-3 border-b border-line pb-3">
          {p.items.map((item) => <li key={item.designId} className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/media/design/${item.designId}`} alt="" className="h-[62px] w-[62px] shrink-0 rounded-xl bg-stock object-cover" />
            <div><p className="font-semibold">{item.productName}</p><p className="text-[13px] text-slate">{item.colorName}{item.size ? ` · ${item.size}` : ""} · Qty {item.quantity}</p></div>
          </li>)}
        </ul>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-slate">Subtotal</dt><dd className="tabular font-semibold">{rwf(p.subtotal)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate">{fulfillment === "DELIVERY" ? "Kigali delivery" : "Pickup"}</dt><dd className="tabular font-semibold">{fee ? rwf(fee) : "Free"}</dd></div>
          <div className="flex items-center justify-between gap-3 border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular text-xl">{rwf(p.subtotal + fee)}</dd></div>
        </dl>
        {err && <p role="alert" className="rounded-xl bg-danger-container p-3 text-sm text-danger">{err}</p>}
        <button className="btn-primary w-full" disabled={!verified || !printAsShown || !acceptPolicy || busy || name.trim().length < 2 || (fulfillment === "DELIVERY" && (!district || addressLine.trim().length < 4))} onClick={submit}>
          {busy ? "Placing order…" : "Continue to payment"}
        </button>
        <p className="hint">{p.testMode ? "Test mode: no real money is charged." : "You’ll get a Mobile Money prompt on your phone."}</p>
      </aside>
    </div>
  );
}

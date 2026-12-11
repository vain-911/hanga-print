"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PhoneVerify } from "@/components/shop/PhoneVerify";
import { Icon } from "@/components/Icon";
import { rwf } from "@/lib/format";
import { KIGALI_DISTRICTS } from "@/lib/config";

type Props = {
  verifiedPhone: string | null; defaultName: string; subtotal: number; deliveryFee: number;
  pickupLocation: string; deliveryNote: string; testMode: boolean;
};

export function CheckoutForm(p: Props) {
  const router = useRouter();
  const [verified, setVerified] = useState(!!p.verifiedPhone);
  const [name, setName] = useState(p.defaultName);
  const [fulfillment, setF] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [district, setDistrict] = useState<string>("");
  const [addressLine, setAddress] = useState("");
  const [addressNotes, setNotes] = useState("");
  const [printAsShown, setPAS] = useState(false);
  const [acceptPolicy, setPolicy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const idem = useMemo(() => crypto.randomUUID(), []);
  const fee = fulfillment === "DELIVERY" ? p.deliveryFee : 0;

  const submit = async () => {
    setErr(null); setBusy(true);
    const r = await fetch("/api/checkout", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, fulfillment, district: district || undefined, addressLine, addressNotes, printAsShown, acceptPolicy, idempotencyKey: idem }),
    });
    const b = await r.json();
    if (!r.ok) { setBusy(false); return setErr(b.error); }
    router.push(b.next);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <section className="card p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white">1</span> Your phone</h2>
          {verified ? (
            <p className="flex items-center gap-2 text-sm"><Icon name="verified" className="text-success" /> Verified{p.verifiedPhone ? `: ${p.verifiedPhone}` : ""}</p>
          ) : (
            <PhoneVerify onVerified={() => { setVerified(true); router.refresh(); }} />
          )}
        </section>

        <fieldset disabled={!verified} className="space-y-6 disabled:opacity-50">
          <section className="card space-y-4 p-5">
            <h2 className="flex items-center gap-2 font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white">2</span> Delivery</h2>
            <div>
              <label htmlFor="name" className="label">Full name</label>
              <input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Delivery or pickup">
              {([["DELIVERY", "local_shipping", "Kigali delivery", rwf(p.deliveryFee)], ["PICKUP", "storefront", "Pickup", "Free"]] as const).map(([v, icon, label, price]) => (
                <button type="button" key={v} role="radio" aria-checked={fulfillment === v} onClick={() => setF(v)}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left ${fulfillment === v ? "border-primary bg-primary-container" : "border-line bg-white"}`}>
                  <Icon name={icon} className="text-primary" />
                  <span className="flex-1"><span className="block text-sm font-semibold">{label}</span><span className="text-xs text-slate">{price}</span></span>
                </button>
              ))}
            </div>
            {fulfillment === "DELIVERY" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="district" className="label">District</label>
                  <select id="district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)} required>
                    <option value="">Choose…</option>
                    {KIGALI_DISTRICTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="addr" className="label">Sector, street or landmark</label>
                  <input id="addr" className="input" value={addressLine} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. Kimihurura, KG 624 St" required />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="notes" className="label">Directions for the rider <span className="font-normal text-slate">(optional)</span></label>
                  <input id="notes" className="input" value={addressNotes} onChange={(e) => setNotes(e.target.value)} />
                </div>
                <p className="hint sm:col-span-2">{p.deliveryNote}</p>
              </div>
            ) : (
              <p className="rounded-xl bg-ivory p-3 text-sm"><Icon name="location_on" size={16} className="text-primary" /> {p.pickupLocation}. We’ll text you when it’s ready.</p>
            )}
          </section>

          <section className="card space-y-3 p-5">
            <h2 className="flex items-center gap-2 font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs text-white">3</span> Confirm</h2>
            <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 accent-primary" checked={printAsShown} onChange={(e) => setPAS(e.target.checked)} />
              <span><b>Print as shown.</b> I’ve checked my design preview (spelling, placement, size). Colours on screen are approximate. If our team spots a problem, we’ll contact me before printing.</span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 accent-primary" checked={acceptPolicy} onChange={(e) => setPolicy(e.target.checked)} />
              <span>I own or have permission to use this artwork, and I accept the <a href="/help#policies" target="_blank" className="text-primary underline">order, refund & privacy terms</a>.</span>
            </label>
          </section>
        </fieldset>
      </div>

      <aside className="card h-fit space-y-3 p-5 lg:sticky lg:top-24">
        <h2 className="font-semibold">Order total</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{rwf(p.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>{fulfillment === "DELIVERY" ? "Delivery" : "Pickup"}</dt><dd className="tabular">{fee ? rwf(fee) : "Free"}</dd></div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd className="tabular">{rwf(p.subtotal + fee)}</dd></div>
        </dl>
        {err && <p role="alert" className="rounded-xl bg-danger-container p-3 text-sm text-danger">{err}</p>}
        <button className="btn-primary w-full py-3 text-base" disabled={!verified || !printAsShown || !acceptPolicy || busy || name.trim().length < 2} onClick={submit}>
          <Icon name="lock" /> {busy ? "Placing order…" : `Pay ${rwf(p.subtotal + fee)} with MoMo`}
        </button>
        <p className="hint text-center">{p.testMode ? "Test mode: no real money is charged." : "You’ll get a prompt on your phone to approve the payment."}</p>
      </aside>
    </div>
  );
}

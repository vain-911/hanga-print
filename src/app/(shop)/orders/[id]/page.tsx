import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getOrderForViewer } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";
import { customerStatus } from "@/lib/orders/state";
import { dateTime, orderNo, rwf } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { Icon } from "@/components/Icon";
import { BRAND } from "@/lib/config";
import { ProofPanel } from "./ProofPanel";

export const metadata = { title: "Order" };
const STEPS = ["Paid", "Confirmed", "Printing & QC", "On its way", "Delivered"];

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t: tok } = await searchParams;
  const o = await getOrderForViewer(id, tok ?? null, (await getCustomerSession())?.cid ?? null);
  if (!o) notFound();
  const token = o.accessToken;
  const items = await db.select().from(t.orderItems).where(eq(t.orderItems.orderId, o.id));
  const events = await db.select().from(t.orderEvents).where(and(eq(t.orderEvents.orderId, o.id), eq(t.orderEvents.visibleToCustomer, true))).orderBy(asc(t.orderEvents.createdAt));
  const proof = (await db.select().from(t.proofs).where(and(eq(t.proofs.orderId, o.id), eq(t.proofs.status, "PENDING"))).orderBy(desc(t.proofs.version)))[0];
  const cs = customerStatus(o);
  const tone = { neutral: "badge-neutral", info: "badge-info", warn: "badge-warn", success: "badge-success", danger: "badge-danger" }[cs.tone];

  return (
    <div className="container-x max-w-3xl space-y-6 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate">Order {orderNo(o.number)} · placed {dateTime(o.createdAt)}</p>
          <h1 className="mt-1 text-2xl font-bold">{cs.label}</h1>
        </div>
        <span className={tone}>{cs.label}</span>
      </div>

      {o.status === "PENDING_PAYMENT" && (
        <div className="card flex items-center justify-between gap-3 p-4">
          <p className="text-sm">This order hasn’t been paid yet.</p>
          <Link href={`/pay/${o.id}?t=${token}`} className="btn-primary">Pay {rwf(o.total)}</Link>
        </div>
      )}

      {cs.step >= 0 && o.status !== "PENDING_PAYMENT" && (
        <ol className="grid grid-cols-5 gap-1" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s} className="text-center">
              <div className={`h-1.5 rounded-full ${i <= cs.step ? "bg-primary" : "bg-line"}`} />
              <p className={`mt-1.5 text-[11px] sm:text-xs ${i <= cs.step ? "font-semibold text-ink" : "text-slate"}`}>{s}</p>
            </li>
          ))}
        </ol>
      )}

      {proof && o.proofStatus === "REQUESTED" && (
        <ProofPanel orderId={o.id} token={token} proof={{ id: proof.id, version: proof.version, note: proof.note, src: `/api/media/proof/${proof.id}?t=${token}` }} />
      )}
      {o.proofStatus === "CHANGES_REQUESTED" && (
        <p className="card p-4 text-sm"><Icon name="edit_note" className="text-primary" /> Thanks — we received your change request and will send an updated proof shortly.</p>
      )}

      <section className="card divide-y divide-line">
        {items.map((i) => (
          <div key={i.id} className="flex gap-4 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/media/design/${i.designId}?t=${token}`} alt={`${i.productName} design`} className="h-20 w-20 rounded-xl bg-ivory object-cover" />
            <div className="flex-1">
              <p className="font-semibold">{i.productName}</p>
              <p className="text-sm text-slate">{i.colorName}{i.size ? ` · ${i.size}` : ""} · {i.priceBreakdown.map((p) => p.label).join(", ")}</p>
              <p className="text-sm text-slate">{i.quantity} × {rwf(i.unitPrice)}</p>
            </div>
            <p className="tabular font-semibold">{rwf(i.lineTotal)}</p>
          </div>
        ))}
        <dl className="space-y-1 p-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{rwf(o.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>{o.fulfillment === "DELIVERY" ? "Delivery" : "Pickup"}</dt><dd className="tabular">{o.deliveryFee ? rwf(o.deliveryFee) : "Free"}</dd></div>
          <div className="flex justify-between font-bold"><dt>Total</dt><dd className="tabular">{rwf(o.total)}</dd></div>
          {o.amountRefunded > 0 && <div className="flex justify-between text-success"><dt>Refunded</dt><dd className="tabular">−{rwf(o.amountRefunded)}</dd></div>}
        </dl>
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">{o.fulfillment === "DELIVERY" ? "Delivery to" : "Pickup"}</h2>
          <p>{o.customerName} · {displayPhone(o.phone)}</p>
          {o.fulfillment === "DELIVERY" ? <p className="text-slate">{o.addressLine}, {o.district}{o.addressNotes ? ` — ${o.addressNotes}` : ""}</p> : <p className="text-slate">We’ll text you when it’s ready to collect.</p>}
        </section>
        <section className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">Need help?</h2>
          <p className="text-slate">Something wrong with your order? Message us with your order number and we’ll make it right.</p>
          <a href={`https://wa.me/${BRAND.supportWhatsApp}?text=${encodeURIComponent(`Hi HangaPrint, about order ${orderNo(o.number)}`)}`} className="btn-ghost btn-sm mt-3"><Icon name="chat" size={16} /> WhatsApp support</a>
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-semibold">Updates</h2>
        <ol className="space-y-3 border-l-2 border-line pl-5">
          {events.slice().reverse().map((e) => (
            <li key={e.id} className="relative">
              <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-primary" />
              <p className="text-sm font-medium">{e.message}</p>
              <p className="text-xs text-slate">{dateTime(e.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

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
  const pickup = o.fulfillment === "PICKUP";
  const label = o.status === "IN_PRODUCTION" ? "Printing has started" : o.status === "COMPLETED" && pickup ? "Collected" : cs.label;
  const steps = [
    ["Order paid", "Payment confirmed"],
    ["Printing", "Your order is being printed"],
    ["Quality check", "We’ll check your print and product"],
    pickup ? ["Pickup", "We’ll text you when your order is ready"] : ["Kigali delivery", "We’ll send an SMS when it’s on the way"],
  ];
  const currentStep = o.status === "IN_PRODUCTION" ? 1 : o.status === "QC" ? 2 : cs.step >= 3 ? 3 : 0;
  const statusCopy = o.status === "PENDING_PAYMENT" ? "Complete your payment to confirm this order."
    : o.status === "CANCELLED" ? "Contact support if you have a question about this order."
    : o.status === "COMPLETED" ? "Your order is complete."
    : o.status === "READY_FOR_PICKUP" ? "Your order is ready to collect."
    : o.status === "OUT_FOR_DELIVERY" ? "Your order is on its way."
    : o.proofStatus === "REQUESTED" ? "Review the proof below so we can continue with your order."
    : o.proofStatus === "CHANGES_REQUESTED" ? "We’ll share a new proof when it’s ready."
    : "We’ll text you when your order is ready to go.";

  return (
    <div className="customer-flow space-y-5">
      <header className="space-y-2">
        <h1 className="h-display">Track your order</h1>
        <p className="text-slate">Order {orderNo(o.number)}</p>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-deep px-4 py-5 text-white sm:px-6">
        <div className="space-y-2">
          <h2 className="text-[26px] font-bold leading-tight sm:text-[36px]">{label}</h2>
          <p className="text-[15px] text-on-deep">{statusCopy}</p>
        </div>
        {o.status === "PENDING_PAYMENT"
          ? <Link href={`/pay/${o.id}?t=${token}`} className="btn bg-white text-deep hover:bg-on-deep">Pay {rwf(o.total)}</Link>
          : <Icon name="inventory_2" size={40} className="hidden text-on-deep sm:inline-block" />}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(310px,34.5%)]">
        {o.status !== "PENDING_PAYMENT" && o.status !== "CANCELLED" && (
          <section className="card p-5">
            <h2 className="mb-4 text-[22px] font-semibold">Order timeline</h2>
            <ol className="space-y-4" aria-label="Order progress">
              {steps.map(([title, detail], index) => {
                const done = index === 0 || index < currentStep || o.status === "COMPLETED";
                const current = index === currentStep && !done;
                return <li key={title} aria-current={current ? "step" : undefined} className="flex items-start gap-3">
                  <span aria-hidden="true" className={`grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full ${done ? "bg-success-container text-success" : current ? "bg-primary-button text-white" : "bg-ivory"}`}>
                    {done ? <Icon name="check" size={16} /> : current ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                  </span>
                  <div><p className={`font-semibold ${current ? "text-primary" : ""}`}>{title}</p><p className="text-sm text-slate">{detail}</p></div>
                </li>;
              })}
            </ol>
          </section>
        )}
        <aside className="card h-fit p-5">
          <h2 className="text-xl font-semibold">Need help with this order?</h2>
          <p className="mt-2 text-[15px] text-slate">Include order {orderNo(o.number)} when you contact support.</p>
          <a href={`https://wa.me/${BRAND.supportWhatsApp}?text=${encodeURIComponent(`Hi HangaPrint, about order ${orderNo(o.number)}`)}`} className="btn-ghost mt-3">Contact support</a>
        </aside>
      </div>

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

      <div className="grid gap-6">
        <section className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">{o.fulfillment === "DELIVERY" ? "Delivery to" : "Pickup"}</h2>
          <p>{o.customerName} · {displayPhone(o.phone)}</p>
          {o.fulfillment === "DELIVERY" ? <p className="text-slate">{o.addressLine}, {o.district}{o.addressNotes ? ` — ${o.addressNotes}` : ""}</p> : <p className="text-slate">We’ll text you when it’s ready to collect.</p>}
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-semibold">Updates</h2>
        <ol className="space-y-3 border-l-2 border-line pl-5">
          {events.slice().reverse().map((e) => (
            <li key={e.id} className="relative">
              <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-primary-button" />
              <p className="text-sm font-medium">{e.message}</p>
              <p className="text-xs text-slate">{dateTime(e.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

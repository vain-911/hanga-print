import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { isSandbox } from "@/lib/payments";
import { rwf } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { Icon } from "@/components/Icon";
import { Simulator } from "./Simulator";

export const metadata = { title: "Test payment" };

export default async function SandboxPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ o?: string; t?: string }> }) {
  if (!isSandbox()) notFound();
  const { ref } = await params;
  const sp = await searchParams;
  const pay = (await db.select().from(t.payments).where(eq(t.payments.providerRef, ref)))[0];
  if (!pay) notFound();
  const order = (await db.select().from(t.orders).where(eq(t.orders.id, pay.orderId)))[0];
  const back = `/pay/${order.id}?t=${sp.t ?? order.accessToken}`;
  return (
    <div className="container-x max-w-sm py-12">
      <div className="rounded-[32px] border-8 border-ink bg-surface p-6 shadow-xl">
        <p className="badge-warn mb-4"><Icon name="science" size={14} /> Test simulator — no real money</p>
        <p className="text-sm text-slate">Mobile Money request</p>
        <p className="tabular mt-1 text-3xl font-bold">{rwf(pay.amount)}</p>
        <p className="mt-1 text-sm">to <b>HangaPrint</b> from {displayPhone(pay.phone)}</p>
        <p className="mb-6 mt-1 text-xs text-slate">Ref {pay.providerRef} · status {pay.status}</p>
        {pay.status === "PENDING" ? <Simulator refId={ref} back={back} /> : <a href={back} className="btn-primary w-full">Back to order</a>}
      </div>
    </div>
  );
}

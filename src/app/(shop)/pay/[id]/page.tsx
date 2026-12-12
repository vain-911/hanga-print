import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { notFound } from "next/navigation";
import { getOrderForViewer } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";
import { displayPhone } from "@/lib/phone";
import { orderNo, rwf } from "@/lib/format";
import { isSandbox } from "@/lib/payments";
import { PayStatus } from "./PayStatus";

export const metadata = { title: "Payment" };

export default async function PayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t: token } = await searchParams;
  const session = await getCustomerSession();
  const o = await getOrderForViewer(id, token ?? null, session?.cid ?? null);
  if (!o) notFound();
  const [profile] = session ? await db.select({ accountCreatedAt: t.customers.accountCreatedAt })
    .from(t.customers).where(and(eq(t.customers.id, session.cid), eq(t.customers.phone, session.phone))).limit(1) : [];
  return (
    <div className="customer-flow max-w-[714px]">
      <PayStatus orderId={o.id} orderNumber={orderNo(o.number)} token={o.accessToken} phone={displayPhone(o.phone)} amount={rwf(o.total)} testMode={isSandbox()} hasAccount={!!profile?.accountCreatedAt} />
    </div>
  );
}

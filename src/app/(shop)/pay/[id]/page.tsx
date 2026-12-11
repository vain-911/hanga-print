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
  const o = await getOrderForViewer(id, token ?? null, (await getCustomerSession())?.cid ?? null);
  if (!o) notFound();
  return (
    <div className="container-x max-w-lg py-12">
      <p className="mb-6 text-center text-sm text-slate">Order {orderNo(o.number)}</p>
      <div className="card p-8">
        <PayStatus orderId={o.id} token={o.accessToken} phone={displayPhone(o.phone)} amount={rwf(o.total)} testMode={isSandbox()} />
      </div>
    </div>
  );
}

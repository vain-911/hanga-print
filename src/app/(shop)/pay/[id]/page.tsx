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
  return (
    <div className="customer-flow max-w-[714px]">
      <PayStatus orderId={o.id} orderNumber={orderNo(o.number)} token={o.accessToken} phone={displayPhone(o.phone)} amount={rwf(o.total)} testMode={isSandbox()} signedIn={session?.cid === o.customerId} />
    </div>
  );
}

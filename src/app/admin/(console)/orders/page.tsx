import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, t } from "@/db";
import { QUEUES, queueOf, isOverdue, type QueueKey } from "@/lib/orders/queues";
import { orderNo, rwf, dateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { PageTitle, ProofBadge, StatusBadge, FLAG_LABEL } from "@/components/admin/ui";

export const metadata = { title: "Orders" };

export default async function Orders({ searchParams }: { searchParams: Promise<{ queue?: string; q?: string; all?: string }> }) {
  const sp = await searchParams;
  const queue = sp.queue as QueueKey | undefined;
  const q = (sp.q || "").trim().toLowerCase();
  const rows = await db.select().from(t.orders).orderBy(desc(t.orders.createdAt)).limit(500);
  const partners = await db.select().from(t.partners);
  const filtered = rows.filter((o) => {
    if (queue && queueOf(o) !== queue) return false;
    if (!queue && !sp.all && (o.status === "COMPLETED" || (o.status === "CANCELLED" && queueOf(o) === null))) return false;
    if (q && !(orderNo(o.number).toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.phone.includes(q.replace(/^0/, "")))) return false;
    return true;
  });
  return (
    <>
      <PageTitle title={queue ? QUEUES[queue].label : sp.all ? "All orders" : "Open orders"} sub={queue ? QUEUES[queue].hint : undefined}>
        <form className="flex gap-2">
          {queue && <input type="hidden" name="queue" value={queue} />}
          <input name="q" defaultValue={sp.q} className="input w-56" placeholder="Order no, name or phone" />
          <button className="btn-ghost">Search</button>
        </form>
      </PageTitle>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/admin/orders" className={!queue && !sp.all ? "badge-info" : "badge-neutral"}>Open</Link>
        {(Object.keys(QUEUES) as QueueKey[]).map((k) => <Link key={k} href={`/admin/orders?queue=${k}`} className={queue === k ? "badge-info" : "badge-neutral"}>{QUEUES[k].label}</Link>)}
        <Link href="/admin/orders?all=1" className={sp.all ? "badge-info" : "badge-neutral"}>All incl. completed</Link>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-slate">
            <tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Status</th><th className="p-3">Partner</th><th className="p-3 text-right">Total</th><th className="p-3">Placed</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((o) => {
              const od = isOverdue(o);
              return (
                <tr key={o.id} className="hover:bg-ivory">
                  <td className="p-3"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-primary">{orderNo(o.number)}</Link>
                    <div className="mt-1 flex flex-wrap gap-1">{o.flags.map((f) => <span key={f} className="badge-warn">{FLAG_LABEL[f] ?? f}</span>)}</div></td>
                  <td className="p-3">{o.customerName}<div className="text-xs text-slate">{displayPhone(o.phone)} · {o.fulfillment === "DELIVERY" ? o.district : "Pickup"}</div></td>
                  <td className="p-3"><div className="flex flex-wrap gap-1"><StatusBadge status={o.status} /><ProofBadge status={o.proofStatus} /></div>{od && <p className="mt-1 text-xs text-warning">{od}</p>}</td>
                  <td className="p-3">{partners.find((p) => p.id === o.partnerId)?.name ?? <span className="text-slate">—</span>}</td>
                  <td className="tabular p-3 text-right">{rwf(o.total)}</td>
                  <td className="p-3 text-xs text-slate">{dateTime(o.createdAt)}</td>
                </tr>
              );
            })}
            {!filtered.length && <tr><td colSpan={6} className="p-8 text-center text-slate">No orders here.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

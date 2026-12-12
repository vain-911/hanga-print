import Link from "next/link";
import { desc, eq, gte, ne } from "drizzle-orm";
import { db, t } from "@/db";
import { QUEUES, queueOf, isOverdue, type QueueKey } from "@/lib/orders/queues";
import { orderNo, rwf, dateTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageTitle, StatusBadge } from "@/components/admin/ui";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const open = await db.select().from(t.orders).where(ne(t.orders.status, "COMPLETED")).orderBy(desc(t.orders.createdAt));
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const month = await db.select().from(t.orders).where(gte(t.orders.createdAt, monthStart));
  const quotes = await db.select().from(t.quoteRequests).where(eq(t.quoteRequests.status, "NEW"));

  const counts = Object.fromEntries(Object.keys(QUEUES).map((k) => [k, 0])) as Record<QueueKey, number>;
  for (const o of open) { const q = queueOf(o); if (q) counts[q]++; }
  const attention = open.filter((o) => isOverdue(o));

  const paid = month.filter((o) => o.paymentStatus !== "UNPAID");
  const revenue = paid.reduce((s, o) => s + o.amountPaid - o.amountRefunded, 0);
  const costed = paid.filter((o) => o.partnerCost !== null);
  const margin = costed.reduce((s, o) => s + (o.subtotal - (o.partnerCost ?? 0)), 0);
  const marginPct = costed.length ? Math.round((margin / costed.reduce((s, o) => s + o.subtotal, 0)) * 100) : null;
  const order: QueueKey[] = ["review", "route", "print", "proof", "production", "qc", "outgoing", "refund"];

  return (
    <>
      <PageTitle title="Overview" sub="What needs your attention today" />
      <section className="mb-5">
        <h2 className="mb-3 font-semibold">Follow-ups</h2>
        {attention.length === 0 ? <p className="card p-4 text-sm text-slate">Nothing overdue.</p> : (
          <ul className="card divide-y divide-line">
            {attention.map((o) => (
              <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-ivory">
                <span className="font-semibold">{orderNo(o.number)}</span><StatusBadge status={o.status} />
                <span className="text-sm text-warning">{isOverdue(o)}</span>
                <span className="w-full text-xs text-slate sm:ml-auto sm:w-auto">{o.customerName} · updated {dateTime(o.updatedAt)}</span>
              </Link></li>
            ))}
          </ul>
        )}
      </section>

      <h2 className="mb-3 text-lg font-semibold">Work queues</h2>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
        {order.map((k) => {
          const q = QUEUES[k];
          const n = counts[k];
          return (
            <Link key={k} href={`/admin/orders?queue=${k}`} className="card flex min-h-16 items-center gap-3 p-3 hover:border-primary sm:p-4">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${q.tone === "warn" ? "bg-warning-container text-warning" : q.tone === "danger" ? "bg-danger-container text-danger" : "bg-primary-container text-primary"}`}><Icon name={q.icon} /></span>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{q.label}</p><p className="text-xs text-slate">{q.hint}</p></div>
              <span className={`tabular text-xl font-semibold ${n ? "text-ink" : "text-slate"}`}>{n}</span>
              <Icon name="chevron_right" size={16} className="text-slate" />
            </Link>
          );
        })}
      </div>

      <section className="mt-6" aria-labelledby="month-title">
        <h2 id="month-title" className="mb-3 text-lg font-semibold">This month</h2>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
          <Kpi label="Paid orders" value={String(paid.length)} />
          <Kpi label="Net revenue" value={rwf(revenue)} />
          <Kpi label="Product margin (routed orders)" value={marginPct === null ? "—" : `${marginPct}%`} hint="Subtotal minus agreed partner cost" />
          <Kpi label="New group quote requests" value={String(quotes.length)} href="/admin/quotes" />
        </div>
      </section>
    </>
  );
}

function Kpi({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const body = (<><p className="text-xs font-medium text-slate">{label}</p><p className="tabular mt-1 break-words text-xl font-bold sm:text-2xl">{value}</p>{hint && <p className="text-[11px] text-slate">{hint}</p>}</>);
  return href ? <Link href={href} className="card p-3 hover:border-primary sm:p-4">{body}</Link> : <div className="card p-3 sm:p-4">{body}</div>;
}

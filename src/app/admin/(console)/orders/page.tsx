import Link from "next/link";
import { desc, inArray } from "drizzle-orm";
import { db, t } from "@/db";
import { Icon } from "@/components/Icon";
import { QUEUES, queueOf, isOverdue, type QueueKey } from "@/lib/orders/queues";
import { orderNo, dateTime } from "@/lib/format";
import { PageTitle, ProofBadge, StatusBadge, FLAG_LABEL } from "@/components/admin/ui";

export const metadata = { title: "Production queue" };

const nextAction: Record<QueueKey, string> = {
  review: "Review flagged order", route: "Assign partner", print: "Start production",
  proof: "Review proof status", production: "Monitor deadline", qc: "Inspect prints",
  outgoing: "Track handoff", refund: "Record refund", unpaid: "Await payment",
};
const primaryQueues = ["route", "production", "qc"] as const;
const remainingQueues = (Object.keys(QUEUES) as QueueKey[]).filter((key) => !primaryQueues.some((primary) => key === primary));

export default async function Orders({ searchParams }: { searchParams: Promise<{ queue?: string; q?: string; all?: string }> }) {
  const sp = await searchParams;
  const queue = sp.queue === "overdue" ? "overdue" : sp.queue && Object.hasOwn(QUEUES, sp.queue) ? sp.queue as QueueKey : undefined;
  const q = (sp.q || "").trim().toLowerCase();
  const [orders, partners] = await Promise.all([
    db.select().from(t.orders).orderBy(desc(t.orders.createdAt)).limit(500),
    db.select().from(t.partners),
  ]);
  const rows = orders.map((order) => ({ order, queue: queueOf(order), attention: isOverdue(order) }));
  const active = rows.filter((r) => r.queue);
  const needsAttention = active.filter((r) => r.attention);
  const workshopCount = new Set(active.filter((r) => r.queue === "production").map((r) => r.order.partnerId).filter(Boolean)).size;
  const urgent = needsAttention.find((r) => r.queue === "production") ?? needsAttention[0];
  const filtered = (sp.all && !queue ? rows : active).filter(({ order, queue: key, attention }) => {
    if (queue === "overdue" ? !attention : queue && key !== queue) return false;
    if (!q) return true;
    return orderNo(order.number).toLowerCase().includes(q) || order.customerName.toLowerCase().includes(q) || order.phone.includes(q.replace(/^0/, ""));
  });
  const items = filtered.length ? await db.select({
    orderId: t.orderItems.orderId, product: t.orderItems.productName, quantity: t.orderItems.quantity,
  }).from(t.orderItems).where(inArray(t.orderItems.orderId, filtered.map(({ order }) => order.id))) : [];
  const itemsByOrder = new Map<string, typeof items>();
  for (const item of items) {
    const orderItems = itemsByOrder.get(item.orderId) ?? [];
    orderItems.push(item);
    itemsByOrder.set(item.orderId, orderItems);
  }
  const partnerNames = new Map(partners.map((p) => [p.id, p.name]));
  const metric = [
    { href: "overdue", name: "Needs attention", hint: "Overdue jobs and proofs to follow up", count: needsAttention.length },
    { href: "route", name: "Ready to route", hint: "Paid, awaiting assignment", count: active.filter((r) => r.queue === "route").length },
    { href: "production", name: "In production", hint: `Across ${workshopCount} ${workshopCount === 1 ? "workshop" : "workshops"}`, count: active.filter((r) => r.queue === "production").length },
    { href: "qc", name: "Quality check", hint: "Ready for inspection", count: active.filter((r) => r.queue === "qc").length },
  ];
  const queueHref = (key?: string) => {
    const params = new URLSearchParams();
    if (key === "all") params.set("all", "1");
    else if (key) params.set("queue", key);
    if (sp.q) params.set("q", sp.q);
    return "/admin/orders" + (params.size ? `?${params}` : "");
  };

  return (
    <div className="space-y-5">
      <PageTitle title="Production queue" sub="Route paid orders, manage workshop deadlines and move completed prints into quality check.">
        <span className="badge-neutral">Africa/Kigali</span>
      </PageTitle>
      <div className="card grid grid-cols-2 overflow-hidden lg:grid-cols-4">
        {metric.map(({ href, name, hint, count }) => (
          <Link key={href} href={queueHref(href)} className="border-b border-line px-4 py-3 last:border-0 hover:bg-ivory lg:border-b-0 lg:border-r">
            <div className="flex flex-wrap items-baseline gap-x-2"><span className={`tabular text-[30px] font-semibold ${href === "overdue" ? "text-warning" : ""}`}>{count}</span><span className="font-semibold">{name}</span></div>
            <p className="text-sm text-slate">{hint}</p>
          </Link>
        ))}
      </div>
      {urgent && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-warning-container px-4 py-3 font-semibold text-warning">
          <p className="flex items-center gap-2"><Icon name="warning" size={19} /> {orderNo(urgent.order.number)} · {urgent.attention}</p>
          <Link href={`/admin/orders/${urgent.order.id}`} className="py-1 hover:underline">Open job</Link>
        </div>
      )}

      <section aria-labelledby="jobs-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="jobs-title" className="text-[25px] font-semibold">{sp.all && !queue ? "All jobs" : "Active jobs"}</h2>
          <Link href="/admin/partners" className="btn-ghost">Print partners</Link>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Production filters" className="flex flex-wrap items-center gap-2">
            {[[undefined, "All active"], ["overdue", "Overdue"], ...primaryQueues.map((key) => [key, QUEUES[key].label])].map(([key, label]) => {
              const selected = queue === key && !sp.all;
              return <Link key={label} href={queueHref(key)} aria-current={selected ? "page" : undefined} className={`btn btn-sm border ${selected ? "border-primary-container bg-primary-container text-primary-on" : "border-line bg-surface text-slate hover:text-primary"}`}>{label}</Link>;
            })}
            <details className="relative">
              <summary className={`btn-ghost btn-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden ${(queue && !["overdue", ...primaryQueues].includes(queue)) || sp.all ? "bg-primary-container text-primary-on" : ""}`}>More <Icon name="chevron_right" size={14} className="rotate-90" /></summary>
              <div className="absolute left-0 z-10 mt-1 grid w-48 rounded-xl border border-line bg-surface p-1 shadow-lg">
                {remainingQueues.map((key) => <Link key={key} href={queueHref(key)} aria-current={queue === key ? "page" : undefined} className="rounded-lg px-3 py-2 text-sm hover:bg-ivory">{QUEUES[key].label}</Link>)}
                <Link href={queueHref("all")} aria-current={sp.all ? "page" : undefined} className="rounded-lg px-3 py-2 text-sm hover:bg-ivory">All incl. completed</Link>
              </div>
            </details>
          </nav>
          <form action="/admin/orders" className="flex max-w-full gap-2">
            {queue && <input type="hidden" name="queue" value={queue} />}
            {!queue && sp.all && <input type="hidden" name="all" value="1" />}
            <input name="q" aria-label="Search by order number, name or phone" defaultValue={sp.q} className="input min-w-0 max-w-52 text-sm" placeholder="Order no, name or phone" />
            <button className="btn-ghost">Search</button>
          </form>
        </div>
        <div className="card relative max-w-full overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-ivory text-left text-[13px] text-slate">
              <tr>{["Job", "Status", "Print partner", "Due in Kigali", "Next action"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}<th scope="col" aria-label="Open job" className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map(({ order, queue: key, attention }) => {
                const orderItems = itemsByOrder.get(order.id) ?? [];
                return (
                  <tr key={order.id} className="hover:bg-ivory">
                    <th scope="row" className="min-w-36 px-4 py-3 text-left font-semibold">
                      {orderNo(order.number)}
                      <span className="block text-[13px] font-normal text-slate">{orderItems.map((item) => `${item.quantity} × ${item.product}`).join(", ") || order.customerName}</span>
                    </th>
                    <td className="px-4 py-3">
                      {attention && key === "production" ? <span className="badge-danger">Overdue</span> : key === "route" || key === "print" ? <span className="badge-info">{QUEUES[key].label}</span> : <StatusBadge status={order.status} />}
                      <div className="flex flex-wrap gap-1"><ProofBadge status={order.proofStatus} />{order.flags.map((f) => <span key={f} className="badge-warn">{FLAG_LABEL[f] ?? f}</span>)}</div>
                    </td>
                    <td className="px-4 py-3">{order.partnerId && partnerNames.get(order.partnerId) || "Unassigned"}</td>
                    <td className="tabular px-4 py-3">{dateTime(order.partnerDueAt)}</td>
                    <td className="px-4 py-3">{attention && key === "production" ? "Check with partner" : key ? nextAction[key] : "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3"><Link href={`/admin/orders/${order.id}`} className="font-semibold text-primary hover:underline" aria-label={`View job ${orderNo(order.number)}`}>View job</Link></td>
                  </tr>
                );
              })}
              {!filtered.length && <tr><td colSpan={6} className="p-8 text-center text-slate">{q ? "No orders match your search." : "No orders in this queue."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

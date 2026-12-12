import Link from "next/link";
import { asc, desc, inArray, isNotNull } from "drizzle-orm";
import { db, t } from "@/db";
import { PageTitle, StatusBadge } from "@/components/admin/ui";
import { ActionForm, Collapsible } from "../orders/[id]/Forms";
import { savePartner } from "../actions";
import type { Partner } from "@/db/schema";
import { dateTime, orderNo } from "@/lib/format";

export const metadata = { title: "Print partners" };

export default async function Partners({ searchParams }: { searchParams: Promise<{ partner?: string }> }) {
  const { partner: selectedId } = await searchParams;
  const [partners, routed] = await Promise.all([
    db.select().from(t.partners).orderBy(asc(t.partners.name)),
    db.select().from(t.orders).where(isNotNull(t.orders.partnerId)).orderBy(desc(t.orders.createdAt)),
  ]);
  const selected = partners.find((partner) => partner.id === selectedId) ?? partners[0];
  const now = Date.now();
  const overdue = (order: typeof t.orders.$inferSelect) => order.status === "IN_PRODUCTION" && !!order.partnerDueAt && order.partnerDueAt.getTime() < now;
  const open = routed.filter((order) => order.status !== "COMPLETED" && order.status !== "CANCELLED");
  const selectedJobs = open.filter((order) => order.partnerId === selected?.id).sort((a, b) => {
    return (a.partnerDueAt?.getTime() ?? Infinity) - (b.partnerDueAt?.getTime() ?? Infinity) || b.createdAt.getTime() - a.createdAt.getTime();
  });
  const items = selectedJobs.length ? await db.select({
    orderId: t.orderItems.orderId, name: t.orderItems.productName, quantity: t.orderItems.quantity,
  }).from(t.orderItems).where(inArray(t.orderItems.orderId, selectedJobs.map((order) => order.id))) : [];
  const lateCount = selectedJobs.filter(overdue).length;

  return (
    <>
      <PageTitle title="Print partners" sub="Manage workshop capabilities and review current production assignments.">
        <Collapsible label="Add print partner" icon="add" variant="btn-primary"><PartnerForm /></Collapsible>
      </PageTitle>
      <section className="space-y-3" aria-labelledby="directory-title">
        <h2 id="directory-title" className="text-[24px] font-semibold">Partner directory</h2>
        <div className="max-w-full lg:card lg:overflow-x-auto">
          <table role="table" aria-label="Print partner directory" className="admin-table lg:min-w-[660px]">
            <thead role="rowgroup" className="admin-table-head">
              <tr role="row">{["Workshop", "Capabilities", "Location", "Open jobs", "Status"].map((heading) => <th key={heading} role="columnheader" scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}<th role="columnheader" scope="col" aria-label="Workload" /></tr>
            </thead>
            <tbody role="rowgroup" className="admin-table-body">
              {partners.map((p) => {
                const jobs = open.filter((job) => job.partnerId === p.id);
                const late = jobs.filter(overdue).length;
                return <tr key={p.id} role="row" className="admin-record">
                  <th role="rowheader" scope="row" className="admin-record-cell col-span-2 text-left font-semibold">{p.name}
                    {p.contactName && <span className="block text-[13px] font-normal text-slate">{p.contactName}</span>}
                  </th>
                  <td role="cell" className="admin-record-cell"><span className="admin-record-label" aria-hidden="true">Capabilities</span>{p.capabilities.join(" · ") || "—"}</td>
                  <td role="cell" className="admin-record-cell"><span className="admin-record-label" aria-hidden="true">Location</span>{p.location || "—"}</td>
                  <td role="cell" className="admin-record-cell tabular"><span className="admin-record-label" aria-hidden="true">Open jobs</span>{jobs.length} active{late > 0 && <span className="text-danger"> · {late} late</span>}</td>
                  <td role="cell" className="admin-record-cell"><span className="admin-record-label" aria-hidden="true">Status</span><span className={p.active ? "badge-success" : "badge-neutral"}>{p.active ? "Active" : "Inactive"}</span></td>
                  <td role="cell" className="admin-record-action"><Link href={`/admin/partners?partner=${encodeURIComponent(p.id)}#workload`} aria-label={`View workload for ${p.name}`} className="btn-ghost w-full lg:min-h-0 lg:w-auto lg:whitespace-nowrap lg:border-0 lg:bg-transparent lg:p-0 lg:text-primary lg:hover:bg-transparent lg:hover:underline">View workload</Link></td>
                </tr>;
              })}
              {!partners.length && <tr role="row" className="admin-record"><td role="cell" colSpan={6} className="col-span-2 py-4 text-center text-slate lg:p-6">No partners yet. Add a workshop to start assigning jobs.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      {selected && <section id="workload" tabIndex={-1} className="card mt-6 scroll-mt-20 space-y-3 p-4 sm:p-5" aria-labelledby="workload-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="workload-title" className="text-[23px] font-semibold">{selected.name} · Open jobs</h2>
          {lateCount > 0 && <span className="badge-warn">{lateCount} overdue</span>}
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {selectedJobs.map((job) => (
            <li key={job.id} className="grid grid-cols-2 items-center gap-x-3 gap-y-1 py-3 text-sm lg:grid-cols-[0.7fr_1.8fr_1.1fr_1fr_auto]">
              <span className="font-semibold">{orderNo(job.number)}</span>
              <span className="text-slate">{items.filter((item) => job.id === item.orderId).map(({ name, quantity }) => `${quantity} × ${name}`).join(", ") || "Print job"}</span>
              <span className="tabular text-slate">{dateTime(job.partnerDueAt)}</span>
              <span>{overdue(job) ? <span className="badge-danger">Overdue</span> : <StatusBadge status={job.status} />}</span>
              <Link href={`/admin/orders/${job.id}`} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">Open job</Link>
            </li>
          ))}
          {!selectedJobs.length && <li className="py-4 text-sm text-slate">No open jobs for this workshop.</li>}
        </ul>
        {selected.phone && <p className="text-sm text-slate">Workshop contact: <a href={`tel:${selected.phone}`} className="text-primary">{selected.phone}</a></p>}
        {selected.notes && <p className="text-sm text-slate">{selected.notes}</p>}
        <Collapsible key={selected.id} label="Edit partner" icon="edit" variant="btn-ghost btn-sm"><PartnerForm p={selected} /></Collapsible>
      </section>}
    </>
  );
}

function PartnerForm({ p }: { p?: Partner }) {
  return (
    <ActionForm action={savePartner.bind(null, p?.id ?? null) as never} submit={p ? "Save partner" : "Add partner"}>
      <input name="name" aria-label="Workshop name" className="input" placeholder="Workshop name" defaultValue={p?.name} required />
      <div className="grid gap-2 sm:grid-cols-2">
        <input aria-label="Contact person" name="contactName" className="input" placeholder="Contact person" defaultValue={p?.contactName} />
        <input aria-label="Phone or WhatsApp" name="phone" className="input" placeholder="Phone / WhatsApp (+2507…)" defaultValue={p?.phone} />
        <input aria-label="Location" name="location" className="input" placeholder="Location" defaultValue={p?.location} />
        <input aria-label="Capabilities" name="capabilities" className="input" placeholder="Capabilities, comma separated (DTF, Mugs…)" defaultValue={p?.capabilities.join(", ")} />
      </div>
      <textarea aria-label="Notes" name="notes" className="input" placeholder="Notes: prices agreed, turnaround, quality observations…" defaultValue={p?.notes} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p ? p.active : true} className="accent-primary" /> Active (can receive jobs)</label>
    </ActionForm>
  );
}

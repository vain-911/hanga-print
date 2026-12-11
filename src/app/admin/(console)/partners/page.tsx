import { asc, isNotNull } from "drizzle-orm";
import { db, t } from "@/db";
import { PageTitle } from "@/components/admin/ui";
import { ActionForm, Collapsible } from "../orders/[id]/Forms";
import { savePartner } from "../actions";
import type { Partner } from "@/db/schema";
import { rwf } from "@/lib/format";

export const metadata = { title: "Partners" };

export default async function Partners() {
  const partners = await db.select().from(t.partners).orderBy(asc(t.partners.name));
  const routed = await db.select({ partnerId: t.orders.partnerId, status: t.orders.status, cost: t.orders.partnerCost }).from(t.orders).where(isNotNull(t.orders.partnerId));
  const qcFails = await db.select({ orderId: t.qcChecks.orderId, passed: t.qcChecks.passed }).from(t.qcChecks);
  const orderPartner = await db.select({ id: t.orders.id, partnerId: t.orders.partnerId }).from(t.orders);
  return (
    <>
      <PageTitle title="Partners" sub="Internal only — customers never see partner names.">
        <Collapsible label="Add partner" icon="add" variant="btn-primary"><PartnerForm /></Collapsible>
      </PageTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        {partners.map((p) => {
          const mine = routed.filter((r) => r.partnerId === p.id);
          const ids = orderPartner.filter((o) => o.partnerId === p.id).map((o) => o.id);
          const fails = qcFails.filter((q) => ids.includes(q.orderId) && !q.passed).length;
          const spend = mine.reduce((s, r) => s + (r.cost ?? 0), 0);
          return (
            <div key={p.id} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{p.name} {!p.active && <span className="badge-neutral ml-1">Inactive</span>}</p>
                  <p className="text-sm text-slate">{[p.contactName, p.phone, p.location].filter(Boolean).join(" · ") || "No contact yet"}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">{p.capabilities.map((c) => <span key={c} className="badge-info">{c}</span>)}</div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-xl bg-ivory p-2"><dt className="text-xs text-slate">Jobs</dt><dd className="font-bold">{mine.length}</dd></div>
                <div className="rounded-xl bg-ivory p-2"><dt className="text-xs text-slate">QC fails</dt><dd className="font-bold">{fails}</dd></div>
                <div className="rounded-xl bg-ivory p-2"><dt className="text-xs text-slate">Paid out</dt><dd className="tabular font-bold">{rwf(spend)}</dd></div>
              </dl>
              {p.notes && <p className="mt-3 text-sm text-slate">{p.notes}</p>}
              <div className="mt-3"><Collapsible label="Edit" icon="edit" variant="btn-ghost btn-sm"><PartnerForm p={p} /></Collapsible></div>
            </div>
          );
        })}
        {!partners.length && <p className="card p-6 text-slate">No partners yet. Add the workshops you’ve agreed to work with.</p>}
      </div>
    </>
  );
}

function PartnerForm({ p }: { p?: Partner }) {
  return (
    <ActionForm action={savePartner.bind(null, p?.id ?? null) as never} submit={p ? "Save partner" : "Add partner"}>
      <input name="name" className="input" placeholder="Workshop name" defaultValue={p?.name} required />
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="contactName" className="input" placeholder="Contact person" defaultValue={p?.contactName} />
        <input name="phone" className="input" placeholder="Phone / WhatsApp (+2507…)" defaultValue={p?.phone} />
        <input name="location" className="input" placeholder="Location" defaultValue={p?.location} />
        <input name="capabilities" className="input" placeholder="Capabilities, comma separated (DTF, Mugs…)" defaultValue={p?.capabilities.join(", ")} />
      </div>
      <textarea name="notes" className="input" placeholder="Notes: prices agreed, turnaround, quality observations…" defaultValue={p?.notes} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p ? p.active : true} className="accent-primary" /> Active (can receive jobs)</label>
    </ActionForm>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, t } from "@/db";
import { canDo, proofOpen } from "@/lib/orders/state";
import { isOverdue, queueOf } from "@/lib/orders/queues";
import { dateTime, orderNo, rwf } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { APP_URL } from "@/lib/config";
import { Icon } from "@/components/Icon";
import { FLAG_LABEL, PageTitle, ProofBadge, StatusBadge } from "@/components/admin/ui";
import { ActionForm, Collapsible, CopyButton } from "./Forms";
import * as A from "./actions";

export const metadata = { title: "Order" };

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = (await db.select().from(t.orders).where(eq(t.orders.id, id)))[0];
  if (!o) notFound();
  const items = await db.select().from(t.orderItems).where(eq(t.orderItems.orderId, id));
  const designs = items.length ? await db.select().from(t.designs).where(inArray(t.designs.id, items.map((i) => i.designId))) : [];
  const events = await db.select().from(t.orderEvents).where(eq(t.orderEvents.orderId, id)).orderBy(desc(t.orderEvents.createdAt));
  const proofs = await db.select().from(t.proofs).where(eq(t.proofs.orderId, id)).orderBy(desc(t.proofs.version));
  const qcs = await db.select().from(t.qcChecks).where(eq(t.qcChecks.orderId, id)).orderBy(desc(t.qcChecks.createdAt));
  const payments = await db.select().from(t.payments).where(eq(t.payments.orderId, id)).orderBy(asc(t.payments.createdAt));
  const partners = await db.select().from(t.partners).orderBy(asc(t.partners.name));
  const partner = partners.find((p) => p.id === o.partnerId);
  const bind = <T extends unknown[]>(fn: (id: string, ...a: T) => unknown) => fn.bind(null, o.id) as never;
  const can = (a: Parameters<typeof canDo>[1]) => canDo(o, a) === null;
  const overdue = isOverdue(o);
  const file = (key: string, name: string) => `/api/admin/file?key=${encodeURIComponent(key)}&name=${encodeURIComponent(name)}`;
  const n = orderNo(o.number);
  const readyToRoute = queueOf(o) === "route";
  const jobDescription = items.map((item) => `${item.quantity} × ${item.productName} · ${item.colorName}${item.size ? `, size ${item.size}` : ""}`).join(" / ");
  const dueInput = o.partnerDueAt
    ? new Date(o.partnerDueAt.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 16)
    : "";

  const jobSheet = [
    `HangaPrint job ${n}`,
    ...items.map((i) => {
      const d = designs.find((x) => x.id === i.designId);
      const sides = d?.sides.filter((s) => s.hasArtwork).map(s => s.sheet ? `${s.side} incl. sleeves (${s.sheet.widthCm.toFixed(1)} × ${s.sheet.heightCm.toFixed(1)} cm sheet)` : s.side).join(" + ") ?? "";
      return `• ${i.quantity} × ${i.productName} — ${i.colorName}${i.size ? `, size ${i.size}` : ""} — print: ${sides}`;
    }),
    o.partnerDueAt ? `Due: ${dateTime(o.partnerDueAt)}` : "",
    o.partnerCost !== null ? `Agreed cost: ${rwf(o.partnerCost)}` : "",
    "Print files attached. Please send a photo when done.",
  ].filter(Boolean).join("\n");

  const assignmentForm = (
    <ActionForm action={bind(A.assignAction)} submit="Save routing">
      <label className="label" htmlFor="job-partner">Workshop</label>
      <select id="job-partner" name="partnerId" className="input" required defaultValue={o.partnerId ?? ""}>
        <option value="" disabled>Choose partner…</option>
        {partners.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name} — {p.capabilities.join(", ")}</option>)}
      </select>
      <div><label className="label" htmlFor="job-cost">Agreed partner cost in RWF (optional)</label><input id="job-cost" name="cost" className="input" inputMode="numeric" defaultValue={o.partnerCost ?? ""} /></div>
      <div><label htmlFor="job-due" className="label">Due date and time (Kigali)</label><input id="job-due" name="due" type="datetime-local" className="input min-w-0 max-w-full" defaultValue={dueInput} /></div>
    </ActionForm>
  );
  const printFiles = (
    <section className="card divide-y divide-line">
      <h2 className="p-5 pb-3 text-[24px] font-semibold">Print files</h2>
      {items.map((i) => {
        const d = designs.find((x) => x.id === i.designId);
        return (
          <div key={i.id} className="flex flex-wrap gap-4 p-4 sm:p-5">
            <div className="flex min-w-0 flex-wrap gap-2">
              {d?.sides.filter((s) => s.hasArtwork).map((s) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={s.side} src={`/api/media/design/${d.id}?side=${s.side}`} alt={`${s.side} mockup`} className="h-28 w-28 rounded-xl border border-line bg-ivory object-cover" />
              ))}
            </div>
            <div className="min-w-0 basis-full break-words text-sm sm:min-w-48 sm:flex-1">
              <p className="font-semibold">{i.quantity} × {i.productName}</p>
              <p className="text-slate">{i.colorName}{i.size ? ` · size ${i.size}` : ""}</p>
              <p className="text-slate">{i.priceBreakdown.map((p) => `${p.label} ${rwf(p.amount)}`).join(" + ")} = {rwf(i.unitPrice)} each</p>
              {d?.checks.minDpi != null && <p className={d.checks.lowResolution ? "text-warning" : "text-slate"}>Lowest image resolution: {d.checks.minDpi} DPI</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {d?.sides.filter((s) => s.printFile).map((s) => (
                  <a key={s.side} href={file(s.printFile!, `${n}-${i.productName}-${s.side}.png`)} className="btn-ghost btn-sm"><Icon name="download" size={16} /> Print file ({s.side})</a>
                ))}
                {d?.uploads.map((u, k) => <a key={u} href={file(u, `${n}-original-${k + 1}.${u.split(".").pop()}`)} className="btn-ghost btn-sm"><Icon name="image" size={16} /> Original {k + 1}</a>)}
              </div>
            </div>
            <p className="tabular font-semibold">{rwf(i.lineTotal)}</p>
          </div>
        );
      })}
    </section>
  );
  const reviewItem = items[0];
  const reviewDesign = designs.find((design) => design.id === reviewItem?.designId);
  const jobReference = (
    <section className="card space-y-3 p-5">
      <h2 className="text-[23px] font-semibold">{readyToRoute ? "Order requirements" : `Job ${n}`}</h2>
      {reviewDesign && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={`/api/media/design/${reviewDesign.id}`} alt="Customer print mockup" className="h-[210px] w-full rounded-xl bg-stock object-contain" />
      )}
      {items.map((item) => <div key={item.id}>
        <p className="text-lg font-semibold">{item.quantity} × {item.productName}</p>
        <p className="text-sm text-slate">{item.colorName}{item.size && ` · ${item.size}`} · {item.priceBreakdown.map((line) => line.label).join(" · ")}</p>
      </div>)}
      {partner && <p className="text-sm font-medium">{partner.name}</p>}
      {readyToRoute && <p className="text-sm text-slate">After assignment, the order moves to Ready to print.</p>}
    </section>
  );

  return (
    <>
      <Link href="/admin/orders" className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
        <Icon name="arrow_back" size={17} /> Production queue
      </Link>
      <PageTitle title={o.status === "QC" ? "Quality check" : readyToRoute ? "Assign a print partner" : `Job ${n}`} sub={o.status === "QC" ? "Inspect the finished prints before the order leaves HangaPrint." : readyToRoute ? `Job ${n} · ${jobDescription}` : jobDescription || `Placed ${dateTime(o.createdAt)}`}>
        <div className="flex flex-wrap gap-2">{overdue && o.status === "IN_PRODUCTION" ? <span className="badge-danger">Overdue</span> : <StatusBadge status={o.status} />}<ProofBadge status={o.proofStatus} />{o.flags.map((f) => <span key={f} className="badge-warn">{FLAG_LABEL[f] ?? f}</span>)}</div>
      </PageTitle>
      {(overdue || can("send_to_qc")) && <section className={`mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[10px] px-5 py-4 ${overdue ? "bg-warning-container text-warning" : "bg-primary-container text-primary-on"}`}>
        <div>
          <h2 className="text-lg font-semibold">{overdue && o.status === "IN_PRODUCTION" ? "Confirm the workshop’s handoff time" : overdue || "Ready for the next handoff"}</h2>
          {can("send_to_qc") && <p className="text-sm">{overdue ? `The job was due ${dateTime(o.partnerDueAt)}. ` : ""}Send it to quality check when the prints arrive.</p>}
        </div>
        {can("send_to_qc") && <ActionForm action={bind(A.qcAction)} submit="Partner finished → Quality check" />}
      </section>}

      <div className="grid gap-5 [overflow-wrap:anywhere] xl:grid-cols-[minmax(0,1fr)_minmax(300px,35.5%)]">
        <div className="min-w-0 space-y-5">
          {readyToRoute && <section id="assign-workshop" className="card space-y-4 p-5">
            <h2 className="text-[24px] font-semibold">Choose a workshop</h2>
            {partners.some((workshop) => workshop.active) ? <div className="max-lg:[&_button]:w-full">{assignmentForm}</div> : <p className="text-sm text-slate">Add an active workshop from <Link href="/admin/partners" className="font-semibold text-primary">Print partners</Link> before assigning this job.</p>}
          </section>}
          {o.status !== "IN_PRODUCTION" && !readyToRoute && (
            <section className="card p-5">
              <h2 className="mb-1 text-[24px] font-semibold">{o.status === "QC" ? "Record inspection result" : "Next step"}</h2>
              <NextStep o={o} partnerName={partner?.name} />
              <div className="mt-4 flex flex-wrap gap-3">
                {o.status === "PAID" && o.flags.includes("LOW_RESOLUTION") && !proofOpen(o) && (
                  <ActionForm action={bind(A.reviewedAction)} submit="Artwork OK — no proof needed" variant="btn-ghost" />
                )}
                {can("start_production") && <ActionForm action={bind(A.startAction)} submit="Start production" />}

                {(o.status === "QC") && (
                  <ActionForm action={bind(A.qcResultAction)} submit="Save QC result" className="w-full">
                    <p className="rounded-xl bg-warning-container p-3 text-sm font-medium text-warning">A failed check sends the job back to production. Add the reason below.</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="flex items-center gap-2 rounded-xl bg-success-container p-3 text-sm"><input type="radio" name="result" value="pass" defaultChecked className="accent-primary" /> Pass — release</label>
                      <label className="flex items-center gap-2 rounded-xl bg-danger-container p-3 text-sm"><input type="radio" name="result" value="fail" className="accent-primary" /> Fail — reprint</label>
                    </div>
                    <textarea aria-label="Inspection notes" name="notes" className="input min-h-20" placeholder="Checks: placement, colours, print quality, quantity, sizes… (required if failed)" />
                    <div><label htmlFor="qc-photo" className="label">Photo <span className="font-normal text-slate">(recommended)</span></label><input id="qc-photo" type="file" name="photo" accept="image/*" className="max-w-full text-sm" /></div>
                  </ActionForm>
                )}
                {can("complete") && (
                  <ActionForm action={bind(A.completeAction)} submit={o.fulfillment === "PICKUP" ? "Mark collected" : "Mark delivered"} className="w-full max-w-md">
                    <input name="note" className="input" placeholder="Received by / notes (optional)" />
                  </ActionForm>
                )}
              </div>
            </section>

          )}
          {printFiles}

          {/* PROOFS */}
          <section className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Proof <span className="text-sm font-normal text-slate">— only when needed</span></h2>
            </div>
            {proofs.length === 0 && <p className="mt-1 text-sm text-slate">No proof sent. The customer approved the design as shown at checkout.</p>}
            <ul className="mt-3 space-y-3">
              {proofs.map((p) => (
                <li key={p.id} className="flex gap-3 text-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <a href={`/api/media/proof/${p.id}`} target="_blank"><img src={`/api/media/proof/${p.id}`} alt="" className="h-20 w-20 rounded-lg border border-line object-cover" /></a>
                  <div>
                    <p className="font-medium">v{p.version} · {p.status.replace("_", " ").toLowerCase()} · {dateTime(p.createdAt)}</p>
                    {p.note && <p className="text-slate">Note: {p.note}</p>}
                    {p.customerComment && <p className="text-warning">Customer: “{p.customerComment}”</p>}
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-3">
              {(can("request_proof") || o.proofStatus === "CHANGES_REQUESTED") && o.status === "PAID" && (
                <Collapsible label={o.proofStatus === "CHANGES_REQUESTED" ? "Send updated proof" : "Request customer proof"} icon="fact_check">
                  <ActionForm action={bind(A.proofAction)} submit="Send proof to customer">
                    <input type="file" name="image" accept="image/png,image/jpeg,image/webp" required className="max-w-full text-sm" />
                    <textarea name="note" className="input min-h-20" placeholder="What should the customer check? e.g. ‘Your photo is low resolution — this is how it will look.’" />
                    <p className="hint">Production is blocked until the customer approves, or you waive it. Overdue after 48 h.</p>
                  </ActionForm>
                </Collapsible>
              )}
              {can("waive_proof") && (
                <Collapsible label="Waive proof" icon="do_not_disturb_on">
                  <ActionForm action={bind(A.waiveAction)} submit="Waive and continue" variant="btn-danger">
                    <input name="reason" className="input" required placeholder="e.g. Customer approved by phone" />
                  </ActionForm>
                </Collapsible>
              )}
            </div>
          </section>

          {/* QC */}
          {qcs.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-3 font-semibold">Quality checks</h2>
              <ul className="space-y-3 text-sm">
                {qcs.map((q) => (
                  <li key={q.id} className="flex gap-3">
                    {q.photo && <a href={file(q.photo, "qc.jpg")} target="_blank"><Icon name="photo" className="text-primary" /></a>}
                    <div><p className={q.passed ? "font-medium text-success" : "font-medium text-danger"}>{q.passed ? "Passed" : "Failed"} · {dateTime(q.createdAt)} · {q.createdBy}</p>{q.notes && <p className="text-slate">{q.notes}</p>}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* TIMELINE */}
          <section className="card p-5">
            <h2 className="mb-3 text-[23px] font-semibold">Job activity</h2>
            <ActionForm action={bind(A.noteAction)} submit="Add note" variant="btn-ghost btn-sm" className="mb-4">
              <input name="note" className="input" placeholder="Internal note (not shown to customer)" required />
            </ActionForm>
            <ol className="space-y-3 border-l-2 border-line pl-5 text-sm">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white ${e.visibleToCustomer ? "bg-primary-button" : "bg-outline"}`} />
                  <p>{e.message}</p>
                  <p className="text-xs text-slate">{dateTime(e.createdAt)} · {e.actor}{e.visibleToCustomer ? " · visible to customer" : ""}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* SIDEBAR */}
        <div className="flex min-w-0 flex-col gap-5">
          {(readyToRoute || o.status === "QC") && jobReference}
          <section className="card order-2 space-y-1 p-5 text-sm">
            <h2 className="mb-2 font-semibold">Customer</h2>
            <p className="font-medium">{o.customerName}</p>
            <p><a href={`tel:${o.phone}`} className="text-primary">{displayPhone(o.phone)}</a> · <a href={`https://wa.me/${o.phone.replace("+", "")}`} target="_blank" className="text-primary">WhatsApp</a></p>
            <p className="text-slate">{o.fulfillment === "DELIVERY" ? `${o.addressLine}, ${o.district}` : "Pickup"}</p>
            {o.addressNotes && <p className="text-slate">“{o.addressNotes}”</p>}
            <p className="pt-2"><CopyButton text={`${APP_URL}/orders/${o.id}?t=${o.accessToken}`} label="Copy tracking link" /></p>
          </section>

          {!readyToRoute && o.status !== "QC" && <section className="card p-5 text-sm" id="partner-assignment">
            <h2 className="mb-2 text-[24px] font-semibold">{readyToRoute ? "Assign a print partner" : "Print partner"}</h2>
            {partner ? (
              <div className="mb-3 space-y-1">
                <p className="font-medium">{partner.name}</p>
                <p className="text-slate">{[...partner.capabilities, partner.location].filter(Boolean).join(" · ")}</p>
                <dl className="mt-3 space-y-2 border-t border-line pt-3">
                  <div className="flex justify-between gap-2"><dt>Agreed cost</dt><dd className="font-semibold">{o.partnerCost !== null ? rwf(o.partnerCost) : "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Due in Kigali</dt><dd className={overdue ? "font-semibold text-danger" : "font-semibold"}>{dateTime(o.partnerDueAt)}</dd></div>
                </dl>
                {o.partnerCost !== null && <p className="text-slate">Product margin: <b className="text-ink">{rwf(o.subtotal - o.partnerCost)}</b> ({Math.round(((o.subtotal - o.partnerCost) / o.subtotal) * 100)}%)</p>}
                <div className="flex flex-wrap gap-2 pt-2">
                  <CopyButton text={jobSheet} label="Copy job sheet" />
                  {partner.phone && <a className="btn-ghost btn-sm" target="_blank" href={`https://wa.me/${partner.phone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(jobSheet)}`}><Icon name="chat" size={16} /> WhatsApp partner</a>}
                </div>
              </div>
            ) : <p className="mb-3 text-slate">Not routed yet.</p>}
            {can("assign_partner") && !readyToRoute && (
              <Collapsible label={partner ? "Re-route" : "Route to partner"} icon="alt_route" variant={partner ? "btn-ghost btn-sm" : "btn-primary"}>
                {assignmentForm}
              </Collapsible>
            )}
          </section>}

          <section className="card order-3 p-5 text-sm">
            <h2 className="mb-2 font-semibold">Payment</h2>
            <dl className="space-y-1">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{rwf(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Delivery</dt><dd className="tabular">{rwf(o.deliveryFee)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd className="tabular">{rwf(o.total)}</dd></div>
              <div className="flex justify-between"><dt>Captured</dt><dd className="tabular">{rwf(o.amountPaid)}</dd></div>
              {o.amountRefunded > 0 && <div className="flex justify-between text-danger"><dt>Refunded</dt><dd className="tabular">−{rwf(o.amountRefunded)}</dd></div>}
            </dl>
            <ul className="mt-3 space-y-1 text-xs text-slate">
              {payments.map((p) => <li key={p.id}>{dateTime(p.createdAt)} · {p.provider} · {p.providerRef} · <b>{p.status}</b>{p.failureReason ? ` (${p.failureReason})` : ""}</li>)}
            </ul>
            <div className="mt-4 flex flex-wrap gap-3">
              {can("refund") && o.amountPaid > o.amountRefunded && (
                <Collapsible label="Record refund" icon="currency_exchange" variant="btn-ghost btn-sm">
                  <ActionForm action={bind(A.refundAction)} submit="Record refund" variant="btn-danger" confirm="Have you already sent this money back by Mobile Money?">
                    <input name="amount" className="input" inputMode="numeric" required placeholder={`Amount (max ${rwf(o.amountPaid - o.amountRefunded)})`} />
                    <input name="reason" className="input" required placeholder="Reason" />
                    <input name="reference" className="input" placeholder="MoMo transaction ID" />
                    <p className="hint">MVP: send the money manually in MoMo first, then record it here.</p>
                  </ActionForm>
                </Collapsible>
              )}
              {can("cancel") && (
                <Collapsible label="Cancel order" icon="cancel" variant="btn-ghost btn-sm">
                  <ActionForm action={bind(A.cancelAction)} submit="Cancel order" variant="btn-danger" confirm="Cancel this order? The customer will be notified.">
                    <input name="reason" className="input" required placeholder="Reason" />
                  </ActionForm>
                </Collapsible>
              )}
            </div>
          </section>

          {(o.status === "OUT_FOR_DELIVERY") && (
            <section className="card p-5 text-sm">
              <h2 className="mb-2 font-semibold">Courier</h2>
              <ActionForm action={bind(A.courierAction)} submit="Save" variant="btn-ghost btn-sm">
                <input name="ref" className="input" defaultValue={o.courierRef ?? ""} placeholder="Rider name / phone / reference" />
              </ActionForm>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function NextStep({ o, partnerName }: { o: typeof t.orders.$inferSelect; partnerName?: string }) {
  const msg = (() => {
    switch (o.status) {
      case "PENDING_PAYMENT": return "Waiting for the customer to pay. Nothing to do yet.";
      case "PAID":
        if (proofOpen(o)) return o.proofStatus === "CHANGES_REQUESTED" ? "Customer asked for changes — send an updated proof." : "Waiting for the customer to approve the proof.";
        if (o.flags.includes("LOW_RESOLUTION")) return "Artwork was flagged as low resolution. Check the print file: mark it OK, or send the customer a proof.";
        if (!o.partnerId) return "Route this order to a partner, record the agreed cost, then start production.";
        return `Send the job sheet and print files to ${partnerName}, then start production.`;
      case "IN_PRODUCTION": return `${partnerName ?? "The partner"} is printing. When they deliver the items to you, send to quality check.`;
      case "QC": return "Inspect every item against the mockup: placement, colours, sharpness, sizes, quantity.";
      case "OUT_FOR_DELIVERY": return "Out with the rider. Mark delivered when the customer receives it.";
      case "READY_FOR_PICKUP": return "Waiting for the customer to collect.";
      case "COMPLETED": return "Done.";
      case "CANCELLED": return o.amountPaid > o.amountRefunded ? "Cancelled — refund the customer and record it." : "Cancelled.";
    }
    return "";
  })();
  return <p className="text-sm text-slate">{msg}</p>;
}

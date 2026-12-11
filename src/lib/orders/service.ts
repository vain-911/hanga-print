import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { newId } from "../ids";
import { notify } from "../sms";
import { APP_URL } from "../config";
import { orderNo, rwf } from "../format";
import { canDo, nextAfterQcPass, type Action } from "./state";
import type { Order } from "@/db/schema";

export class RuleError extends Error {}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const link = (o: Order) => `${APP_URL}/orders/${o.id}?t=${o.accessToken}`;

/** Loads the order with a row lock, checks the rule, runs the mutation, logs the event — all in one transaction. */
async function transition(
  orderId: string,
  action: Action | null,
  actor: string,
  fn: (o: Order, tx: Tx) => Promise<{ event: string; message: string; visible?: boolean; sms?: string } | void>,
) {
  let smsOut: { to: string; text: string } | null = null;
  await db.transaction(async (tx) => {
    const o = (await tx.select().from(t.orders).where(eq(t.orders.id, orderId)).for("update"))[0];
    if (!o) throw new RuleError("Order not found");
    if (action) {
      const reason = canDo(o, action);
      if (reason) throw new RuleError(reason);
    }
    const r = await fn(o, tx);
    if (r) {
      await tx.insert(t.orderEvents).values({ id: newId("evt"), orderId, type: r.event, message: r.message, actor, visibleToCustomer: !!r.visible });
      if (r.sms) smsOut = { to: o.phone, text: r.sms };
    }
    await tx.update(t.orders).set({ updatedAt: new Date() }).where(eq(t.orders.id, orderId));
  });
  if (smsOut) await notify((smsOut as { to: string }).to, (smsOut as { text: string }).text);
}

/* ------------------------------ admin actions ------------------------------ */

export async function assignPartner(orderId: string, actor: string, partnerId: string, partnerCost: number | null, dueAt: Date | null) {
  await transition(orderId, "assign_partner", actor, async (o, tx) => {
    const p = (await tx.select().from(t.partners).where(eq(t.partners.id, partnerId)))[0];
    if (!p || !p.active) throw new RuleError("Choose an active partner.");
    if (partnerCost !== null && (partnerCost < 0 || !Number.isInteger(partnerCost))) throw new RuleError("Partner cost must be a whole RWF amount.");
    await tx.update(t.orders).set({ partnerId, partnerCost, partnerDueAt: dueAt }).where(eq(t.orders.id, o.id));
    return { event: "routed", message: `Routed to ${p.name}${partnerCost !== null ? ` · agreed cost ${rwf(partnerCost)}` : ""}${o.partnerId && o.partnerId !== partnerId ? " (re-routed)" : ""}` };
  });
}

export async function markReviewed(orderId: string, actor: string) {
  await transition(orderId, null, actor, async (o, tx) => {
    const keep = o.flags.filter((f) => !["LOW_RESOLUTION"].includes(f));
    await tx.update(t.orders).set({ flags: keep }).where(eq(t.orders.id, o.id));
    return { event: "reviewed", message: "Artwork reviewed — OK to print without a proof." };
  });
}

export async function requestProof(orderId: string, actor: string, imageKey: string, note: string) {
  await transition(orderId, "request_proof", actor, async (o, tx) => {
    const prev = await tx.select().from(t.proofs).where(eq(t.proofs.orderId, o.id)).orderBy(desc(t.proofs.version));
    await tx.update(t.proofs).set({ status: "SUPERSEDED" }).where(and(eq(t.proofs.orderId, o.id), eq(t.proofs.status, "PENDING")));
    const version = (prev[0]?.version ?? 0) + 1;
    await tx.insert(t.proofs).values({ id: newId("prf"), orderId: o.id, version, image: imageKey, note, status: "PENDING" });
    await tx.update(t.orders).set({ proofStatus: "REQUESTED", flags: o.flags.filter((f) => f !== "LOW_RESOLUTION") }).where(eq(t.orders.id, o.id));
    return {
      event: "proof_requested", visible: true,
      message: `Proof v${version} sent for your approval${note ? `: “${note}”` : ""}`,
      sms: `HangaPrint: please review the print proof for order ${orderNo(o.number)} before we print: ${link(o)}`,
    };
  });
}

export async function waiveProof(orderId: string, actor: string, reason: string) {
  if (reason.trim().length < 3) throw new RuleError("Give a reason for waiving the proof.");
  await transition(orderId, "waive_proof", actor, async (o, tx) => {
    await tx.update(t.proofs).set({ status: "WAIVED", decidedAt: new Date() }).where(and(eq(t.proofs.orderId, o.id), eq(t.proofs.status, "PENDING")));
    await tx.update(t.orders).set({ proofStatus: "WAIVED" }).where(eq(t.orders.id, o.id));
    return { event: "proof_waived", message: `Proof waived: ${reason.trim()}` };
  });
}

export async function startProduction(orderId: string, actor: string) {
  await transition(orderId, "start_production", actor, async (o, tx) => {
    await tx.update(t.orders).set({ status: "IN_PRODUCTION" }).where(eq(t.orders.id, o.id));
    return { event: "production", message: "Printing has started", visible: true };
  });
}

export async function sendToQc(orderId: string, actor: string) {
  await transition(orderId, "send_to_qc", actor, async (o, tx) => {
    await tx.update(t.orders).set({ status: "QC" }).where(eq(t.orders.id, o.id));
    return { event: "qc", message: "Printed — now in quality check", visible: true };
  });
}

export async function recordQc(orderId: string, actor: string, passed: boolean, notes: string, photoKey: string | null) {
  if (!passed && notes.trim().length < 3) throw new RuleError("Describe what failed so the partner can fix it.");
  await transition(orderId, passed ? "qc_pass" : "qc_fail", actor, async (o, tx) => {
    await tx.insert(t.qcChecks).values({ id: newId("qc"), orderId: o.id, passed, notes: notes.trim(), photo: photoKey, createdBy: actor });
    if (!passed) {
      await tx.update(t.orders).set({ status: "IN_PRODUCTION" }).where(eq(t.orders.id, o.id));
      return { event: "qc_failed", message: `QC failed — sent back for reprint: ${notes.trim()}` };
    }
    const next = nextAfterQcPass(o);
    await tx.update(t.orders).set({ status: next }).where(eq(t.orders.id, o.id));
    return next === "READY_FOR_PICKUP"
      ? { event: "ready", message: "Passed quality check — ready for pickup", visible: true, sms: `HangaPrint: order ${orderNo(o.number)} passed quality check and is ready for pickup. Details: ${link(o)}` }
      : { event: "dispatched", message: "Passed quality check — out for delivery", visible: true, sms: `HangaPrint: order ${orderNo(o.number)} is on its way to you. Details: ${link(o)}` };
  });
}

export async function setCourierRef(orderId: string, actor: string, ref: string) {
  await transition(orderId, null, actor, async (o, tx) => {
    await tx.update(t.orders).set({ courierRef: ref.trim() || null }).where(eq(t.orders.id, o.id));
    return { event: "courier", message: `Courier reference: ${ref.trim() || "cleared"}` };
  });
}

export async function completeOrder(orderId: string, actor: string, note: string) {
  await transition(orderId, "complete", actor, async (o, tx) => {
    await tx.update(t.orders).set({ status: "COMPLETED", completedAt: new Date() }).where(eq(t.orders.id, o.id));
    return {
      event: "completed", visible: true,
      message: o.fulfillment === "PICKUP" ? "Collected" : "Delivered",
      sms: `HangaPrint: thanks for your order ${orderNo(o.number)}! Any problem with it? Reply or WhatsApp us and we'll make it right.`,
      ...(note ? {} : {}),
    };
  });
  if (note.trim()) await addNote(orderId, actor, `Delivery note: ${note.trim()}`);
}

export async function cancelOrder(orderId: string, actor: string, reason: string) {
  if (reason.trim().length < 3) throw new RuleError("Give a cancellation reason.");
  await transition(orderId, "cancel", actor, async (o, tx) => {
    await tx.update(t.orders).set({ status: "CANCELLED" }).where(eq(t.orders.id, o.id));
    return {
      event: "cancelled", visible: true, message: `Order cancelled${o.amountPaid > 0 ? " — refund to follow" : ""}`,
      sms: `HangaPrint: order ${orderNo(o.number)} has been cancelled.${o.amountPaid > 0 ? " Your refund will be sent to your Mobile Money number." : ""}`,
    };
  });
  await addNote(orderId, actor, `Cancellation reason: ${reason.trim()}`);
}

export async function recordRefund(orderId: string, actor: string, amount: number, reason: string, reference: string) {
  if (!Number.isInteger(amount) || amount <= 0) throw new RuleError("Refund amount must be a positive whole RWF amount.");
  if (reason.trim().length < 3) throw new RuleError("Give a refund reason.");
  await transition(orderId, "refund", actor, async (o, tx) => {
    const remaining = o.amountPaid - o.amountRefunded;
    if (amount > remaining) throw new RuleError(`Refund cannot exceed captured funds (${rwf(remaining)} remaining).`);
    await tx.insert(t.refunds).values({ id: newId("rfd"), orderId: o.id, amount, reason: reason.trim(), reference: reference.trim(), createdBy: actor });
    const refunded = o.amountRefunded + amount;
    await tx.update(t.orders).set({ amountRefunded: refunded, paymentStatus: refunded >= o.amountPaid ? "REFUNDED" : "PARTIALLY_REFUNDED" }).where(eq(t.orders.id, o.id));
    return { event: "refund", visible: true, message: `Refund of ${rwf(amount)} sent${reference ? ` (ref ${reference.trim()})` : ""}`, sms: `HangaPrint: we've refunded ${rwf(amount)} for order ${orderNo(o.number)}.` };
  });
}

export async function addNote(orderId: string, actor: string, note: string) {
  if (!note.trim()) return;
  await db.insert(t.orderEvents).values({ id: newId("evt"), orderId, type: "note", message: note.trim(), actor, visibleToCustomer: false });
}

/* ------------------------------ customer actions ------------------------------ */

export async function customerProofDecision(orderId: string, proofId: string, approve: boolean, comment: string) {
  await transition(orderId, null, "customer", async (o, tx) => {
    if (o.proofStatus !== "REQUESTED") throw new RuleError("This proof is no longer waiting for a decision.");
    const p = (await tx.select().from(t.proofs).where(and(eq(t.proofs.id, proofId), eq(t.proofs.orderId, o.id))))[0];
    if (!p || p.status !== "PENDING") throw new RuleError("Only the latest proof can be approved.");
    if (!approve && comment.trim().length < 3) throw new RuleError("Tell us what you’d like changed.");
    await tx.update(t.proofs).set({ status: approve ? "APPROVED" : "CHANGES_REQUESTED", customerComment: comment.trim() || null, decidedAt: new Date() }).where(eq(t.proofs.id, p.id));
    await tx.update(t.orders).set({ proofStatus: approve ? "APPROVED" : "CHANGES_REQUESTED" }).where(eq(t.orders.id, o.id));
    return approve
      ? { event: "proof_approved", message: `Proof v${p.version} approved`, visible: true }
      : { event: "proof_changes", message: `Changes requested on proof v${p.version}: “${comment.trim()}”`, visible: true };
  });
}

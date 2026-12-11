import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { newId } from "../ids";
import { activeProvider } from "../payments";
import type { PaymentEvent } from "../payments/types";
import { notify } from "../sms";
import { APP_URL } from "../config";
import { orderNo, rwf } from "../format";

/** Starts a payment attempt for an unpaid order. */
export async function startPayment(orderId: string) {
  const order = (await db.select().from(t.orders).where(eq(t.orders.id, orderId)))[0];
  if (!order) throw new Error("Order not found");
  if (order.status !== "PENDING_PAYMENT") throw new Error("This order does not need payment.");
  const recent = (await db.select().from(t.payments).where(and(eq(t.payments.orderId, orderId), eq(t.payments.status, "PENDING"))).orderBy(desc(t.payments.createdAt)))[0];
  const provider = activeProvider();
  if (recent && Date.now() - recent.createdAt.getTime() < 90_000 && recent.provider === provider.name) {
    return { providerRef: recent.providerRef, nextUrl: provider.name === "sandbox" ? `/pay/sandbox/${recent.providerRef}` : undefined };
  }
  const res = await provider.initiate({ orderId, reference: orderNo(order.number), amount: order.total, phone: order.phone, description: `HangaPrint order ${orderNo(order.number)}` });
  await db.insert(t.payments).values({ id: newId("pay"), orderId, provider: provider.name, providerRef: res.providerRef, phone: order.phone, amount: order.total, currency: "RWF", status: "PENDING" });
  return res;
}

/**
 * Applies a verified provider event. Idempotent: duplicate events are ignored, late events never
 * double-capture, and amount/currency must match the attempt.
 */
export async function applyPaymentEvent(provider: string, ev: PaymentEvent) {
  let sms: { to: string; msg: string } | null = null;
  const result = await db.transaction(async (tx) => {
    const inserted = await tx.insert(t.paymentEvents).values({ id: newId("pev"), eventId: `${provider}:${ev.eventId}`, providerRef: ev.providerRef, payload: ev }).onConflictDoNothing().returning();
    if (!inserted.length) return "duplicate";
    const pay = (await tx.select().from(t.payments).where(and(eq(t.payments.providerRef, ev.providerRef), eq(t.payments.provider, provider))))[0];
    if (!pay) return "unknown_payment";
    const order = (await tx.select().from(t.orders).where(eq(t.orders.id, pay.orderId)).for("update"))[0];
    const log = (type: string, message: string, visible = false) => tx.insert(t.orderEvents).values({ id: newId("evt"), orderId: order.id, type, message, actor: "system", visibleToCustomer: visible });

    if (ev.status === "FAILED") {
      if (pay.status === "PENDING") {
        await tx.update(t.payments).set({ status: "FAILED", failureReason: ev.reason ?? "Declined", updatedAt: new Date() }).where(eq(t.payments.id, pay.id));
        await log("payment_failed", `Payment attempt failed: ${ev.reason ?? "declined"}`);
      }
      return "failed";
    }

    // SUCCEEDED
    if (pay.status === "SUCCEEDED") return "already_succeeded";
    if (ev.amount !== pay.amount || ev.currency !== "RWF") {
      await tx.update(t.payments).set({ status: "FAILED", failureReason: `Amount mismatch: got ${ev.amount} ${ev.currency}`, updatedAt: new Date() }).where(eq(t.payments.id, pay.id));
      await tx.update(t.orders).set({ flags: [...new Set([...order.flags, "PAYMENT_MISMATCH"])], updatedAt: new Date() }).where(eq(t.orders.id, order.id));
      await log("payment_mismatch", `Provider reported ${ev.amount} ${ev.currency}, expected ${pay.amount} RWF. Investigate before refunding.`);
      return "mismatch";
    }
    await tx.update(t.payments).set({ status: "SUCCEEDED", updatedAt: new Date() }).where(eq(t.payments.id, pay.id));
    const amountPaid = order.amountPaid + ev.amount;
    if (order.status === "PENDING_PAYMENT") {
      await tx.update(t.orders).set({ status: "PAID", paymentStatus: "PAID", amountPaid, paidAt: new Date(), updatedAt: new Date() }).where(eq(t.orders.id, order.id));
      await log("paid", `Payment received: ${rwf(ev.amount)} via Mobile Money`, true);
      sms = { to: order.phone, msg: `HangaPrint: payment received for order ${orderNo(order.number)} (${rwf(ev.amount)}). Track it here: ${APP_URL}/orders/${order.id}?t=${order.accessToken}` };
      return "paid";
    }
    // Captured money on an order that is already paid or cancelled: keep it and flag for refund.
    const flag = order.status === "CANCELLED" ? "PAID_AFTER_CANCEL" : "DUPLICATE_PAYMENT";
    await tx.update(t.orders).set({ amountPaid, flags: [...new Set([...order.flags, flag])], updatedAt: new Date() }).where(eq(t.orders.id, order.id));
    await log("payment_extra", `Extra payment of ${rwf(ev.amount)} received (${flag}). Refund required.`);
    return "flagged";
  });
  if (sms) await notify((sms as { to: string }).to, (sms as { msg: string }).msg);
  return result;
}

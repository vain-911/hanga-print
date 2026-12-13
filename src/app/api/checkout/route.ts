import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { getCart, getSetting, readCartId } from "@/lib/data";
import { getCheckoutSession } from "@/lib/session";
import { newId, newToken } from "@/lib/ids";
import { orderTotals } from "@/lib/pricing";
import { KIGALI_DISTRICTS, POLICY_VERSION } from "@/lib/config";
import { startPayment } from "@/lib/orders/payments";

const Body = z.object({
  name: z.string().trim().min(2).max(80),
  fulfillment: z.enum(["DELIVERY", "PICKUP"]),
  district: z.enum(KIGALI_DISTRICTS).optional(),
  addressLine: z.string().trim().max(200).optional(),
  addressNotes: z.string().trim().max(300).optional(),
  printAsShown: z.literal(true),
  acceptPolicy: z.literal(true),
  deferPayment: z.boolean().optional(),
  idempotencyKey: z.string().min(10).max(64),
});

export async function POST(req: Request) {
  const cartId = await readCartId();
  const session = await getCheckoutSession(cartId);
  if (!session) return NextResponse.json({ error: "Please verify your phone number first." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Please complete all required fields and approvals." }, { status: 400 });
  const b = parsed.data;
  if (b.fulfillment === "DELIVERY" && (!b.district || !b.addressLine || b.addressLine.length < 4)) {
    return NextResponse.json({ error: "Add your Kigali delivery address." }, { status: 400 });
  }

  const idempotencyKey = session.scope === "checkout"
    ? createHash("sha256").update(`guest:${session.cartId}:${b.idempotencyKey}`).digest("hex")
    : b.idempotencyKey;
  const deliveryFee = b.fulfillment === "DELIVERY" ? await getSetting<number>("deliveryFee", 2000) : 0;

  const result = await db.transaction(async (tx) => {
    // Serializing by request key makes a concurrent retry return the committed order.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${idempotencyKey}))`);
    const [existing] = await tx.select().from(t.orders).where(eq(t.orders.idempotencyKey, idempotencyKey)).limit(1);
    if (existing) {
      return existing.customerId === session.cid ? { order: existing, created: false } : { error: "Conflict", status: 409 };
    }
    if (!cartId) return { error: "Your cart is empty.", status: 400 };

    await tx.select({ id: t.carts.id }).from(t.carts).where(eq(t.carts.id, cartId)).for("update");
    await tx.select({ id: t.cartItems.id }).from(t.cartItems).where(eq(t.cartItems.cartId, cartId)).for("update");
    const lines = await getCart(cartId, tx);
    if (!lines.length) return { error: "Your cart is empty.", status: 400 };
    if (lines.some((line) => !line.available)) return { error: "Some items are no longer available. Please review your cart.", status: 400 };

    const designIds = lines.map((line) => line.designId);
    const [linked] = await tx.select({ id: t.orderItems.id }).from(t.orderItems)
      .where(inArray(t.orderItems.designId, designIds)).limit(1);
    const activeDesigns = await tx.select({ id: t.designs.id }).from(t.designs)
      .where(and(eq(t.designs.cartId, cartId), inArray(t.designs.id, designIds),
        or(isNull(t.designs.customerId), eq(t.designs.customerId, session.cid)))).for("update");
    if (linked || activeDesigns.length !== new Set(designIds).size) {
      return { error: "A design was already ordered or no longer belongs to this checkout. Review your cart before trying again.", status: 409 };
    }

    const totals = orderTotals(lines.map((line) => ({ unit: line.unit, quantity: line.quantity })), deliveryFee);
    const orderId = newId("ord");
    const accessToken = newToken();
    await tx.update(t.customers).set({ name: b.name }).where(and(
      eq(t.customers.id, session.cid), isNull(t.customers.accountCreatedAt),
    ));
    const [order] = await tx.insert(t.orders).values({
      id: orderId, customerId: session.cid, customerName: b.name, phone: session.phone, status: "PENDING_PAYMENT",
      fulfillment: b.fulfillment, district: b.fulfillment === "DELIVERY" ? b.district : null,
      addressLine: b.fulfillment === "DELIVERY" ? b.addressLine : null, addressNotes: b.addressNotes || null,
      subtotal: totals.subtotal, deliveryFee: totals.deliveryFee, total: totals.total,
      flags: [...new Set(lines.flatMap((line) => line.flags))],
      printAsShownAccepted: true, policyVersion: POLICY_VERSION, accessToken, idempotencyKey,
    }).returning();
    await tx.insert(t.orderItems).values(lines.map((line) => ({
      id: newId("oi"), orderId, productId: line.productId, productName: line.productName, designId: line.designId,
      color: line.color, colorName: line.colorName, size: line.size, quantity: line.quantity, unitPrice: line.unit,
      lineTotal: line.lineTotal, priceBreakdown: line.lines,
    })));
    await tx.update(t.designs).set({ customerId: session.cid, cartId: null }).where(inArray(t.designs.id, designIds));
    await tx.insert(t.orderEvents).values({ id: newId("evt"), orderId, type: "created", message: "Order placed. Customer approved the design as shown.", actor: "customer", visibleToCustomer: true });
    await tx.delete(t.cartItems).where(eq(t.cartItems.cartId, cartId));
    return { order, created: true };
  });

  if (!result.order) return NextResponse.json({ error: result.error }, { status: result.status });
  if (result.created && !b.deferPayment) {
    try {
      await startPayment(result.order.id);
    } catch (error) {
      console.error("payment init failed", error);
    }
  }
  return NextResponse.json({ orderId: result.order.id, next: `/pay/${result.order.id}?t=${result.order.accessToken}` });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { getCart, getSetting, readCartId } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";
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
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Please verify your phone number first." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Please complete all required fields and approvals." }, { status: 400 });
  const b = parsed.data;
  if (b.fulfillment === "DELIVERY" && (!b.district || !b.addressLine || b.addressLine.length < 4)) {
    return NextResponse.json({ error: "Add your Kigali delivery address." }, { status: 400 });
  }

  // Idempotency: the same key always returns the same order.
  const existing = (await db.select().from(t.orders).where(eq(t.orders.idempotencyKey, b.idempotencyKey)))[0];
  if (existing) {
    if (existing.customerId !== session.cid) return NextResponse.json({ error: "Conflict" }, { status: 409 });
    return NextResponse.json({ orderId: existing.id, next: `/pay/${existing.id}?t=${existing.accessToken}` });
  }

  const cartId = await readCartId();
  const lines = await getCart(cartId);
  if (!lines.length) return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  if (lines.some((l) => !l.available)) return NextResponse.json({ error: "Some items are no longer available. Please review your cart." }, { status: 400 });

  const deliveryFee = b.fulfillment === "DELIVERY" ? await getSetting<number>("deliveryFee", 2000) : 0;
  const totals = orderTotals(lines.map((l) => ({ unit: l.unit, quantity: l.quantity })), deliveryFee);
  const flags = [...new Set(lines.flatMap((l) => l.flags))];
  const orderId = newId("ord");
  const accessToken = newToken();

  await db.transaction(async (tx) => {
    await tx.update(t.customers).set({ name: b.name }).where(and(
      eq(t.customers.id, session.cid), isNull(t.customers.accountCreatedAt),
    ));
    await tx.insert(t.orders).values({
      id: orderId, customerId: session.cid, customerName: b.name, phone: session.phone, status: "PENDING_PAYMENT",
      fulfillment: b.fulfillment, district: b.fulfillment === "DELIVERY" ? b.district : null,
      addressLine: b.fulfillment === "DELIVERY" ? b.addressLine : null, addressNotes: b.addressNotes || null,
      subtotal: totals.subtotal, deliveryFee: totals.deliveryFee, total: totals.total, flags,
      printAsShownAccepted: true, policyVersion: POLICY_VERSION, accessToken, idempotencyKey: b.idempotencyKey,
    });
    for (const l of lines) {
      await tx.insert(t.orderItems).values({
        id: newId("oi"), orderId, productId: l.productId, productName: l.productName, designId: l.designId,
        color: l.color, colorName: l.colorName, size: l.size, quantity: l.quantity, unitPrice: l.unit,
        lineTotal: l.lineTotal, priceBreakdown: l.lines,
      });
      await tx.update(t.designs).set({ customerId: session.cid }).where(eq(t.designs.id, l.designId));
    }
    await tx.insert(t.orderEvents).values({ id: newId("evt"), orderId, type: "created", message: "Order placed. Customer approved the design as shown.", actor: "customer", visibleToCustomer: true });
    if (cartId) await tx.delete(t.cartItems).where(and(eq(t.cartItems.cartId, cartId)));
  });

  if (!b.deferPayment) {
    try {
      await startPayment(orderId);
    } catch (e) {
      console.error("payment init failed", e);
    }
  }
  return NextResponse.json({ orderId, next: `/pay/${orderId}?t=${accessToken}` });
}

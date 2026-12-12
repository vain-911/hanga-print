import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { designBelongsToViewer, readCartId, safeEqual } from "@/lib/data";
import { getAdminSession, getCustomerSession } from "@/lib/session";
import { contentType, getFile } from "@/lib/storage";

/** Mockup preview of a design. Visible to: the cart owner, the customer who ordered it (session or order link), or admins. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const side = url.searchParams.get("side");
  const token = url.searchParams.get("t");
  let design = (await getAdminSession()) ? (await db.select().from(t.designs).where(eq(t.designs.id, id)))[0] : null;
  if (!design) design = await designBelongsToViewer(id, await readCartId(), (await getCustomerSession())?.cid ?? null);
  if (!design && token) {
    const rows = await db.select({ token: t.orders.accessToken, d: t.designs }).from(t.orderItems)
      .innerJoin(t.orders, eq(t.orders.id, t.orderItems.orderId))
      .innerJoin(t.designs, eq(t.designs.id, t.orderItems.designId))
      .where(and(eq(t.orderItems.designId, id)));
    design = rows.find((r) => safeEqual(r.token, token))?.d ?? null;
  }
  if (!design) return new NextResponse("Not found", { status: 404 });
  const upload = url.searchParams.get("upload");
  if (upload !== null) {
    const cartId = await readCartId();
    const owned = cartId && /^\d+$/.test(upload) && (await db.select({ id: t.cartItems.id }).from(t.cartItems)
      .where(and(eq(t.cartItems.cartId, cartId), eq(t.cartItems.designId, design.id))).limit(1)).length > 0;
    const original = owned ? design.uploads[Number(upload)] : undefined;
    if (!original) return new NextResponse("Not found", { status: 404 });
    const bytes = await getFile(original);
    return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": contentType(original), "Cache-Control": "private, no-store" } });
  }
  const key = (side && design.sides.find((s) => s.side === side)?.preview) || design.preview;
  const buf = await getFile(key);
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": contentType(key), "Cache-Control": "private, max-age=3600" } });
}

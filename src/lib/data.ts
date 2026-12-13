import "server-only";
import { cookies } from "next/headers";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, t } from "@/db";
import { newId } from "./ids";
import { unitPrice } from "./pricing";

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await db.select().from(t.settings).where(eq(t.settings.key, key));
  return (r[0]?.value as T) ?? fallback;
}
export async function setSetting(key: string, value: unknown) {
  await db.insert(t.settings).values({ key, value }).onConflictDoUpdate({ target: t.settings.key, set: { value } });
}

export async function listProducts(includeInactive = false) {
  const rows = await db.select().from(t.products).orderBy(asc(t.products.sort));
  return includeInactive ? rows : rows.filter((p) => p.active);
}
export async function getProductBySlug(slug: string) {
  const r = await db.select().from(t.products).where(eq(t.products.slug, slug));
  return r[0] ?? null;
}

const CART_COOKIE = "hh_cart";
export async function readCartId() {
  return (await cookies()).get(CART_COOKIE)?.value ?? null;
}
export async function clearCartCookie() {
  (await cookies()).delete(CART_COOKIE);
}
/** Only callable from route handlers / server actions (sets a cookie). */
export async function ensureCartId() {
  const jar = await cookies();
  let id = jar.get(CART_COOKIE)?.value;
  if (id) {
    const exists = await db.select().from(t.carts).where(eq(t.carts.id, id));
    if (exists.length) return id;
  }
  id = newId("cart");
  await db.insert(t.carts).values({ id });
  jar.set(CART_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30, secure: process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://") });
  return id;
}

export type CartLine = {
  id: string; productId: string; productName: string; slug: string; designId: string;
  color: string; colorName: string; size: string | null; quantity: number;
  unit: number; lines: { label: string; amount: number }[]; lineTotal: number;
  flags: string[]; available: boolean; previewSides: { side: string; label: string }[];
};

/** Cart with authoritative server-side prices. */
export async function getCart(cartId: string | null, reader: Pick<typeof db, "select"> = db): Promise<CartLine[]> {
  if (!cartId) return [];
  const items = await reader.select().from(t.cartItems).where(eq(t.cartItems.cartId, cartId)).orderBy(asc(t.cartItems.createdAt));
  if (!items.length) return [];
  const prods = await reader.select().from(t.products).where(inArray(t.products.id, [...new Set(items.map((i) => i.productId))]));
  const designs = await reader.select().from(t.designs).where(inArray(t.designs.id, items.map((i) => i.designId)));
  return items.map((i) => {
    const p = prods.find((x) => x.id === i.productId)!;
    const d = designs.find((x) => x.id === i.designId)!;
    const decorated = d.sides.filter((s) => s.hasArtwork).map((s) => s.side);
    const price = unitPrice(p, decorated);
    const flags: string[] = [];
    if (d.checks.lowResolution) flags.push("LOW_RESOLUTION");
    const available = p.active && p.colors.some((c) => c.key === i.color) && (p.sizes.length === 0 || (i.size !== null && p.sizes.includes(i.size)));
    return {
      id: i.id, productId: p.id, productName: p.name, slug: p.slug, designId: d.id,
      color: i.color, colorName: p.colors.find((c) => c.key === i.color)?.name ?? i.color,
      size: i.size, quantity: i.quantity, unit: price.unit, lines: price.lines,
      lineTotal: price.unit * i.quantity, flags, available,
      previewSides: decorated.map(side => ({ side, label: p.printAreas.find(area => area.side === side)?.label ?? side })),
    };
  });
}

export async function cartCount() {
  const id = await readCartId();
  if (!id) return 0;
  const items = await db.select({ q: t.cartItems.quantity }).from(t.cartItems).where(eq(t.cartItems.cartId, id));
  return items.reduce((s, i) => s + i.q, 0);
}

export async function designBelongsToViewer(designId: string, cartId: string | null, customerId: string | null) {
  if (cartId) {
    const [cart] = await db.select({ design: t.designs }).from(t.cartItems)
      .innerJoin(t.designs, eq(t.designs.id, t.cartItems.designId))
      .where(and(eq(t.cartItems.cartId, cartId), eq(t.designs.cartId, cartId), eq(t.designs.id, designId))).limit(1);
    if (cart) return cart.design;
  }
  if (customerId) {
    const [ordered] = await db.select({ design: t.designs }).from(t.orderItems)
      .innerJoin(t.orders, eq(t.orders.id, t.orderItems.orderId))
      .innerJoin(t.designs, eq(t.designs.id, t.orderItems.designId))
      .where(and(eq(t.orders.customerId, customerId), eq(t.designs.id, designId))).limit(1);
    if (ordered) return ordered.design;
  }
  return null;
}

export async function getOrderForViewer(orderId: string, token: string | null, customerId: string | null) {
  const o = (await db.select().from(t.orders).where(eq(t.orders.id, orderId)))[0];
  if (!o) return null;
  if (token && safeEqual(token, o.accessToken)) return o;
  if (customerId && o.customerId === customerId) return o;
  return null;
}

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function addEvent(orderId: string, type: string, message: string, actor: string, visibleToCustomer = false, tx: typeof db = db) {
  await tx.insert(t.orderEvents).values({ id: newId("evt"), orderId, type, message, actor, visibleToCustomer });
}

export { and, eq };

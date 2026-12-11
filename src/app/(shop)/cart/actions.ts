"use server";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { readCartId } from "@/lib/data";
import { MAX_QTY_PER_LINE } from "@/lib/config";

export async function updateQty(itemId: string, qty: number) {
  const cartId = await readCartId();
  if (!cartId) return;
  const q = Math.max(1, Math.min(MAX_QTY_PER_LINE, Math.floor(qty)));
  await db.update(t.cartItems).set({ quantity: q }).where(and(eq(t.cartItems.id, itemId), eq(t.cartItems.cartId, cartId)));
  revalidatePath("/cart");
}
export async function removeItem(itemId: string) {
  const cartId = await readCartId();
  if (!cartId) return;
  await db.delete(t.cartItems).where(and(eq(t.cartItems.id, itemId), eq(t.cartItems.cartId, cartId)));
  revalidatePath("/cart");
}

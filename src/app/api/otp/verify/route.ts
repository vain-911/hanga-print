import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { normalizeRwPhone } from "@/lib/phone";
import { verifyOtp } from "@/lib/otp";
import { setCustomerSession } from "@/lib/session";
import { newId } from "@/lib/ids";
import { readCartId } from "@/lib/data";

export async function POST(req: Request) {
  const { phone, code, name } = await req.json().catch(() => ({}));
  const p = normalizeRwPhone(String(phone || ""));
  if (!p || !/^\d{6}$/.test(String(code || "").trim())) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  const r = await verifyOtp(p, String(code));
  if (r !== "ok") {
    const msg = { expired: "That code has expired. Request a new one.", locked: "Too many wrong attempts. Request a new code.", wrong: "That code is not correct." }[r];
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  let c = (await db.select().from(t.customers).where(eq(t.customers.phone, p)))[0];
  if (!c) {
    c = (await db.insert(t.customers).values({ id: newId("cus"), phone: p, name: String(name || "").slice(0, 80) }).returning())[0];
  }
  // Attach any designs in this browser's cart to the customer.
  const cartId = await readCartId();
  if (cartId) await db.update(t.designs).set({ customerId: c.id }).where(eq(t.designs.cartId, cartId));
  await setCustomerSession({ cid: c.id, phone: p });
  return NextResponse.json({ ok: true, name: c.name });
}

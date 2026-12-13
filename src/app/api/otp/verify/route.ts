import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { normalizeRwPhone } from "@/lib/phone";
import { verifyOtp } from "@/lib/otp";
import { setEnrollmentSession, setGuestCheckoutSession } from "@/lib/session";
import { newId } from "@/lib/ids";
import { readCartId } from "@/lib/data";

export async function POST(req: Request) {
  const { phone, code, purpose } = await req.json().catch(() => ({}));
  const number = normalizeRwPhone(String(phone || ""));
  if (!number || !/^\d{6}$/.test(String(code || "").trim())) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  if (purpose !== "checkout" && purpose !== "enroll") return NextResponse.json({ error: "Choose checkout or account setup first." }, { status: 400 });
  const cartId = purpose === "checkout" ? await readCartId() : null;
  if (purpose === "checkout" && !cartId) return NextResponse.json({ error: "Your cart session ended. Return to your cart to continue." }, { status: 400 });

  const result = await verifyOtp(number, purpose, cartId, String(code).trim());
  if (result !== "ok") {
    const error = { expired: "That code has expired. Request a new one.", locked: "Too many wrong attempts. Request a new code.", wrong: "That code is not correct." }[result];
    return NextResponse.json({ error }, { status: 400 });
  }

  await db.insert(t.customers).values({ id: newId("cus"), phone: number })
    .onConflictDoNothing({ target: t.customers.phone });
  const [customer] = await db.select({ id: t.customers.id, passwordHash: t.customers.passwordHash })
    .from(t.customers).where(eq(t.customers.phone, number)).limit(1);

  const session = { cid: customer.id, phone: number };
  if (cartId) {
    await setGuestCheckoutSession(session, cartId);
  } else {
    if (customer.passwordHash) {
      return NextResponse.json({ error: "This number already has a password. Sign in or use your recovery code." }, { status: 409 });
    }
    await setEnrollmentSession(session);
  }
  return NextResponse.json({ ok: true });
}

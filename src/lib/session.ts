import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, t } from "@/db";

export const sessionSecret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) {
    if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set (16+ chars)");
    return new TextEncoder().encode("dev-only-secret-change-me-please");
  }
  return new TextEncoder().encode(s);
};
const secure = process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://");

export async function sign(payload: Record<string, unknown>, ttl: string) {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(ttl).sign(sessionSecret());
}
export async function verify<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), { algorithms: ["HS256"] });
    return payload as T;
  } catch {
    return null;
  }
}

type CustomerSession = { cid: string; phone: string };
type AdminSession = { aid: string; email: string; name: string };
type AccountSession = CustomerSession & { scope: "account"; version: number };
type GuestSession = CustomerSession & { scope: "checkout"; cartId: string };
type EnrollmentSession = CustomerSession & { scope: "enroll" };
const customerCookieOptions = { httpOnly: true, sameSite: "lax", secure, path: "/" } as const;

export async function setCustomerSession(s: CustomerSession, version: number) {
  const jar = await cookies();
  jar.delete("hh_guest");
  jar.delete("hh_enroll");
  jar.set("hh_c", await sign({ ...s, scope: "account", version }, "30d"), { ...customerCookieOptions, maxAge: 30 * 86400 });
}

export const getCustomerSession = cache(async () => {
  const session = await verify<AccountSession>((await cookies()).get("hh_c")?.value);
  if (session?.scope !== "account") return null;
  const [customer] = await db.select({ id: t.customers.id }).from(t.customers).where(and(
    eq(t.customers.id, session.cid), eq(t.customers.phone, session.phone),
    eq(t.customers.sessionVersion, session.version), isNotNull(t.customers.passwordHash),
  )).limit(1);
  return customer ? session : null;
});

export async function setGuestCheckoutSession(s: CustomerSession, cartId: string) {
  (await cookies()).set("hh_guest", await sign({ ...s, scope: "checkout", cartId }, "20m"), { ...customerCookieOptions, maxAge: 1200 });
}

export async function getCheckoutSession(cartId: string | null) {
  const account = await getCustomerSession();
  if (account) return account;
  const guest = await verify<GuestSession>((await cookies()).get("hh_guest")?.value);
  return cartId && guest?.scope === "checkout" && guest.cartId === cartId ? guest : null;
}

export async function setEnrollmentSession(s: CustomerSession) {
  (await cookies()).set("hh_enroll", await sign({ ...s, scope: "enroll" }, "10m"), { ...customerCookieOptions, maxAge: 600 });
}

export async function getEnrollmentSession() {
  const session = await verify<EnrollmentSession>((await cookies()).get("hh_enroll")?.value);
  return session?.scope === "enroll" ? session : null;
}

export async function clearCustomerSession() {
  const jar = await cookies();
  jar.delete("hh_c");
  jar.delete("hh_guest");
  jar.delete("hh_enroll");
}
export async function setAdminSession(s: AdminSession) {
  (await cookies()).set("hh_a", await sign(s, "12h"), { httpOnly: true, sameSite: "strict", secure, path: "/", maxAge: 60 * 60 * 12 });
}
/** Local-mode admin session (only used when Supabase Auth is not configured). */
export async function getLocalAdminSession() {
  const session = await verify<AdminSession>((await cookies()).get("hh_a")?.value);
  return session?.aid && session.email && session.name ? session : null;
}
export async function clearLocalAdminSession() {
  (await cookies()).delete("hh_a");
}

/**
 * The signed-in operator, or null.
 * Production: Supabase Auth (JWT verified with getClaims) + the email must be listed in admin_users.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const { supabaseAuthEnabled } = await import("./supabase/env");
  if (!supabaseAuthEnabled()) return getLocalAdminSession();
  const { createClient } = await import("./supabase/server");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email.toLowerCase() : null;
  if (!email) return null;
  const { db, t } = await import("@/db");
  const { eq } = await import("drizzle-orm");
  const row = (await db.select().from(t.adminUsers).where(eq(t.adminUsers.email, email)))[0];
  return row ? { aid: row.id, email: row.email, name: row.name } : null;
});

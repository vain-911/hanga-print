import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) {
    if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set (16+ chars)");
    return new TextEncoder().encode("dev-only-secret-change-me-please");
  }
  return new TextEncoder().encode(s);
};
const secure = process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://");

export async function sign(payload: Record<string, unknown>, ttl: string) {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(ttl).sign(secret());
}
export async function verify<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as T;
  } catch {
    return null;
  }
}

type CustomerSession = { cid: string; phone: string };
type AdminSession = { aid: string; email: string; name: string };

export async function setCustomerSession(s: CustomerSession) {
  (await cookies()).set("hh_c", await sign(s, "30d"), { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 60 * 24 * 30 });
}
export async function getCustomerSession() {
  return verify<CustomerSession>((await cookies()).get("hh_c")?.value);
}
export async function clearCustomerSession() {
  (await cookies()).delete("hh_c");
}
export async function setAdminSession(s: AdminSession) {
  (await cookies()).set("hh_a", await sign(s, "12h"), { httpOnly: true, sameSite: "strict", secure, path: "/", maxAge: 60 * 60 * 12 });
}
/** Local-mode admin session (only used when Supabase Auth is not configured). */
export async function getLocalAdminSession() {
  return verify<AdminSession>((await cookies()).get("hh_a")?.value);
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

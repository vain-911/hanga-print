"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { setAdminSession, clearLocalAdminSession } from "@/lib/session";
import { supabaseAuthEnabled } from "@/lib/supabase/env";

const attempts = new Map<string, { n: number; until: number }>();

export async function login(_prev: unknown, form: FormData) {
  const email = String(form.get("email") || "").trim().toLowerCase();
  const password = String(form.get("password") || "");
  const a = attempts.get(email);
  if (a && a.until > Date.now() && a.n >= 5) return { error: "Too many attempts. Try again in 15 minutes." };
  const fail = () => {
    attempts.set(email, { n: (a && a.until > Date.now() ? a.n : 0) + 1, until: Date.now() + 15 * 60_000 });
    return { error: "Email or password is incorrect." };
  };
  const user = (await db.select().from(t.adminUsers).where(eq(t.adminUsers.email, email)))[0];

  if (supabaseAuthEnabled()) {
    const { createClient } = await import("@/lib/supabase/server");
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return fail();
    if (!user) {
      await supabase.auth.signOut();
      return { error: "This account is not an operator. Ask an admin to add your email." };
    }
  } else {
    const ok = user?.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !ok) return fail();
    await setAdminSession({ aid: user.id, email: user.email, name: user.name });
  }
  attempts.delete(email);
  redirect("/admin");
}

export async function logout() {
  if (supabaseAuthEnabled()) {
    const { createClient } = await import("@/lib/supabase/server");
    await (await createClient()).auth.signOut();
  } else {
    await clearLocalAdminSession();
  }
  redirect("/admin/login");
}

"use server";

import { and, eq, isNotNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, t } from "@/db";
import { normalizeRwPhone } from "@/lib/phone";
import { getCustomerSession, setCustomerSession } from "@/lib/session";
import { allowCredentialAttempt, digestRecoveryCode, hashPassword, matchesPassword, passwordProblem, recoveryCode } from "@/lib/customer-credentials";

export type ProfileResult = { error: string } | { saved: true } | null;
type CredentialResult = { error: string } | { recoveryCode: string } | null;
const profileName = z.string().trim().min(2).max(80);

export async function passwordSignIn(_previous: CredentialResult, form: FormData): Promise<CredentialResult> {
  const phone = normalizeRwPhone(String(form.get("phone") || ""));
  const password = String(form.get("password") || "");
  const invalid = { error: "The phone number or password is incorrect." };
  if (!phone || !password || password.length > 256) return invalid;
  if (!(await allowCredentialAttempt("login", phone))) return { error: "Too many attempts. Try again in 15 minutes." };
  const [customer] = await db.select({
    cid: t.customers.id, passwordHash: t.customers.passwordHash, version: t.customers.sessionVersion,
  }).from(t.customers).where(eq(t.customers.phone, phone)).limit(1);
  const matched = await matchesPassword(password, customer?.passwordHash);
  if (!customer || !matched) return invalid;

  await setCustomerSession({ cid: customer.cid, phone }, customer.version);
  redirect(form.get("next") === "/checkout" ? "/checkout" : "/account");
}

export async function recoverPassword(_previous: CredentialResult, form: FormData): Promise<CredentialResult> {
  const phone = normalizeRwPhone(String(form.get("phone") || ""));
  const digest = digestRecoveryCode(String(form.get("recoveryCode") || ""));
  const password = String(form.get("password") || "");
  const invalid = { error: "The phone number or recovery code is incorrect." };
  if (!phone || !digest) return invalid;
  const error = passwordProblem(password, phone);
  if (error) return { error };
  if (!(await allowCredentialAttempt("recover", phone))) return { error: "Too many attempts. Try again in 15 minutes." };

  const customer = t.customers;
  const predicate = and(eq(customer.phone, phone), eq(customer.recoveryDigest, digest), isNotNull(customer.passwordHash));
  const [exists] = await db.select({ id: customer.id }).from(customer).where(predicate).limit(1);
  if (!exists) return invalid;
  const replacement = recoveryCode();
  const [updated] = await db.update(customer).set({
    passwordHash: await hashPassword(password), recoveryDigest: replacement.digest,
    sessionVersion: sql`${customer.sessionVersion} + 1`,
  }).where(predicate).returning({ id: customer.id });
  return updated ? { recoveryCode: replacement.code } : invalid;
}

export async function replaceRecoveryCode(_previous: CredentialResult, form: FormData): Promise<CredentialResult> {
  const session = await getCustomerSession();
  if (!session) return { error: "Sign in again to replace your recovery code." };
  const password = String(form.get("password") || "");
  if (!password || password.length > 256) return { error: "Enter your current password." };
  if (!(await allowCredentialAttempt("login", session.phone))) return { error: "Too many attempts. Try again in 15 minutes." };

  const customer = t.customers;
  const owner = and(eq(customer.id, session.cid), eq(customer.sessionVersion, session.version));
  const [stored] = await db.select({ passwordHash: customer.passwordHash }).from(customer).where(owner).limit(1);
  if (!(await matchesPassword(password, stored?.passwordHash))) return { error: "The password is incorrect." };
  const replacement = recoveryCode();
  const [updated] = await db.update(customer).set({ recoveryDigest: replacement.digest })
    .where(owner).returning({ id: customer.id });
  return updated ? { recoveryCode: replacement.code } : { error: "Sign in again to replace your recovery code." };
}

export async function saveProfile(_previous: ProfileResult, form: FormData): Promise<ProfileResult> {
  const session = await getCustomerSession();
  if (!session) return { error: "Your session ended. Sign in again to update your account." };
  const name = profileName.safeParse(form.get("name"));
  if (!name.success) return { error: "Enter a name between 2 and 80 characters." };

  const customer = t.customers;
  const [updated] = await db.update(customer).set({ name: name.data }).where(and(
    eq(customer.id, session.cid), eq(customer.phone, session.phone),
    eq(customer.sessionVersion, session.version), isNotNull(customer.passwordHash),
  )).returning({ id: customer.id });
  if (!updated) return { error: "Open your account before editing your profile." };

  revalidatePath("/account");
  return { saved: true };
}

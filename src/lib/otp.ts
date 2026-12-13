import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { newId } from "./ids";
import { sendSms } from "./sms";
import { BRAND } from "./config";
import { sessionSecret } from "./session";

export type OtpPurpose = "checkout" | "enroll";
const lifetime = 10 * 60_000;
const digest = (phone: string, purpose: OtpPurpose, cartId: string | null, code: string) =>
  createHmac("sha256", sessionSecret()).update(`otp:${phone}:${purpose}:${cartId ?? ""}:${code}`).digest("hex");

export async function sendOtp(phone: string, purpose: OtpPurpose, cartId: string | null) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const reserved = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${phone}))`);
    const now = new Date();
    const { phone: column, createdAt, consumedAt } = t.otpCodes;
    const recent = await tx.select({ id: t.otpCodes.id }).from(t.otpCodes)
      .where(and(eq(column, phone), gt(createdAt, new Date(now.getTime() - lifetime)))).limit(3);
    if (recent.length >= 3) return false;
    await tx.update(t.otpCodes).set({ consumedAt: now })
      .where(and(eq(column, phone), eq(t.otpCodes.purpose, purpose), isNull(consumedAt)));
    await tx.insert(t.otpCodes).values({
      id: newId("otp"), phone, purpose, codeHash: digest(phone, purpose, cartId, code),
      createdAt: now, expiresAt: new Date(now.getTime() + lifetime),
    });
    return true;
  });
  if (!reserved) return null;
  await sendSms(phone, `${BRAND.name}: your ${purpose === "checkout" ? "guest checkout" : "account setup"} code is ${code}. It expires in 10 minutes. Never share it.`);
  return code;
}

export async function verifyOtp(phone: string, purpose: OtpPurpose, cartId: string | null, code: string) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${phone}))`);
    const now = new Date();
    const row = (await tx.select().from(t.otpCodes)
      .where(and(eq(t.otpCodes.phone, phone), eq(t.otpCodes.purpose, purpose),
        isNull(t.otpCodes.consumedAt), gt(t.otpCodes.expiresAt, now)))
      .orderBy(desc(t.otpCodes.createdAt)).limit(1))[0];
    if (!row) return "expired" as const;
    if (row.attempts >= 5) return "locked" as const;
    if (!timingSafeEqual(Buffer.from(row.codeHash, "hex"), Buffer.from(digest(phone, purpose, cartId, code), "hex"))) {
      await tx.update(t.otpCodes).set({ attempts: row.attempts + 1 }).where(eq(t.otpCodes.id, row.id));
      return "wrong" as const;
    }
    await tx.update(t.otpCodes).set({ consumedAt: now }).where(eq(t.otpCodes.id, row.id));
    return "ok" as const;
  });
}

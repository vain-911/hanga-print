import "server-only";
import { createHash, randomInt } from "crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { newId } from "./ids";
import { notify } from "./sms";
import { BRAND } from "./config";

const hash = (phone: string, code: string) => createHash("sha256").update(`${process.env.SESSION_SECRET || "dev"}:${phone}:${code}`).digest("hex");

export async function sendOtp(phone: string) {
  const since = new Date(Date.now() - 10 * 60_000);
  const recent = await db.select().from(t.otpCodes).where(and(eq(t.otpCodes.phone, phone), gt(t.otpCodes.createdAt, since)));
  if (recent.length >= 3) throw new Error("Too many codes requested. Please wait a few minutes.");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.insert(t.otpCodes).values({ id: newId("otp"), phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + 10 * 60_000) });
  await notify(phone, `${BRAND.name} code: ${code}. It expires in 10 minutes. Never share it.`);
  return code;
}

export async function verifyOtp(phone: string, code: string) {
  const row = (await db.select().from(t.otpCodes)
    .where(and(eq(t.otpCodes.phone, phone), isNull(t.otpCodes.consumedAt), gt(t.otpCodes.expiresAt, new Date())))
    .orderBy(desc(t.otpCodes.createdAt)))[0];
  if (!row) return "expired" as const;
  if (row.attempts >= 5) return "locked" as const;
  if (row.codeHash !== hash(phone, code.trim())) {
    await db.update(t.otpCodes).set({ attempts: row.attempts + 1 }).where(eq(t.otpCodes.id, row.id));
    return "wrong" as const;
  }
  await db.update(t.otpCodes).set({ consumedAt: new Date() }).where(eq(t.otpCodes.id, row.id));
  return "ok" as const;
}

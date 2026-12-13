import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, t } from "@/db";
import commonPasswords from "./auth-data/common-passwords.json";

const saltBytes = 16;
const keyBytes = 64;
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
const common = new Set([
  ...commonPasswords,
  "123456789012345", "1234567890123456", "12345678901234567890", "passwordpassword", "password123456789",
  "password1234567890", "qwertyuiopasdfgh", "qwertyuiopasdfghjkl", "iloveyouiloveyou", "letmeinletmeinletmein",
  "changemechangeme", "hangaprinthangaprint", "correcthorsebatterystaple", "thisismypassword",
]);

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyBytes, scryptOptions, (error, key) => error ? reject(error) : resolve(key));
  });
}

export function passwordProblem(password: string, phone: string) {
  const chars = Array.from(password).length;
  if (chars < 15 || chars > 128) return "Use between 15 and 128 characters.";
  const simple = password.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!simple || /^(.)\1+$/.test(simple) || common.has(simple) || simple.includes(phone.slice(-9))) {
    return "Choose a less predictable password. A few unrelated words work well.";
  }
  return null;
}

export async function hashPassword(password: string) {
  const salt = randomBytes(saltBytes);
  const key = await derive(password, salt);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function matchesPassword(password: string, stored: string | null | undefined) {
  const parts = /^scrypt:([0-9a-f]{32}):([0-9a-f]{128})$/.exec(stored ?? "");
  // Unknown accounts still do the same work as known accounts.
  const salt = parts ? Buffer.from(parts[1], "hex") : Buffer.alloc(saltBytes);
  const expected = parts ? Buffer.from(parts[2], "hex") : Buffer.alloc(keyBytes);
  const equal = timingSafeEqual(await derive(password, salt), expected);
  return !!parts && equal;
}

const recoveryDigest = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
export function recoveryCode() {
  const raw = randomBytes(16).toString("hex").toUpperCase();
  return { code: raw.match(/.{4}/g)!.join("-"), digest: recoveryDigest(raw) };
}

export function digestRecoveryCode(value: string) {
  const raw = value.trim().toUpperCase().replace(/-/g, "");
  return /^[0-9A-F]{32}$/.test(raw) ? recoveryDigest(raw) : null;
}

export async function allowCredentialAttempt(kind: "login" | "recover", phone: string) {
  const { attempts, expiresAt, key } = t.customerAuthLimits;
  const now = new Date();
  const expiry = new Date(now.getTime() + 15 * 60_000);
  const [row] = await db.insert(t.customerAuthLimits).values({ key: `${kind}:${phone}`, attempts: 1, expiresAt: expiry })
    .onConflictDoUpdate({
      target: key,
      set: {
        attempts: sql`case when ${expiresAt} <= ${now.toISOString()}::timestamptz then 1 else ${attempts} + 1 end`,
        expiresAt: sql`case when ${expiresAt} <= ${now.toISOString()}::timestamptz then ${expiry.toISOString()}::timestamptz else ${expiresAt} end`,
      },
      setWhere: sql`${expiresAt} <= ${now.toISOString()}::timestamptz or ${attempts} < 8`,
    }).returning({ key });
  return !!row;
}

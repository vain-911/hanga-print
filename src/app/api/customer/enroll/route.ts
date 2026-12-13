import { NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { hashPassword, passwordProblem, recoveryCode } from "@/lib/customer-credentials";
import { getEnrollmentSession, setCustomerSession } from "@/lib/session";

const enrollment = z.object({ name: z.string().trim().min(2).max(80), password: z.string().max(256) });

export async function POST(req: Request) {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return NextResponse.json({ error: "Submit the account setup form." }, { status: 415 });
  }
  const verified = await getEnrollmentSession();
  if (!verified) return NextResponse.json({ error: "Your verification expired. Go back and verify your number again." }, { status: 401 });
  const details = enrollment.safeParse(await req.json().catch(() => null));
  if (!details.success) return NextResponse.json({ error: "Enter your full name and password." }, { status: 400 });
  const { name, password } = details.data;
  const error = passwordProblem(password, verified.phone);
  if (error) return NextResponse.json({ error }, { status: 400 });

  const recovery = recoveryCode();
  const customer = t.customers;
  const [updated] = await db.update(customer).set({
    name, passwordHash: await hashPassword(password), recoveryDigest: recovery.digest,
    accountCreatedAt: sql`coalesce(${customer.accountCreatedAt}, now())`,
  }).where(and(eq(customer.id, verified.cid), eq(customer.phone, verified.phone), isNull(customer.passwordHash)))
    .returning({ version: customer.sessionVersion });
  if (!updated) return NextResponse.json({ error: "This account already has a password. Sign in to continue." }, { status: 409 });

  await setCustomerSession({ cid: verified.cid, phone: verified.phone }, updated.version);
  return NextResponse.json({ recoveryCode: recovery.code }, { headers: { "Cache-Control": "no-store" } });
}

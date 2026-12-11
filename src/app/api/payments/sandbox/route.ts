import { NextResponse } from "next/server";
import { newId } from "@/lib/ids";
import { isSandbox } from "@/lib/payments";
import { signSandbox } from "@/lib/payments/sandbox";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";

/** Test-mode only: plays the provider and posts a signed callback to our own webhook. */
export async function POST(req: Request) {
  if (!isSandbox()) return NextResponse.json({ error: "Sandbox disabled" }, { status: 404 });
  const { ref, outcome } = await req.json().catch(() => ({}));
  const pay = (await db.select().from(t.payments).where(eq(t.payments.providerRef, String(ref))))[0];
  if (!pay) return NextResponse.json({ error: "Unknown payment" }, { status: 404 });
  const body = JSON.stringify({
    eventId: newId("sbe"), providerRef: pay.providerRef,
    status: outcome === "success" ? "SUCCEEDED" : "FAILED", amount: pay.amount, currency: "RWF",
    reason: outcome === "success" ? undefined : outcome === "timeout" ? "Customer did not approve in time" : "Insufficient balance",
  });
  const res = await fetch(new URL("/api/payments/webhook/sandbox", req.url), { method: "POST", headers: { "content-type": "application/json", "x-signature": signSandbox(body) }, body });
  return NextResponse.json(await res.json(), { status: res.status });
}

import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getOrderForViewer } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = new URL(req.url).searchParams.get("t");
  const o = await getOrderForViewer(id, token, (await getCustomerSession())?.cid ?? null);
  if (!o) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const last = (await db.select().from(t.payments).where(eq(t.payments.orderId, id)).orderBy(desc(t.payments.createdAt)))[0];
  return NextResponse.json({ status: o.status, paymentStatus: o.paymentStatus, lastAttempt: last ? { status: last.status, reason: last.failureReason, ref: last.providerRef, provider: last.provider } : null });
}

import { NextResponse } from "next/server";
import { getOrderForViewer } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";
import { startPayment } from "@/lib/orders/payments";

/** Retry payment for an unpaid order. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = new URL(req.url).searchParams.get("t");
  const o = await getOrderForViewer(id, token, (await getCustomerSession())?.cid ?? null);
  if (!o) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const r = await startPayment(id);
    return NextResponse.json({ ok: true, nextUrl: r.nextUrl ?? null });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

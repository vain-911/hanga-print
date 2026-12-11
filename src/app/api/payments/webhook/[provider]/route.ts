import { NextResponse } from "next/server";
import { providerByName } from "@/lib/payments";
import { applyPaymentEvent } from "@/lib/orders/payments";

/** Provider callback endpoint: /api/payments/webhook/<provider> */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: name } = await params;
  const provider = providerByName(name);
  if (!provider) return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  const raw = await req.text();
  const ev = await provider.parseWebhook(raw, req.headers);
  if (!ev) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  const result = await applyPaymentEvent(provider.name, ev);
  return NextResponse.json({ ok: true, result });
}

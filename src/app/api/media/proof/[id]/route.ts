import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getOrderForViewer } from "@/lib/data";
import { getAdminSession, getCustomerSession } from "@/lib/session";
import { contentType, getFile } from "@/lib/storage";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = new URL(req.url).searchParams.get("t");
  const proof = (await db.select().from(t.proofs).where(eq(t.proofs.id, id)))[0];
  if (!proof) return new NextResponse("Not found", { status: 404 });
  const allowed = (await getAdminSession()) || (await getOrderForViewer(proof.orderId, token, (await getCustomerSession())?.cid ?? null));
  if (!allowed) return new NextResponse("Not found", { status: 404 });
  const buf = await getFile(proof.image);
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": contentType(proof.image), "Cache-Control": "private, max-age=3600" } });
}

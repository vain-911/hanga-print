"use server";
import { revalidatePath } from "next/cache";
import { getOrderForViewer } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";
import { customerProofDecision, RuleError } from "@/lib/orders/service";

export async function decideProof(orderId: string, token: string, proofId: string, approve: boolean, _prev: unknown, form: FormData) {
  const o = await getOrderForViewer(orderId, token, (await getCustomerSession())?.cid ?? null);
  if (!o) return { error: "Order not found." };
  try {
    await customerProofDecision(orderId, proofId, approve, String(form.get("comment") || ""));
  } catch (e) {
    return { error: e instanceof RuleError ? e.message : "Something went wrong. Please try again." };
  }
  revalidatePath(`/orders/${orderId}`);
  return { ok: true };
}

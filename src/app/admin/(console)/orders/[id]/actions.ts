"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import * as svc from "@/lib/orders/service";
import { fileFromForm, putFile } from "@/lib/storage";

type R = { error?: string; ok?: boolean } | null;

async function run(orderId: string, fn: (actor: string) => Promise<void>): Promise<R> {
  const s = await requireAdmin();
  try {
    await fn(s.email);
  } catch (e) {
    if (e instanceof svc.RuleError) return { error: e.message };
    console.error(e);
    return { error: (e as Error).message || "Something went wrong." };
  }
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const intOrNull = (v: string) => (v === "" ? null : Math.round(Number(v.replace(/[,\s]/g, ""))));

export async function assignAction(id: string, _p: R, f: FormData) {
  return run(id, (a) => {
    const due = str(f, "due");
    const cost = intOrNull(str(f, "cost"));
    if (cost !== null && Number.isNaN(cost)) throw new svc.RuleError("Partner cost must be a number.");
    if (due && !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?$/.test(due)) {
      throw new svc.RuleError("Enter a valid due date and time.");
    }
    const deadline = due ? new Date(`${due.length === 10 ? `${due}T18:00` : due}:00+02:00`) : null;
    if (deadline && Number.isNaN(deadline.getTime())) throw new svc.RuleError("Enter a valid due date and time.");
    return svc.assignPartner(id, a, str(f, "partnerId"), cost, deadline);
  });
}
export async function reviewedAction(id: string) { return run(id, (a) => svc.markReviewed(id, a)); }
export async function proofAction(id: string, _p: R, f: FormData) {
  return run(id, async (a) => {
    const file = await fileFromForm(f.get("image"), 10 * 1024 * 1024);
    if (!file) throw new svc.RuleError("Attach the proof image.");
    const key = await putFile("proofs", file.ext, file.buf);
    await svc.requestProof(id, a, key, str(f, "note"));
  });
}
export async function waiveAction(id: string, _p: R, f: FormData) { return run(id, (a) => svc.waiveProof(id, a, str(f, "reason"))); }
export async function startAction(id: string) { return run(id, (a) => svc.startProduction(id, a)); }
export async function qcAction(id: string) { return run(id, (a) => svc.sendToQc(id, a)); }
export async function qcResultAction(id: string, _p: R, f: FormData) {
  return run(id, async (a) => {
    const photo = await fileFromForm(f.get("photo"), 10 * 1024 * 1024);
    const key = photo ? await putFile("qc", photo.ext, photo.buf) : null;
    await svc.recordQc(id, a, str(f, "result") === "pass", str(f, "notes"), key);
  });
}
export async function courierAction(id: string, _p: R, f: FormData) { return run(id, (a) => svc.setCourierRef(id, a, str(f, "ref"))); }
export async function completeAction(id: string, _p: R, f: FormData) { return run(id, (a) => svc.completeOrder(id, a, str(f, "note"))); }
export async function cancelAction(id: string, _p: R, f: FormData) { return run(id, (a) => svc.cancelOrder(id, a, str(f, "reason"))); }
export async function refundAction(id: string, _p: R, f: FormData) {
  return run(id, (a) => svc.recordRefund(id, a, intOrNull(str(f, "amount")) ?? 0, str(f, "reason"), str(f, "reference")));
}
export async function noteAction(id: string, _p: R, f: FormData) { return run(id, (a) => svc.addNote(id, a, str(f, "note"))); }

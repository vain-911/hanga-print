"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { newId } from "@/lib/ids";
import { setSetting } from "@/lib/data";

type R = { error?: string; ok?: boolean } | null;
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function savePartner(id: string | null, _p: R, f: FormData): Promise<R> {
  await requireAdmin();
  const name = s(f, "name");
  if (name.length < 2) return { error: "Partner name is required." };
  const values = {
    name, contactName: s(f, "contactName"), phone: s(f, "phone"), location: s(f, "location"),
    capabilities: s(f, "capabilities").split(",").map((x) => x.trim()).filter(Boolean),
    notes: s(f, "notes"), active: f.get("active") === "on",
  };
  if (id) await db.update(t.partners).set(values).where(eq(t.partners.id, id));
  else await db.insert(t.partners).values({ id: newId("ptn"), ...values });
  revalidatePath("/admin/partners");
  return { ok: true };
}

const ProductForm = z.object({
  basePrice: z.coerce.number().int().min(100).max(1_000_000),
  backFee: z.coerce.number().int().min(0).max(1_000_000).optional(),
  leadTime: z.string().trim().min(3).max(60),
  tagline: z.string().trim().max(120),
});
export async function saveProduct(id: string, _p: R, f: FormData): Promise<R> {
  await requireAdmin();
  const p = ProductForm.safeParse({ basePrice: s(f, "basePrice"), backFee: s(f, "backFee") || undefined, leadTime: s(f, "leadTime"), tagline: s(f, "tagline") });
  if (!p.success) return { error: "Check the prices (whole RWF) and lead time." };
  const prod = (await db.select().from(t.products).where(eq(t.products.id, id)))[0];
  if (!prod) return { error: "Not found" };
  const printAreas = prod.printAreas.map((a) => (a.side === "back" && p.data.backFee !== undefined ? { ...a, extraFee: p.data.backFee } : a));
  await db.update(t.products).set({ basePrice: p.data.basePrice, leadTime: p.data.leadTime, tagline: p.data.tagline, printAreas, active: f.get("active") === "on" }).where(eq(t.products.id, id));
  revalidatePath("/admin/products");
  revalidatePath("/");
  return { ok: true };
}

export async function setQuoteStatus(id: string, _p: R, f: FormData): Promise<R> {
  await requireAdmin();
  const status = s(f, "status");
  if (!["NEW", "CONTACTED", "QUOTED", "WON", "LOST"].includes(status)) return { error: "Invalid status" };
  await db.update(t.quoteRequests).set({ status }).where(eq(t.quoteRequests.id, id));
  revalidatePath("/admin/quotes");
  return { ok: true };
}

export async function saveSettings(_p: R, f: FormData): Promise<R> {
  await requireAdmin();
  const fee = Number(s(f, "deliveryFee"));
  if (!Number.isInteger(fee) || fee < 0 || fee > 100000) return { error: "Delivery fee must be a whole RWF amount." };
  await setSetting("deliveryFee", fee);
  await setSetting("pickupLocation", s(f, "pickupLocation"));
  await setSetting("deliveryNote", s(f, "deliveryNote"));
  revalidatePath("/admin/settings");
  return { ok: true };
}

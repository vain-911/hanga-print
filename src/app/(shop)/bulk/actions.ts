"use server";
import { z } from "zod";
import { db, t } from "@/db";
import { newId } from "@/lib/ids";
import { normalizeRwPhone } from "@/lib/phone";

const Q = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string(),
  organization: z.string().trim().max(120).default(""),
  product: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().int().min(10).max(100000),
  deadline: z.string().trim().max(40).default(""),
  notes: z.string().trim().max(1500).default(""),
});

export async function submitQuote(_prev: unknown, form: FormData) {
  const p = Q.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Please fill in your name, phone, product and a quantity of at least 10." };
  const phone = normalizeRwPhone(p.data.phone);
  if (!phone) return { error: "Enter a valid Rwandan mobile number." };
  await db.insert(t.quoteRequests).values({ id: newId("qte"), ...p.data, phone });
  return { ok: true };
}

"use server";
import { z } from "zod";
import { db, t } from "@/db";
import { newId } from "@/lib/ids";
import { normalizeRwPhone } from "@/lib/phone";

const Q = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80, "Keep your name to 80 characters."),
  phone: z.string(),
  organization: z.string().trim().max(120, "Keep the organisation name to 120 characters.").default(""),
  product: z.string().trim().min(2, "Choose a product.").max(80, "Choose a listed product."),
  quantity: z.coerce.number().int("Enter a whole number.").min(10, "Request at least 10 items.").max(100000, "Request at most 100,000 items."),
  deadline: z.string().trim().max(40, "Keep the requested date to 40 characters.").default(""),
  notes: z.string().trim().max(1500, "Keep the order details to 1,500 characters.").default(""),
});

export async function submitQuote(_prev: unknown, form: FormData) {
  const p = Q.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0].message };
  const phone = normalizeRwPhone(p.data.phone);
  if (!phone) return { error: "Enter a valid Rwandan mobile number." };
  await db.insert(t.quoteRequests).values({ id: newId("qte"), ...p.data, phone });
  return { ok: true };
}

"use server";

import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, t } from "@/db";
import { getCustomerSession } from "@/lib/session";

export type ProfileResult = { error: string } | { saved: true } | null;

const profileName = z.string().trim().min(2).max(80);

export async function saveProfile(creating: boolean, _previous: ProfileResult, form: FormData): Promise<ProfileResult> {
  const session = await getCustomerSession();
  if (!session) return { error: "Your session ended. Sign in again to update your account." };

  const name = profileName.safeParse(form.get("name"));
  if (!name.success) return { error: "Enter a name between 2 and 80 characters." };

  const customer = t.customers;
  const [updated] = await db.update(customer).set(
    creating ? { name: name.data, accountCreatedAt: new Date() } : { name: name.data },
  ).where(and(
    eq(customer.id, session.cid),
    eq(customer.phone, session.phone),
    creating ? isNull(customer.accountCreatedAt) : isNotNull(customer.accountCreatedAt),
  )).returning({ id: customer.id });

  if (creating) redirect("/account");
  if (!updated) return { error: "Open your account before editing your profile." };

  revalidatePath("/account");
  return { saved: true };
}

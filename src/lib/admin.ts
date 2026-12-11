import "server-only";
import { redirect } from "next/navigation";
import { getAdminSession } from "./session";

export async function requireAdmin() {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  return s;
}

import { NextResponse } from "next/server";
import { clearCustomerSession } from "@/lib/session";
export async function POST() {
  await clearCustomerSession();
  return new NextResponse(null, { status: 303, headers: { Location: "/account" } });
}

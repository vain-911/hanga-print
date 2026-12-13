import { NextResponse } from "next/server";
import { clearCustomerSession } from "@/lib/session";
import { clearCartCookie } from "@/lib/data";
export async function POST() {
  await clearCustomerSession();
  await clearCartCookie();
  return new NextResponse(null, { status: 303, headers: { Location: "/account" } });
}

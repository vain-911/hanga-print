import { NextResponse } from "next/server";
import { clearCustomerSession } from "@/lib/session";
export async function POST(req: Request) {
  await clearCustomerSession();
  return NextResponse.redirect(new URL("/account", req.url), 303);
}

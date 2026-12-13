import { NextResponse } from "next/server";
import { normalizeRwPhone } from "@/lib/phone";
import { sendOtp } from "@/lib/otp";
import { DEV_SHOW_OTP } from "@/lib/config";
import { readCartId } from "@/lib/data";

export async function POST(req: Request) {
  const { phone, purpose } = await req.json().catch(() => ({}));
  const number = normalizeRwPhone(String(phone || ""));
  if (!number) return NextResponse.json({ error: "Enter a valid MTN or Airtel Rwanda number (e.g. 078… or 073…)." }, { status: 400 });
  if (purpose !== "checkout" && purpose !== "enroll") return NextResponse.json({ error: "Choose checkout or account setup first." }, { status: 400 });
  const cartId = purpose === "checkout" ? await readCartId() : null;
  if (purpose === "checkout" && !cartId) {
    return NextResponse.json({ error: "Add an item to your cart before verifying your phone." }, { status: 400 });
  }
  try {
    const code = await sendOtp(number, purpose, cartId);
    if (!code) return NextResponse.json({ error: "Too many codes requested. Please wait a few minutes." }, { status: 429 });
    return NextResponse.json({ ok: true, phone: number, ...(DEV_SHOW_OTP ? { devCode: code } : {}) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not send verification SMS", error);
    return NextResponse.json({ error: "We couldn’t send a code. Please try again shortly." }, { status: 503 });
  }
}

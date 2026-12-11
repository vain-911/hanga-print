import { NextResponse } from "next/server";
import { normalizeRwPhone } from "@/lib/phone";
import { sendOtp } from "@/lib/otp";
import { DEV_SHOW_OTP } from "@/lib/config";

export async function POST(req: Request) {
  const { phone } = await req.json().catch(() => ({}));
  const p = normalizeRwPhone(String(phone || ""));
  if (!p) return NextResponse.json({ error: "Enter a valid MTN or Airtel Rwanda number (e.g. 078… or 073…)." }, { status: 400 });
  try {
    const code = await sendOtp(p);
    return NextResponse.json({ ok: true, phone: p, ...(DEV_SHOW_OTP ? { devCode: code } : {}) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 429 });
  }
}

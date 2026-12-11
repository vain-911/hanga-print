import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { newId } from "../ids";
import type { PaymentProvider, PaymentEvent } from "./types";

const secret = () => process.env.PAYMENT_WEBHOOK_SECRET || "dev-webhook-secret";
export function signSandbox(body: string) {
  return createHmac("sha256", secret()).update(body).digest("hex");
}

/**
 * Sandbox provider: no money moves. The customer is sent to a simulator page that plays the role of
 * the phone prompt; it posts a signed callback exactly like a real provider would.
 */
export const sandboxProvider: PaymentProvider = {
  name: "sandbox",
  label: "Mobile Money (test mode)",
  async initiate() {
    const providerRef = newId("sbx");
    return { providerRef, nextUrl: `/pay/sandbox/${providerRef}` };
  },
  async parseWebhook(raw, headers) {
    const sig = headers.get("x-signature") || "";
    const expected = signSandbox(raw);
    if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const b = JSON.parse(raw) as PaymentEvent;
    if (!b.eventId || !b.providerRef || !["SUCCEEDED", "FAILED"].includes(b.status)) return null;
    return b;
  },
};

export type InitiateInput = { orderId: string; reference: string; amount: number; phone: string; description: string };
export type InitiateResult = { providerRef: string; nextUrl?: string };
export type PaymentEvent = {
  eventId: string;
  providerRef: string;
  status: "SUCCEEDED" | "FAILED";
  amount: number;
  currency: string;
  reason?: string;
};
/**
 * A Mobile Money provider (MTN MoMo Collections, Airtel Money, or an aggregator).
 * `initiate` sends the payment prompt to the customer's phone; the result arrives later via webhook.
 */
export interface PaymentProvider {
  name: string;
  label: string;
  initiate(input: InitiateInput): Promise<InitiateResult>;
  /** Verify signature and parse the provider callback. Return null if invalid. */
  parseWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent | null>;
}

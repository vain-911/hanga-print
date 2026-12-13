# 07 · Mobile Money payments

**Status:** Built with a **Sandbox** provider; real MoMo/Airtel provider not yet connected · **Area:** Customer + Platform · **Code:** `src/lib/payments/`, `src/lib/orders/payments.ts`, `src/app/(shop)/pay/`, `src/app/api/payments/`, `src/app/api/orders/[id]/pay`, `src/app/api/orders/[id]/status`, tables `payments`, `payment_events`

## Purpose
Collect payment by Mobile Money and make order state depend only on **verified** provider events, safely handling duplicates, late events and wrong amounts.

## Provider adapter
```ts
interface PaymentProvider {
  name: string; label: string;
  initiate(input): Promise<{ providerRef: string; nextUrl?: string }>;
  parseWebhook(rawBody, headers): Promise<PaymentEvent | null>; // null = invalid signature
}
type PaymentEvent = { eventId, providerRef, status: "SUCCEEDED" | "FAILED", amount, currency, reason? }
```
The active provider is chosen by `PAYMENT_PROVIDER` (default `sandbox`). Adding MTN MoMo Collections, Airtel Money or an aggregator means implementing this interface and registering it; no order logic changes.

## Requirements
1. **Start payment** for orders in `PENDING_PAYMENT` only. A pending attempt younger than 90 seconds from the same provider is reused, so refreshes do not spam the customer's phone.
2. The pay page (`/pay/[id]`) polls `GET /api/orders/[id]/status` and moves the customer on when the order is paid; failed attempts show the reason and a retry button.
3. **Webhook** `POST /api/payments/webhook/[provider]`: unknown provider → 404; invalid signature → 401; otherwise the event is applied.
4. **Sandbox provider:** no money moves. The customer is sent to a simulator page that posts an HMAC-SHA256 signed callback (`x-signature`, key `PAYMENT_WEBHOOK_SECRET`) like a real provider; the operator can demo success, failure and pending.

## Event handling (`applyPaymentEvent`, one DB transaction, order row locked)
| Situation | Outcome |
|---|---|
| Event id seen before | Ignored (`duplicate`), enforced by a unique key on `payment_events.event_id` |
| Unknown provider reference | Ignored |
| `FAILED` on a pending attempt | Attempt marked failed with reason; order stays `PENDING_PAYMENT` |
| `SUCCEEDED`, amount or currency differs from the attempt | Attempt failed, order flagged `PAYMENT_MISMATCH`, logged for investigation; order is **not** marked paid |
| `SUCCEEDED`, order `PENDING_PAYMENT` | Order → `PAID`, `amountPaid` set, `paidAt` set, customer-visible event, SMS with tracking link |
| `SUCCEEDED` on an order already paid | Money kept, order flagged `DUPLICATE_PAYMENT` → **Refund needed** queue |
| `SUCCEEDED` on a cancelled order | Money kept, flagged `PAID_AFTER_CANCEL` → **Refund needed** queue |

## Acceptance criteria
- Replaying the same webhook body twice captures the money once.
- A webhook with a bad signature changes nothing.
- A payment for the wrong amount never marks an order paid.
- An order cannot reach production unless `paymentStatus = PAID` (see 10).

## Known concurrency gaps

**PAY-01** Concurrent starts for one unpaid order should produce one active prompt. The current lookup and provider initiation are separate operations. **PAY-02** Distinct callbacks for the same successful capture should increase the captured balance once. The current handler reads the payment attempt before locking the order. Event-ID deduplication covers a repeated identifier. Both concurrency cases remain open under HP-05 in the [development roadmap](../docs/DEVELOPMENT_ROADMAP.md).

## Open items before launch
Provider contract and API keys; real callback signature scheme; refund API (refunds are recorded manually for now, see 14); payment fees for margin reporting; handling of pending timeouts for real providers.

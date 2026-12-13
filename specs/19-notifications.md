# 19 · Notifications (SMS)

**Status:** Console sandbox and Twilio adapter built; hosted delivery needs sender setup · **Area:** Platform · **Code:** `src/lib/sms.ts`, callers in `src/lib/orders/service.ts`, `src/lib/orders/payments.ts`, `src/lib/otp.ts`

## Purpose
Keep customers informed at the moments that matter, with a link to their order, so they do not need to ask.

## Adapter

`sendSms` delivers verification codes and reports delivery-request failures to the caller. `notify` logs transport errors without changing order state. Local sandbox messages go to the server log. Hosted SMS uses a configured Twilio Messaging Service with a Rwanda-capable sender. Payment confirmation always offers tracking.

## Messages sent
| Trigger | Message gist |
|---|---|
| OTP requested | Code and 10-minute expiry |
| Payment received | Confirmation, amount, order tracking link |
| Proof requested | "Please review the print proof" + link |
| QC passed, pickup | Order ready for pickup + link |
| QC passed, delivery | Order is on its way + link |
| Completed | Thank-you and how to reach support |
| Cancelled | Cancellation, refund note when money was captured |
| Refund recorded | Amount refunded |

All messages are in English, start with the brand name and contain no partner information.

## Rules
- SMS is sent **after** the database transaction commits.
- The tracking link includes the private order token (see 08).
- Customer-visible timeline events accompany order notifications, so the order page is the source of truth if an SMS is missed.

## Acceptance criteria
- With the console provider, each trigger above logs one `[sms]` line.
- Forcing the provider to throw does not fail the operator action.

## Open items before launch
SMS provider and sender id registration; Kinyarwanda/French templates (strings are centralised enough to translate later); WhatsApp notifications as an option; operator alert for new orders.

# 06 · Checkout

**Status:** Built · **Area:** Customer · **Code:** `src/app/(shop)/checkout/`, `src/app/api/checkout/route.ts`, tables `orders`, `order_items`, `order_events`

## Purpose
Turn a cart into an order safely: verified identity, clear fulfilment choice, explicit approval of the design, and no way to create duplicates or tamper with prices.

## Requirements
1. **Gate:** guest checkout and account checkout both require a verified phone session. Without that session, the API returns `401` and the page shows the OTP step. Account setup is optional (21).
2. **Details:** full name (2–80 chars); fulfilment is **Delivery** (Kigali districts Gasabo, Kicukiro, Nyarugenge, plus street address of at least 4 characters and optional notes) or **Pickup** (free, location from settings).
3. **Mandatory approvals** (both required, enforced on the server): "Print as shown" (customer approves the studio mockup, which counts as the proof) and acceptance of the policies. The accepted `policyVersion` is stored on the order.
4. **Totals:** server recomputes every line from the product table; delivery fee comes from settings (default RWF 2,000) and is 0 for pickup. The summary on the page is informational.
5. **Idempotency:** the client sends an `idempotencyKey` (10–64 chars). Posting the same key again returns the same order. A key already used by another customer returns `409`.
6. **Order creation** runs in one transaction: update the guest customer name if no account has been activated, insert order with the submitted customer name (`PENDING_PAYMENT`, flags copied from cart lines, a private `accessToken`), insert order items with price snapshot and breakdown, link designs to the customer, log "Order placed. Customer approved the design as shown.", clear the cart.
7. After creation payment is started (see 07) and the customer is sent to `/pay/[id]?t=<token>`. If starting payment fails the order still exists and payment can be retried from the pay page.

## Rules
- Empty carts and carts with unavailable lines are rejected.
- Order numbers are sequential and displayed as `HH-0001`.
- Order, item and design data are snapshots: later price or product edits never change a placed order.

## Acceptance criteria
- Repeated submission with the same idempotency key creates one order.
- A verified guest can complete checkout without an account and can choose account setup after payment.
- Submitting without "Print as shown" is refused.
- A delivery order without a district or address is refused.
- Changing the price in the browser dev tools has no effect on the amount charged.

## Not in MVP
Delivery outside Kigali, multiple addresses, scheduled delivery slots, guest checkout without phone verification.

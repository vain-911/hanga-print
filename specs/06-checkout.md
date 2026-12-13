# 06 · Checkout

**Status:** Built · **Area:** Customer · **Code:** `src/app/(shop)/checkout/`, `src/app/api/checkout/route.ts`, tables `orders`, `order_items`, `order_events`

## Purpose
Turn a cart into an order safely: verified identity, clear fulfilment choice, explicit approval of the design, and no way to create duplicates or tamper with prices.

## Requirements
1. **Gate:** password-authenticated customers use their verified phone. Signed-out customers can sign in or verify their phone for guest checkout. The API requires an account session or a guest verification for the current cart. Account setup is optional (21).
2. **Details:** full name (2–80 chars); fulfilment is **Delivery** (Kigali districts Gasabo, Kicukiro, Nyarugenge, plus street address of at least 4 characters and optional notes) or **Pickup** (free, location from settings).
3. **Mandatory approvals** (both required, enforced on the server): "Print as shown" (customer approves the studio mockup, which counts as the proof) and acceptance of the policies. The accepted `policyVersion` is stored on the order.
4. **Totals:** server recomputes every line from the product table; delivery fee comes from settings (default RWF 2,000) and is 0 for pickup. The summary on the page is informational.
5. **Idempotency:** the server supplies the checkout page with an `idempotencyKey` (10–64 chars). The form reuses that key on retries and sends it with the order request. Posting the same key again returns the same order. A guest key is scoped to its verified cart. Reuse of an effective key by a different customer returns `409`. Checkout locks the cart and its lines before reading them, so competing requests with different keys cannot order the same lines twice.
6. **Order creation** runs in one transaction: update the guest customer name if no account has been activated, insert order with the submitted customer name (`PENDING_PAYMENT`, flags copied from cart lines, a private `accessToken`), insert order items with price snapshot and breakdown, link eligible cart designs to the customer and detach finalized artwork from the cart, log "Order placed. Customer approved the design as shown.", clear the cart.
7. The checkout form defers payment initiation. API callers omitting `deferPayment` get an initial payment attempt after order creation. In both cases checkout opens `/pay/[id]?t=<token>`. The customer starts or retries payment from that page (see 07).

## Rules
- Empty carts and carts with unavailable lines are rejected.
- Order numbers are sequential and displayed as `HH-0001`.
- Order, item and design data are snapshots: later price or product edits never change a placed order.

## Acceptance criteria
- **CHECKOUT-HTTP:** A customer can place an order over HTTP in a browser without `crypto.randomUUID()`. Covered by [the sandbox order test](../scripts/sandbox-order.mjs).
- Repeated submission with the same idempotency key creates one order.
- A verified guest can complete checkout without an account and can choose account setup after payment.
- Submitting without "Print as shown" is refused.
- A delivery order without a district or address is refused.
- Changing the price in the browser dev tools has no effect on the amount charged.

## Not in MVP
Delivery outside Kigali, multiple addresses, scheduled delivery slots, guest checkout without phone verification.

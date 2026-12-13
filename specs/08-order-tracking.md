# 08 · Order tracking (customer)

**Status:** Built · **Area:** Customer · **Code:** `src/app/(shop)/orders/[id]/`, `src/app/(shop)/account/`, `src/lib/data.ts` (`getOrderForViewer`), `src/lib/orders/state.ts` (`customerStatus`), table `order_events`

## Purpose
Let customers follow an order without calling support, using one simple status instead of internal workflow states.

## Access
A customer can open an order if **either**:
- they hold the order's private link `/orders/[id]?t=<accessToken>` (sent by SMS after payment; compared in constant time), or
- they have an authenticated customer account session and the order belongs to them.

Account holders can sign in with a password to see their order history. Guests use the private order link or contact support to recover a lost link. Anyone else gets a 404. Tokens are random and unguessable; order ids alone give no access.

## What the customer sees
1. **One status line and a 5-step progress bar:** Paid → Confirmed → Printing & QC → On its way → Delivered.
2. Items with mockup preview, colour, size, quantity and price; subtotal, delivery and total.
3. Delivery or pickup details and a WhatsApp support link.
4. **Updates timeline:** only events marked `visibleToCustomer`. Internal notes, partner details, partner costs and flags are never shown.
5. A **proof panel** when a proof is open (see 09).

## Status mapping
| Internal state | Customer sees |
|---|---|
| `PENDING_PAYMENT` | Awaiting payment |
| `PAID` | Order confirmed |
| Proof requested | Action needed: review your proof |
| Proof changes requested | Waiting for an updated proof |
| `IN_PRODUCTION`, `QC` | Printing / Quality check |
| `READY_FOR_PICKUP` | Ready for pickup |
| `OUT_FOR_DELIVERY` | Out for delivery |
| `COMPLETED` | Delivered |
| `CANCELLED` | Cancelled |

## Acceptance criteria
- Opening the link from the payment SMS shows the order without signing in.
- Removing or altering the token returns 404 (unless signed in as the owner).
- No partner name, partner cost or internal note appears anywhere on the page or in its network responses.

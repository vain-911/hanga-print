# 04 · Cart

**Status:** Built · **Area:** Customer · **Code:** `src/app/(shop)/cart/`, `src/lib/data.ts`, `src/lib/pricing.ts`, tables `carts`, `cart_items`

## Purpose
Hold designs until checkout without forcing an account. Prices shown to the customer must always match what the server will charge.

## Requirements
1. **Anonymous cart:** an httpOnly cookie `hh_cart` (30 days, `SameSite=Lax`) points to a row in `carts`. It is created the first time a design is added.
2. The cart page lists each line with mockup, product, colour, size, unit price breakdown, quantity stepper, line total and remove.
3. Quantity changes are clamped to 1–24 on the server. Only items belonging to the current cart can be changed or removed.
4. The cart shows subtotal; delivery fee is added at checkout.
5. A line is **unavailable** if its product is inactive or its colour/size is no longer valid; unavailable lines block checkout.
6. The header cart badge shows the total item quantity.
7. Editing a line reloads its artwork, private originals and options. Saving replaces the design on the same line. The server checks the cart, product, item and previous design together. A stale editor receives HTTP 409 and must reopen the item.

## Pricing rules (`pricing.ts`)
- `unit = base price + Σ extraFee for each decorated side that has an extra fee`.
- `line total = unit × quantity`; `subtotal = Σ line totals`; `total = subtotal + delivery fee`.
- All amounts are integer RWF. Prices are **never** read from the client; the cart is rebuilt from the product table on every request.

## Acceptance criteria
- **CART-01** Each decorated face has a labelled, tappable preview. A two-sided tee shows both faces and its back-print fee per item. A single-face design shows one preview. Edit design reopens the cart item.
- Changing a product price in the console changes the cart total on the next page load.
- One tee with front + back artwork shows two price lines (RWF 12,500 + RWF 2,500).
- A cart item id from another cart cannot be modified.

## Not in MVP
Promo codes, saved carts across devices, cart merge on sign-in, stock reservations.

# 16 · Products, pricing and settings (operator)

**Status:** Built · **Area:** Operator · **Code:** `src/app/admin/(console)/products/page.tsx`, `src/app/admin/(console)/settings/page.tsx`, `src/app/admin/(console)/actions.ts` (`saveProduct`, `saveSettings`), tables `products`, `settings`

## Purpose
Let the operator tune prices and basic shop settings without a developer, while structural product data (colours, print areas, mockups) stays under engineering control.

## Products
Editable fields per product:
| Field | Rule |
|---|---|
| Base price | Whole RWF, 100 to 1,000,000 |
| Back-print fee | Whole RWF, 0 to 1,000,000; shown only for products with a back side |
| Lead-time text | 3 to 60 characters, shown to customers |
| Tagline | up to 120 characters |
| Active | Hidden from shop when off |

Changes apply to new carts and to existing carts on their next load. **Placed orders keep their original prices** (see 06).

Not editable in the console: colours, sizes, print-area geometry, mockup images, slug. These change through a database migration or seed until a real need appears.

Future operator setup for shapes, colours and print surfaces is tracked in [Reusable 3D product templates](22-reusable-product-templates.md).

## Settings
| Key | Meaning | Rule |
|---|---|---|
| `deliveryFee` | Flat delivery fee within Kigali | Whole RWF, 0 to 100,000 (default 2,000) |
| `pickupLocation` | Text shown for free pickup | free text |
| `deliveryNote` | Delivery area note shown to customers | free text |

## Acceptance criteria
- Changing the tee base price to RWF 13,000 shows 13,000 in the shop and cart.
- A non-integer or out-of-range price is rejected with a message.
- Changing the delivery fee affects new checkouts only.

## Not in MVP
Per-colour or per-size pricing, quantity discounts (group quotes are manual), discount codes, scheduled price changes.

# 01 · Catalog

**Status:** Built · **Area:** Customer · **Code:** `src/app/(shop)/page.tsx`, `src/app/(shop)/products/[slug]/page.tsx`, `src/components/ProductCard.tsx`, `src/lib/data.ts`, table `products`

## Purpose
Let customers browse the things HangaPrint can customise. The MVP sells two products, T-shirts and mugs. There is no marketplace: every product belongs to the HangaPrint brand.

## Requirements
1. The home page lists all **active** products, ordered by `sort`.
2. Each product has a detail page at `/products/[slug]` showing name, tagline, description, base price, available colours, sizes (T-shirts only), lead-time text and a "Start designing" action leading to `/studio/[slug]`.
3. Inactive products are hidden from the shop and cannot be added to a cart.
4. A product defines: base price (RWF), colours (`key`, `name`, `hex`), sizes (empty for mugs), print areas (see below), lead-time text, image and active flag.
5. A **print area** defines a side (`front` / `back`), its rectangle on the mockup (`x, y, w, h` in mockup pixels), its real size in cm (`widthCm`, `heightCm`) and an `extraFee` (RWF).

## Seed data
| Product | Base price | Sizes | Print areas | Lead time text |
|---|---|---|---|---|
| Classic Cotton Tee (`classic-tee`) | RWF 12,500 | S M L XL XXL | Front (included, 28×36 cm), Back (+RWF 2,500) | 2–3 working days in Kigali |
| Ceramic Mug (`ceramic-mug`) | RWF 6,500 | none | One face (9×8 cm) | 1–2 working days in Kigali |

Colours: tee has White, Black, Cobalt Blue, Maroon, Sand; mug has White, Black.

## Rules
- Prices are integer RWF. The base price includes the front print.
- Mockup images are placeholders generated from the prototype photos; they must be replaced with real product photos before launch (print-area rectangles then need re-measuring).
- Physical dimensions and fabric details are marked "to be confirmed with partners" until real partner specs exist.

## Acceptance criteria
- Visiting `/` shows exactly the active products.
- Setting a product inactive in the console removes it from the shop on the next load.
- An unknown slug shows the 404 page.

## Not in MVP
Categories, search, product reviews, variants beyond colour and size, stock levels.

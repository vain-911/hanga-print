# 02 · Design studio

**Status:** Built · **Area:** Customer · **Code:** `src/app/(shop)/studio/[slug]/page.tsx`, `src/components/studio/Studio.tsx`, `src/app/api/designs/route.ts`, tables `designs`, `cart_items`

## Purpose
The core of the product: customers customise a T-shirt or mug in the browser, see it on a mockup in the chosen colour, and add it to the cart.

## Requirements
1. Canvas built with Fabric.js, showing the product mockup for the selected colour and side, with a dashed **print-area guide**. The tee guide follows the garment outline. Each face includes the torso, collar band and both sleeve panels. Text and images can span an armhole as a single layer.
2. **Add image:** PNG, JPG or WEBP, up to 15 MB each, up to 10 uploads per design.
3. **Add text:** editable text with a choice of fonts and colours; the default text colour contrasts with the garment colour.
4. **Edit controls** for the selected object: move (arrows), scale (zoom in/out), rotate, **Center**, **Fit** to print area, **Remove**.
5. **Sides:** T-shirts have Front and Back tabs; the back tab shows its extra fee (+RWF 2,500). Mugs have one face. A side without artwork is not charged.
6. **Options:** colour swatches, size (when the product has sizes), quantity stepper (1 to 24 per line; larger quantities go to group quotes).
7. **Live price summary:** unit price lines and `quantity × unit` total. The displayed price is informational; the server recomputes it (see 04 Cart).
8. **Add to cart** is blocked with a clear message when there is no artwork, when the centre of a tee layer leaves the fabric or mug artwork leaves its print rectangle, or when resolution is below the block threshold (see 03).
9. On success the design is saved and a cart item created, then the customer lands on `/cart`.

## Saved design
A design stores per side: the Fabric canvas JSON, the exported print file key, the mockup preview key, a `hasArtwork` flag and the lowest effective DPI. It also stores the original uploads and the computed `checks` (`outOfBounds`, `lowResolution`, `minDpi`).

## Implementation steps for local draft recovery

1. Reuse the editable artwork JSON for each print side. Store original local image files in IndexedDB alongside the draft, with stable upload indices for duplicates and cart edits.
2. Checkpoint changes to layers and product options. Restore the draft before enabling editing. Give each product a new-design draft and each cart-item revision a separate edit draft.
3. Report local save status, preserve drafts when the network or checkout fails, and clear the matching draft after successful submission. A stale browser tab must not overwrite another tab’s newer work.
4. Verify immediate refresh, offline edits followed by reconnection, image restoration, product isolation, and successful cart save and cleanup.

Drafts belong to this browser profile. Reopening the server-rendered studio requires connectivity. The checkout API remains the point where a design is saved to the server.

## Validation on the server (`POST /api/designs`)
- Product exists and is active; colour is one of the product's colours; size is valid for the product (and absent for products without sizes).
- Quantity is an integer from 1 to 24; 1 or 2 sides.
- At least one side has artwork; `outOfBounds` is false; every decorated side has a PNG print file and a preview.
- Lowest DPI below 72 is rejected; below 150 sets `lowResolution`.
- Each side must exist on the product.

## Acceptance criteria
- A customer can upload an image, change colour and size, add the item and see it in the cart with the correct mockup.
- Tee artwork can move from chest to sleeve. Ink extending past the outer edge is trimmed in the mockup and transparent print file. A layer centred entirely off the fabric must be repositioned. Mug artwork outside its rectangular guide blocks add-to-cart.
- A request that bypasses the UI with an invalid colour, size, quantity or side is rejected with a message.

## Not in MVP
Templates and clip-art library, image editing (crop, filters), multiple print areas per side, saved designs in an account, AI generation.

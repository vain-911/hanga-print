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

## Live 3D preview

The Fabric editor owns the artwork on each face. The Three.js preview uses that same artwork for viewing and editing. Drag a design to move it along the product surface, drag bare product to orbit, and use zoom to inspect it. Resize and rotation tools act on the selected artwork. If 3D is unavailable, the customer can open the flat editor and continue the design.

The mug wraps its single print face around the cylinder. The tee maps its front and back across the torso, sleeves and collar under fixed studio lighting. Its full-screen viewer adds camera angles, a print guide, spin, background selection and a downloadable preview. The print files used for production are defined in [artwork checks and print files](03-artwork-checks-and-print-files.md).

### Worn Classic Tee preview

The Classic Tee uses a pre-shaped, hollow crew-neck garment. Its shoulders support the sleeves, the torso has a chest and back profile, and the hem hangs clear of the waist. The model carries the front and back flat-pattern coordinates used by saved artwork. Cotton and ink share the folds and contact shadows of this model under the fixed studio light.

## Saved design
A design stores per side: the Fabric canvas JSON, the exported print file key, the mockup preview key, a `hasArtwork` flag and the lowest effective DPI. It also stores the original uploads and the computed `checks` (`outOfBounds`, `lowResolution`, `minDpi`).

## Local draft recovery

1. Reuse the editable artwork JSON for each print side. Store original local image files in IndexedDB alongside the draft, with stable upload indices for duplicates and cart edits.
2. Checkpoint changes to layers and product options. Restore the draft before enabling editing. Give each product a new-design draft and each cart-item revision a separate edit draft.
3. Report local save status, preserve drafts when the network or checkout fails, and clear the matching draft after successful submission. A stale browser tab must not overwrite another tab’s newer work.
4. Verify immediate refresh, offline edits followed by reconnection, image restoration, product isolation, and successful cart save and cleanup.

Drafts belong to this browser profile. Reopening the server-rendered studio requires connectivity. Adding to cart or saving an edited cart item submits the design to the server through `POST /api/designs`.

## Validation on the server (`POST /api/designs`)
- Product exists and is active; colour is one of the product's colours; size is valid for the product (and absent for products without sizes).
- Quantity is an integer from 1 to 24; 1 or 2 sides.
- At least one side has artwork; `outOfBounds` is false; every decorated side has a PNG print file and a preview.
- Lowest DPI below 72 is rejected; below 150 sets `lowResolution`.
- Each side must exist on the product.

## Acceptance criteria
- **STUDIO-01** On tee and mug, Add text focuses the editable words immediately. Typing updates the preview. Uploading a logo selects it and places it within the default print area.
- **STUDIO-02** Placement and Undo are available beside the preview. The tee offers chest and sleeve placements, the mug offers centring and fitting. Fine-tune contains precision and layer controls, including keyboard alternatives to dragging.
- **STUDIO-03** On each tee face, a centred design follows the folds while keeping its printed proportions. The pattern stays continuous at the armhole. Check both faces against the [surface calibration tests](../tests/teeArtworkSurface.test.ts) and the [panel tests](../tests/teePanels.test.ts).
- **STUDIO-05** Inspect the tee from the front, side, back and three-quarter angles. The former shallow form and shadows from the flat-lay photo made folds appear rigid, especially on white. The worn tee must show an open neck, sleeve interiors, soft folds and a fine knit visible on zoom. Inspect white and black at phone size and compare a physical sample before approving fit for production.
- **STUDIO-04** In the live preview, move a tee layer from chest to sleeve and a mug layer across its print face. Switch to the flat editor and confirm the positions agree. Orbiting, zooming and leaving full screen preserve the design. Verify these interactions on a 3D-capable device.
- A customer can upload an image, change colour and size, add the item and see it in the cart with the correct mockup.
- Tee artwork can move from chest to sleeve. Ink extending past the outer edge is trimmed in the mockup and transparent print file. A layer centred entirely off the fabric must be repositioned. Mug artwork outside its rectangular guide blocks add-to-cart.
- A request that bypasses the UI with an invalid colour, size, quantity or side is rejected with a message.

## Not in MVP
Templates and clip-art library, image editing (crop, filters), multiple print areas per side, saved designs in an account, AI generation.

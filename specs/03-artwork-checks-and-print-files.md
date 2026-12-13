# 03 · Artwork checks and print files

**Status:** Built · **Area:** Customer + Operator · **Code:** `src/components/studio/Studio.tsx`, `src/app/api/designs/route.ts`, `src/lib/config.ts`, `src/lib/orders/queues.ts`

## Purpose
Catch unprintable artwork before the customer pays, and give partners a clean print-ready file so nobody has to rebuild the design by hand.

## Requirements
### Automatic checks (in the studio)
| Check | Rule | Result |
|---|---|---|
| Out of bounds | Tee layer centre off the garment, or mug artwork outside the print-area rectangle | Add-to-cart blocked |
| Effective DPI | For each image take the lower of horizontal and vertical pixels per printed inch, rounded to the nearest whole DPI. Use the lowest image value across decorated faces | **< 72:** blocked. **< 150:** warning, order will be flagged `LOW_RESOLUTION` |
| Empty design | No image and no text on any side | Blocked |

Thresholds come from `LOW_DPI_BLOCK = 72` and `LOW_DPI_WARN = 150` in `config.ts`.

### Export
- Per decorated side the studio exports a **transparent PNG** of the print area at `PRINT_DPI = 200`, capped at 4000 px wide to keep uploads small.
- A tee file covers the whole front or back panel including its sleeves. The job sheet carries its physical dimensions. Previously ordered chest-only print files keep their original framing.
- A **JPEG mockup preview** (0.75× scale) is exported once per side.
- Original uploaded images are stored untouched.
- All files go to private storage (see 18) and are referenced by key from the design.

### Server validation

The design endpoint checks the submitted bounds flag and per-side DPI and validates file types and sizes. Independent server measurement of the artwork geometry and image resolution remains open under HP-10 in the [development roadmap](../docs/DEVELOPMENT_ROADMAP.md).

### Operator side
- Orders with low-resolution artwork get the `LOW_RESOLUTION` flag and appear in the **Needs review** queue.
- The operator downloads print files (`HH-0001-Classic Cotton Tee-front.png`) and originals from the order page.
- The operator can **mark reviewed** (clears `LOW_RESOLUTION`, logs "OK to print without a proof") or **request a proof** (see 09).

## Acceptance criteria
- **PRINT-01** Each placement or resolution issue identifies the affected layer and face. A customer can select and fix it from either face. Shrinking or replacing a low-resolution image rechecks quality and preserves its placement.
- A 300×300 px image scaled to fill the tee front is blocked; a 1200 px image is accepted without a warning.
- An accepted order's page shows a downloadable print PNG per decorated side.
- Artwork with 72–149 DPI produces a studio warning and a flagged order.

## Known limits
Export resolution is capped at 200 DPI, which is enough for DTF/transfer work but should be confirmed with each real partner. No colour-profile handling (sRGB only). No automatic background removal.

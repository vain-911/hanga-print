# 22 · Reusable 3D product templates

**Status** · Planned for a future release

**Area** · Operator console, under Products

## Purpose

Let an operator set up a product shape once and reuse it across catalogue variants. Start with the Classic Cotton Tee. The web studio and a future mobile studio should read the same published template.

## Operator workflow

1. **Add a variant.** For another colour of the same blank, choose its published template, upload a reference photo, confirm the colour and review the preview. Reuse the garment shape, material, dimensions and print mapping.
2. **Set up a new shape.** Start a draft from front, back and side reference photos and a known physical measurement. Fit a suitable 3D model and confirm the material, printable surfaces and their dimensions. A single photo can start the draft. Unseen surfaces and physical scale need confirmation before publication.
3. **Review and publish.** Rotate the draft with test artwork on each printable surface. Inspect the flat print export alongside the 3D preview. Publish the approved version for use on catalogue products.
4. **Revise a template.** Edit a new draft version. Saved designs and placed orders retain their original template version so the operator can reproduce the approved artwork and print files.

## Acceptance criteria

- **TPL-01** An operator adds a new Classic Tee colour from a reference photo and an existing template without recreating its chest, back or sleeve print areas.
- **TPL-02** A new shape stays in draft until the operator confirms its model, physical scale and printable surfaces. Customers can select published versions only.
- **TPL-03** The review shows a line, circle and grid at a known print size. On the tee, the operator can move a mark from chest to sleeve and rotate it to inspect distortion, seam continuity and clipping. The flat export preserves the intended physical size and placement.
- **TPL-04** After version two is published, a new design can use it. Reopening a design saved with version one or retrieving an earlier order still uses version one.

## Open decision

Choose how operators obtain a model for a genuinely new shape after trialling the workflow with a second blank. Variant setup can ship using the existing Classic Tee model.

import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { ensureCartId } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";
import { fileFromForm, putFile } from "@/lib/storage";
import { newId } from "@/lib/ids";
import { LOW_DPI_BLOCK, LOW_DPI_WARN, MAX_QTY_PER_LINE } from "@/lib/config";
import type { DesignSide } from "@/db/schema";

const Body = z.object({
  productId: z.string(),
  color: z.string(),
  size: z.string().nullable(),
  quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE),
  sides: z.array(z.object({
    side: z.enum(["front", "back"]),
    hasArtwork: z.boolean(),
    minDpi: z.number().nullable(),
    canvas: z.unknown(),
  })).min(1).max(2),
  checks: z.object({ outOfBounds: z.boolean(), lowResolution: z.boolean(), minDpi: z.number().nullable() }),
});

const MB = 1024 * 1024;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const parsed = Body.safeParse(JSON.parse(String(form.get("data") || "{}")));
    if (!parsed.success) return NextResponse.json({ error: "Invalid design data." }, { status: 400 });
    const d = parsed.data;

    const product = (await db.select().from(t.products).where(eq(t.products.id, d.productId)))[0];
    if (!product || !product.active) return NextResponse.json({ error: "This product is not available." }, { status: 400 });
    if (!product.colors.some((c) => c.key === d.color)) return NextResponse.json({ error: "Choose a valid colour." }, { status: 400 });
    if (product.sizes.length ? !d.size || !product.sizes.includes(d.size) : d.size !== null) return NextResponse.json({ error: "Choose a valid size." }, { status: 400 });
    if (d.checks.outOfBounds) return NextResponse.json({ error: "Part of the design is outside the print area." }, { status: 400 });
    if (!d.sides.some((s) => s.hasArtwork)) return NextResponse.json({ error: "Add an image or text first." }, { status: 400 });

    const sides: DesignSide[] = [];
    let preview: string | null = null;
    let minDpi: number | null = null;
    for (const s of d.sides) {
      if (!product.printAreas.some((a) => a.side === s.side)) return NextResponse.json({ error: "Invalid print side." }, { status: 400 });
      if (!s.hasArtwork) { sides.push({ side: s.side, canvas: null, printFile: null, preview: null, hasArtwork: false, minDpi: null }); continue; }
      const print = await fileFromForm(form.get(`print_${s.side}`), 25 * MB);
      const prev = await fileFromForm(form.get(`preview_${s.side}`), 3 * MB);
      if (!print || print.ext !== "png" || !prev) return NextResponse.json({ error: "Print file missing. Please try again." }, { status: 400 });
      const printKey = await putFile("print", "png", print.buf);
      const prevKey = await putFile("preview", prev.ext, prev.buf);
      preview ??= prevKey;
      if (s.minDpi !== null) minDpi = minDpi === null ? s.minDpi : Math.min(minDpi, s.minDpi);
      sides.push({ side: s.side, canvas: s.canvas, printFile: printKey, preview: prevKey, hasArtwork: true, minDpi: s.minDpi });
    }
    if (minDpi !== null && minDpi < LOW_DPI_BLOCK) return NextResponse.json({ error: "Image resolution is too low to print." }, { status: 400 });

    const uploadKeys: string[] = [];
    for (let i = 0; i < 10; i++) {
      const f = await fileFromForm(form.get(`upload_${i}`), 15 * MB);
      if (!f) break;
      uploadKeys.push(await putFile("uploads", f.ext, f.buf));
    }

    const cartId = await ensureCartId();
    const session = await getCustomerSession();
    const designId = newId("dsn");
    await db.insert(t.designs).values({
      id: designId, cartId, customerId: session?.cid ?? null, productId: product.id, color: d.color, sides,
      preview: preview!, uploads: uploadKeys,
      checks: { outOfBounds: false, lowResolution: minDpi !== null && minDpi < LOW_DPI_WARN, minDpi },
    });
    await db.insert(t.cartItems).values({ id: newId("ci"), cartId, productId: product.id, designId, color: d.color, size: d.size, quantity: d.quantity });
    return NextResponse.json({ ok: true, designId });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message || "Upload failed." }, { status: 400 });
  }
}

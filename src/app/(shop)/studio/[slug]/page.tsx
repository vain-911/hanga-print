import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getProductBySlug, readCartId } from "@/lib/data";
import { Icon } from "@/components/Icon";
import Studio from "@/components/studio/Studio";

export const metadata = { title: "Design studio" };

export default async function StudioPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ color?: string; edit?: string }> }) {
  const { slug } = await params;
  const { color, edit } = await searchParams;
  const p = await getProductBySlug(slug);
  if (!p || !p.active) notFound();
  let saved;
  if (edit) {
    const cartId = await readCartId();
    if (!cartId) notFound();
    const [entry] = await db.select({ item: t.cartItems, design: t.designs }).from(t.cartItems)
      .innerJoin(t.designs, eq(t.cartItems.designId, t.designs.id))
      .where(and(eq(t.cartItems.id, edit), eq(t.cartItems.cartId, cartId), eq(t.cartItems.productId, p.id)));
    if (!entry) notFound();
    saved = {
      itemId: entry.item.id, designId: entry.design.id, color: entry.item.color, size: entry.item.size,
      quantity: entry.item.quantity, uploadCount: entry.design.uploads.length,
      sides: entry.design.sides.map(({ side, canvas }) => ({ side, canvas })),
    };
  }
  const product = { id: p.id, slug: p.slug, name: p.name, kind: p.kind, basePrice: p.basePrice, colors: p.colors, sizes: p.sizes, printAreas: p.printAreas, leadTime: p.leadTime };
  return (
    <div className="container-x py-5 md:py-7">
      <Link href="/#products" className="inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
        <Icon name="arrow_back" size={16} /> Back to products
      </Link>
      <header className="mb-4 mt-2 space-y-2">
        <h1 className="h-display">Design your {p.kind === "tee" ? "T-shirt" : "mug"}</h1>

      </header>
      <Studio key={`${p.id}/${saved?.designId ?? "new"}`} product={product} initialColor={color} saved={saved} />
    </div>
  );
}

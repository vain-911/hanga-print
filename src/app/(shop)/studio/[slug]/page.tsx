import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/data";
import Studio from "@/components/studio/Studio";

export const metadata = { title: "Design studio" };

export default async function StudioPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ color?: string }> }) {
  const { slug } = await params;
  const { color } = await searchParams;
  const p = await getProductBySlug(slug);
  if (!p || !p.active) notFound();
  const product = { id: p.id, slug: p.slug, name: p.name, kind: p.kind, basePrice: p.basePrice, colors: p.colors, sizes: p.sizes, printAreas: p.printAreas, leadTime: p.leadTime };
  return (
    <div className="container-x py-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Link href={`/products/${p.slug}`} className="text-sm text-slate hover:text-ink">← {p.name}</Link>
          <h1 className="h-section">Design studio</h1>
        </div>
      </div>
      <Studio product={product} initialColor={color} />
    </div>
  );
}

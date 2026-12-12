import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { listProducts } from "@/lib/data";
import { rwf } from "@/lib/format";
import { Icon } from "@/components/Icon";

// Give the repaired front photos a fresh URL in the Next image cache.
function galleryImage(path: string) {
  return path.startsWith("/mockups/tee-front-") ? `${path}?v=2` : path;
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const products = await listProducts();
  const p = products.find(product => product.slug === slug);
  if (!p) notFound();
  const similar = products.filter(product => product.id !== p.id)
    .sort((a, b) => Number(b.kind === p.kind) - Number(a.kind === p.kind))
    .slice(0, 3);
  const extra = p.printAreas.filter((a) => a.extraFee > 0);
  return (
    <div className="container-x py-8">
      <div className="grid items-start gap-8 md:grid-cols-2">
        <div className="grid gap-3">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
            <Image src={galleryImage(p.image)} alt={p.name} fill priority sizes="(max-width: 768px) 100vw, 560px" className="object-cover" />
          </div>
          <div className="grid grid-cols-5 gap-2">
            {p.colors.map((c) => (
              <Link key={c.key} href={`/studio/${p.slug}?color=${c.key}`} className="relative aspect-square overflow-hidden rounded-xl border border-line bg-surface" aria-label={`Design on ${c.name}`}>
                <Image src={galleryImage(`${p.printAreas[0].mockup}-${c.key}.webp`)} alt="" fill sizes="120px" className="object-cover" />
              </Link>
            ))}
          </div>
        </div>
        <div>
          <Link href="/#products" className="text-sm text-slate hover:text-ink">← All products</Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{p.name}</h1>
          <p className="mt-1 text-slate">{p.tagline}</p>
          <p className="tabular mt-4 text-2xl font-bold">{rwf(p.basePrice)} <span className="text-sm font-normal text-slate">incl. {p.printAreas[0].label.toLowerCase()} print</span></p>
          {extra.map((a) => <p key={a.side} className="text-sm text-slate">+ {rwf(a.extraFee)} for a {a.label.toLowerCase()} print</p>)}

          <div className="mt-6 space-y-4">
            <div>
              <p className="label">Colours</p>
              <div className="flex flex-wrap gap-2">
                {p.colors.map((c) => (
                  <span key={c.key} className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm">
                    <span className="h-4 w-4 rounded-full border border-black/10" style={{ background: c.hex }} />{c.name}
                  </span>
                ))}
              </div>
            </div>
            {p.sizes.length > 0 && (
              <div>
                <p className="label">Sizes</p>
                <p className="text-sm text-slate">{p.sizes.join(" · ")} — choose in the studio</p>
              </div>
            )}
          </div>

          <Link href={`/studio/${p.slug}`} className="btn-primary mt-6 w-full px-5 py-3 text-base sm:w-auto"><Icon name="brush" /> Customize this {p.kind === "mug" ? "mug" : "tee"}</Link>

          <div className="card mt-8 divide-y divide-line text-sm">
            <p className="flex gap-3 p-4"><Icon name="schedule" className="text-primary" /> <span><b>Ready in {p.leadTime}</b> after payment.</span></p>
            <p className="flex gap-3 p-4"><Icon name="straighten" className="text-primary" /> <span>Print area: {p.kind === "tee" ? "Front and back, including both sleeves" : p.printAreas.map((a) => `${a.label} ${a.widthCm}×${a.heightCm} cm`).join(" · ")}</span></p>
            <p className="flex gap-3 p-4"><Icon name="verified" className="text-primary" /> <span>Every order is quality-checked before dispatch. If it arrives wrong or damaged, we fix it.</span></p>
          </div>
          <p className="mt-6 text-sm leading-relaxed text-slate">{p.description}</p>
        </div>
      </div>
      {similar.length > 0 && (
        <section aria-labelledby="similar-products" className="mt-10 border-t border-line pb-4 pt-8 sm:mt-14">
          <h2 id="similar-products" className="text-2xl font-semibold tracking-tight">Similar products</h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {similar.map(product => (
              <li key={product.id}>
                <Link href={`/products/${product.slug}`} className="group flex h-full items-center gap-4 rounded-xl bg-surface p-3 hover:bg-primary-container">
                  <Image src={galleryImage(product.image)} alt="" width={96} height={96} className="aspect-square w-20 flex-none rounded-lg object-cover sm:w-24" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold group-hover:underline">{product.name}</h3>
                    <p className="mt-1 text-sm text-slate">{product.tagline}</p>
                    <p className="tabular mt-2 text-sm font-semibold">{rwf(product.basePrice)}</p>
                  </div>
                  <Icon name="chevron_right" size={18} className="shrink-0 text-primary" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/data";
import { rwf } from "@/lib/format";
import { Icon } from "@/components/Icon";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p || !p.active) notFound();
  const extra = p.printAreas.filter((a) => a.extraFee > 0);
  return (
    <div className="container-x grid gap-8 py-8 md:grid-cols-2">
      <div className="grid gap-3">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-white">
          <Image src={p.image} alt={p.name} fill priority sizes="(max-width: 768px) 100vw, 560px" className="object-cover" />
        </div>
        <div className="grid grid-cols-5 gap-2">
          {p.colors.map((c) => (
            <Link key={c.key} href={`/studio/${p.slug}?color=${c.key}`} className="relative aspect-square overflow-hidden rounded-xl border border-line bg-white" aria-label={`Design on ${c.name}`}>
              <Image src={`${p.printAreas[0].mockup}-${c.key}.webp`} alt="" fill sizes="120px" className="object-cover" />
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
                <span key={c.key} className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-sm">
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
          <p className="flex gap-3 p-4"><Icon name="straighten" className="text-primary" /> <span>Print area: {p.printAreas.map((a) => `${a.label} ${a.widthCm}×${a.heightCm} cm`).join(" · ")}</span></p>
          <p className="flex gap-3 p-4"><Icon name="verified" className="text-primary" /> <span>Every order is quality-checked before dispatch. If it arrives wrong or damaged, we fix it.</span></p>
        </div>
        <p className="mt-6 text-sm leading-relaxed text-slate">{p.description}</p>
      </div>
    </div>
  );
}

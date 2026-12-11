import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/db/schema";
import { rwf } from "@/lib/format";

export function ProductCard({ p }: { p: Product }) {
  return (
    <Link href={`/products/${p.slug}`} className="card group overflow-hidden transition hover:shadow-lg hover:shadow-primary/5">
      <div className="relative aspect-square bg-ivory">
        <Image src={p.image} alt={p.name} fill sizes="(max-width: 640px) 100vw, 400px" className="object-cover transition group-hover:scale-[1.02]" />
        <span className="badge-info absolute left-3 top-3">{p.leadTime.split(" in ")[0]}</span>
      </div>
      <div className="flex items-end justify-between gap-3 p-4">
        <div>
          <h3 className="font-semibold">{p.name}</h3>
          <p className="text-sm text-slate">{p.tagline}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate">from</p>
          <p className="tabular font-bold">{rwf(p.basePrice)}</p>
        </div>
      </div>
    </Link>
  );
}

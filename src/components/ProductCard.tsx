import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/db/schema";
import { rwf } from "@/lib/format";

export function ProductCard({ p }: { p: Product }) {
  const image = p.id === "prd_tee" ? "/img/tee.webp" : p.id === "prd_mug" ? "/img/mug.webp" : p.image;
  return (
    <article className="grid overflow-hidden rounded-[12px] bg-surface lg:grid-cols-[39fr_61fr]">
      <div className="relative h-[178px] bg-stock lg:h-auto lg:min-h-[207px]">
        <Image src={image} alt={p.name} fill sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 245px" className="object-cover" />
      </div>
      <div className="flex flex-col items-start justify-center gap-2 px-[18px] py-4 lg:p-6">
        <h3 className="text-[22px] font-semibold leading-tight">{p.name}</h3>
        <p className="tabular text-[17px] font-semibold text-primary">{p.printAreas.some((area) => area.extraFee > 0) && "From "}{rwf(p.basePrice)}</p>
        <p className="text-sm text-slate">{p.leadTime}</p>
        <Link href={`/products/${p.slug}`} className="btn-ghost mt-0.5">Design {p.kind === "tee" ? "a T-shirt" : "a mug"}</Link>
      </div>
    </article>
  );
}

import Link from "next/link";
import { BRAND } from "@/lib/config";
export function Logo({ href = "/", sub, inverse = false }: { href?: string; sub?: string; inverse?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2" aria-label={`${BRAND.name} home`}>
      <span className={`grid h-9 w-9 place-items-center rounded-xl text-[22px] font-bold ${inverse ? "bg-on-deep text-deep" : "bg-primary-button text-white"}`}>H</span>
      <span className="leading-tight">
        <span className="block text-[22px] font-bold tracking-tight">{BRAND.name}</span>
        {sub && <span className="block text-[11px] font-medium text-slate">{sub}</span>}
      </span>
    </Link>
  );
}

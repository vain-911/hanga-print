import Link from "next/link";
import { BRAND } from "@/lib/config";
export function Logo({ href = "/", sub }: { href?: string; sub?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2" aria-label={`${BRAND.name} home`}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary font-brush text-xl text-white">H</span>
      <span className="leading-tight">
        <span className="block text-base font-bold tracking-tight">{BRAND.name}</span>
        {sub && <span className="block text-[11px] font-medium text-slate">{sub}</span>}
      </span>
    </Link>
  );
}

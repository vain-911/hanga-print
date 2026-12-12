"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";
export function NavLink({ href, icon, label }: { href: string; icon: string; label: string }) {
  const path = usePathname();
  const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={`flex shrink-0 items-center gap-2.5 rounded-xl min-h-[46px] px-3 py-2 text-[15px] font-medium ${active ? "bg-deep text-white" : "text-on-deep hover:bg-white/10 hover:text-white"}`}>
      <Icon name={icon} size={18} /> {label}
    </Link>
  );
}

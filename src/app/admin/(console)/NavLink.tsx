"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";
export function NavLink({ href, icon, label }: { href: string; icon: string; label: string }) {
  const path = usePathname();
  const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
  return (
    <Link href={href} className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium ${active ? "bg-primary-container text-primary" : "text-slate hover:bg-ivory hover:text-ink"}`}>
      <Icon name={icon} size={18} /> {label}
    </Link>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";
import { secondaryNavigation } from "./navigation";

export function NavLink({ href, icon, label, tab = false }: { href: string; icon: string; label: string; tab?: boolean }) {
  const path = usePathname();
  const within = (section: string) => path === section || path.startsWith(section + "/");
  const active = href === "/admin" ? path === href : within(href) ||
    (href === "/admin/more" && secondaryNavigation.some(([section]) => within(section)));
  if (tab) {
    return (
      <Link href={href} aria-current={path === href ? "page" : active ? "location" : undefined}
        className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-center text-xs leading-tight hover:bg-ivory ${active ? "font-semibold text-primary" : "font-medium text-slate"}`}>
        <span className={`grid h-7 w-12 place-items-center rounded-full ${active ? "bg-primary-container text-primary-on" : ""}`}><Icon name={icon} size={20} /></span>
        {label}
      </Link>
    );
  }
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={`flex shrink-0 items-center gap-2.5 rounded-xl min-h-[46px] px-3 py-2 text-[15px] font-medium ${active ? "bg-deep text-white" : "text-on-deep hover:bg-white/10 hover:text-white"}`}>
      <Icon name={icon} size={18} /> {label}
    </Link>
  );
}

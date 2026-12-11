import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { Icon } from "@/components/Icon";
import { logout } from "../login/actions";
import { NavLink } from "./NavLink";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Console", template: "%s · HangaPrint Console" }, robots: { index: false } };

const NAV = [
  ["/admin", "space_dashboard", "Overview"],
  ["/admin/orders", "receipt_long", "Orders"],
  ["/admin/quotes", "request_quote", "Group quotes"],
  ["/admin/partners", "handshake", "Partners"],
  ["/admin/products", "checkroom", "Products & prices"],
  ["/admin/settings", "settings", "Settings"],
] as const;

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const s = await requireAdmin();
  return (
    <div className="min-h-dvh bg-[#F6F6FA] md:grid md:grid-cols-[230px_1fr]">
      <aside className="border-b border-line bg-white md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-2 p-4">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary font-brush text-xl text-white">H</span>
            <span className="leading-tight"><span className="block font-bold">HangaPrint</span><span className="text-[11px] text-slate">Operations</span></span>
          </Link>
          <Link href="/" target="_blank" className="text-xs text-slate hover:text-ink md:hidden">Shop ↗</Link>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0" aria-label="Console">
          {NAV.map(([href, icon, label]) => <NavLink key={href} href={href} icon={icon} label={label} />)}
        </nav>
        <div className="hidden p-4 text-xs text-slate md:absolute md:bottom-0 md:block">
          <p className="truncate">{s.email}</p>
          <div className="mt-2 flex gap-3">
            <Link href="/" target="_blank" className="hover:text-ink">View shop ↗</Link>
            <form action={logout}><button className="hover:text-ink"><Icon name="logout" size={14} /> Sign out</button></form>
          </div>
        </div>
      </aside>
      <main className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}

import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { logout } from "../login/actions";
import { NavLink } from "./NavLink";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Console", template: "%s · HangaPrint Console" }, robots: { index: false } };

const NAV = [
  ["/admin", "space_dashboard", "Overview"],
  ["/admin/orders", "receipt_long", "Production"],
  ["/admin/partners", "handshake", "Print partners"],
  ["/admin/quotes", "request_quote", "Group quotes"],
  ["/admin/products", "checkroom", "Products & prices"],
  ["/admin/settings", "settings", "Settings"],
] as const;

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const s = await requireAdmin();
  return (
    <div className="min-h-dvh bg-ivory md:grid md:grid-cols-[218px_minmax(0,1fr)] xl:grid-cols-[242px_minmax(0,1fr)]">
      <aside className="bg-night text-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <div className="flex items-center justify-between gap-2 px-[18px] py-5 md:py-[30px]">
          <Logo href="/admin" inverse />
          <form action={logout} className="md:hidden"><button className="py-2 text-sm text-on-deep">Sign out</button></form>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-[18px] pb-3 md:flex-col md:gap-1.5" aria-label="Console">
          {NAV.map(([href, icon, label]) => <NavLink key={href} href={href} icon={icon} label={label} />)}
        </nav>
        <div className="mt-auto hidden p-[18px] text-xs text-on-deep md:block">
          <p className="truncate">{s.email}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/" target="_blank" className="hover:text-white">View shop ↗</Link>
            <form action={logout}><button className="hover:text-white"><Icon name="logout" size={14} /> Sign out</button></form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-[66px] items-center justify-between gap-4 bg-surface px-5 lg:px-9">
          <p className="text-[17px] font-semibold">Print operations</p>
          <p className="flex items-center gap-2 text-sm font-medium text-slate">Staff workspace <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-primary-container text-xs font-bold text-primary-on">HP</span></p>
        </header>
        <main className="min-w-0 p-5 lg:px-9 lg:py-[30px]">{children}</main>
      </div>
    </div>
  );
}

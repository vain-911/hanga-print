import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { logout } from "../login/actions";
import { NavLink } from "./NavLink";
import { primaryNavigation, secondaryNavigation } from "./navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Console", template: "%s · HangaPrint Console" }, robots: { index: false } };

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const s = await requireAdmin();
  return (
    <div className="min-h-dvh bg-ivory pb-[calc(66px_+_env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[218px_minmax(0,1fr)] lg:pb-0 xl:grid-cols-[242px_minmax(0,1fr)]">
      <a href="#console-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-50 focus:bg-surface focus:p-3">Skip to content</a>
      <aside className="hidden bg-night text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
        <div className="px-[18px] py-[30px]">
          <Logo href="/admin" inverse />
        </div>
        <nav className="flex flex-col gap-1.5 px-[18px] pb-3" aria-label="Console">
          {[...primaryNavigation, ...secondaryNavigation].map(([href, icon, label]) => <NavLink key={href} href={href} icon={icon} label={label} />)}
        </nav>
        <div className="mt-auto p-[18px] text-xs text-on-deep">
          <p className="truncate">{s.email}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/" target="_blank" className="hover:text-white">View shop ↗</Link>
            <form action={logout}><button className="hover:text-white"><Icon name="logout" size={14} /> Sign out</button></form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex min-h-[58px] items-center justify-between gap-3 border-b border-line bg-surface px-4 lg:static lg:min-h-[66px] lg:px-7 xl:px-9">
          <div className="lg:hidden"><Logo href="/admin" /></div>
          <p className="hidden text-[17px] font-semibold lg:block">Print operations</p>
          <p className="text-right text-sm font-medium text-slate">Staff workspace</p>
        </header>
        <main id="console-main" tabIndex={-1} className="mx-auto min-w-0 max-w-[1600px] scroll-mt-16 p-4 sm:p-6 lg:px-7 lg:py-[30px] xl:px-9">{children}</main>
      </div>
      <nav aria-label="Mobile console" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid h-[65px] max-w-lg grid-cols-4 items-center gap-1 px-3">
          {primaryNavigation.map(([href, icon, label]) => <NavLink key={href} href={href} icon={icon} label={href === "/admin/partners" ? "Partners" : label} tab />)}
          <NavLink href="/admin/more" icon="menu" label="More" tab />
        </div>
      </nav>
    </div>
  );
}

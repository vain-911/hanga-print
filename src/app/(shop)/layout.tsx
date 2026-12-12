import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MobileBottomNav } from "@/components/shop/MobileBottomNav";
import { Icon } from "@/components/Icon";
import { cartCount } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const navigation = [
  ["/#products", "Shop"],
  ["/bulk", "Group orders"],
  ["/account?mode=orders", "Track order"],
  ["/account", "Account"],
] as const;

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [count, session] = await Promise.all([cartCount(), getCustomerSession()]);
  const links = session ? navigation.filter(([, label]) => label !== "Track order") : navigation;
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(68px+env(safe-area-inset-bottom))] md:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
      <header className="relative z-30 bg-surface">
        <div className="container-x flex h-[62px] items-center justify-between gap-4 md:h-[72px]">
          <Logo />
          <div className="flex items-center gap-4">
            <nav className="hidden items-center gap-4 text-[15px] lg:gap-8 font-medium md:flex" aria-label="Main">
              {links.map(([href, label]) => <Link key={href} href={href} className="hover:text-primary">{label}</Link>)}
              <details className="relative">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-xl hover:text-primary [&::-webkit-details-marker]:hidden">
                  More <Icon name="chevron_right" size={14} className="rotate-90" />
                </summary>
                <div className="absolute right-0 top-full z-40 grid w-52 rounded-2xl border border-line bg-surface p-2 shadow-lg">
                  <Link href="/help" className="rounded-xl px-2 py-3 hover:bg-ivory hover:text-primary">Help &amp; support</Link>
                  <ThemeToggle />
                </div>
              </details>
            </nav>
            <Link href="/cart" className="relative hidden h-11 w-11 place-items-center rounded-xl hover:bg-ivory md:grid" aria-label={`Cart, ${count} items`}>
              <Icon name="shopping_bag" size={21} />
              {count > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-primary-button px-1 text-[11px] font-bold text-white">{count}</span>}
            </Link>
            <details className="group md:hidden">
              <summary aria-label="Menu" className="grid h-11 w-9 cursor-pointer list-none place-items-center rounded-xl hover:bg-ivory [&::-webkit-details-marker]:hidden">
                <Icon name="menu" size={22} />
              </summary>
              <nav className="absolute inset-x-0 top-full z-40 grid border-t border-line bg-surface px-5 py-3 shadow-lg" aria-label="Mobile menu">
                <Link href="/bulk" className="py-3 font-medium hover:text-primary">Group orders</Link>
                <Link href="/help" className="py-3 font-medium hover:text-primary">Help &amp; support</Link>
                <ThemeToggle />
              </nav>
            </details>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="border-t border-line bg-surface">
        <div className="container-x grid grid-cols-2 gap-x-5 gap-y-7 py-8 md:grid-cols-[2fr_1fr_1fr] md:py-12">
          <div className="col-span-2 md:col-span-1">
            <Logo />
            <p className="mt-3 max-w-[36ch] text-sm leading-relaxed text-slate">Design your own T-shirts and mugs. Printed locally for pickup or delivery in Kigali.</p>
          </div>
          {[
            { title: "Shop", links: [["All products", "/#products"], ["Group orders", "/bulk"]] },
            { title: "Customer care", links: [["Track an order", "/account?mode=orders"], ["Help & support", "/help"], ["Quality & policies", "/help#policies"]] },
          ].map(({ title, links: footerLinks }) => (
            <nav key={title} aria-label={`Footer ${title}`}>
              <h2 className="mb-2 font-semibold">{title}</h2>
              <ul className="text-sm text-slate">
                {footerLinks.filter(([, href]) => !session || href !== "/account?mode=orders").map(([label, href]) => (
                  <li key={href}><Link href={href} className="inline-flex min-h-11 items-center hover:text-primary hover:underline">{label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </footer>
      <Suspense>
        <MobileBottomNav cartCount={count} signedIn={!!session} />
      </Suspense>
    </div>
  );
}

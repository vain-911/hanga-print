import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { cartCount } from "@/lib/data";
import { BRAND } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const count = await cartCount();
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="container-x flex h-16 items-center justify-between gap-4">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate md:flex" aria-label="Main">
            <Link href="/#products" className="hover:text-ink">Products</Link>
            <Link href="/bulk" className="hover:text-ink">Group orders</Link>
            <Link href="/account" className="hover:text-ink">Track order</Link>
            <Link href="/help" className="hover:text-ink">Help</Link>
          </nav>
          <div className="flex items-center gap-1">
            <Link href="/account" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-ivory md:hidden" aria-label="My orders"><Icon name="receipt_long" /></Link>
            <Link href="/cart" className="relative grid h-10 w-10 place-items-center rounded-xl hover:bg-ivory" aria-label={`Cart, ${count} items`}>
              <Icon name="shopping_bag" />
              {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-on">{count}</span>}
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-16 border-t border-line bg-white">
        <div className="container-x grid gap-8 py-10 text-sm text-slate sm:grid-cols-3">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs">{BRAND.tagline}</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-ink">Shop</p>
            <p><Link href="/#products" className="hover:text-ink">Products</Link></p>
            <p><Link href="/bulk" className="hover:text-ink">Group & business orders</Link></p>
            <p><Link href="/account" className="hover:text-ink">Track my order</Link></p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-ink">Help</p>
            <p><Link href="/help" className="hover:text-ink">FAQ & quality promise</Link></p>
            <p><Link href="/help#policies" className="hover:text-ink">Delivery, refunds & privacy</Link></p>
            <p>WhatsApp: {BRAND.supportPhone}</p>
          </div>
        </div>
        <p className="container-x pb-8 text-xs text-slate">© {new Date().getFullYear()} {BRAND.name} · Kigali, Rwanda · Prices in RWF</p>
      </footer>
    </div>
  );
}

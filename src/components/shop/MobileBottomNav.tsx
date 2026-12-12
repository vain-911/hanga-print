"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "@/components/Icon";

const destinations = [
  { id: "shop", href: "/#products", label: "Shop", icon: "checkroom" },
  { id: "track", href: "/account?mode=orders", label: "Track order", icon: "inventory_2" },
  { id: "cart", href: "/cart", label: "Cart", icon: "shopping_bag" },
  { id: "account", href: "/account", label: "Account", icon: "person" },
] as const;

export function MobileBottomNav({ cartCount, signedIn }: { cartCount: number; signedIn: boolean }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const links = signedIn ? destinations.filter(({ id }) => id !== "track") : destinations;

  let active: (typeof destinations)[number]["id"] | undefined;
  if (pathname === "/cart" || pathname === "/checkout" || pathname.startsWith("/pay/")) {
    active = "cart";
  } else if (pathname.startsWith("/orders/") || (pathname === "/account" && search.get("mode") === "orders")) {
    active = signedIn ? "account" : "track";
  } else if (pathname === "/account") {
    active = "account";
  } else if (pathname === "/" || pathname.startsWith("/products/") || pathname.startsWith("/studio/")) {
    active = "shop";
  }

  return (
    <nav aria-label="Mobile bottom navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-18px_rgb(0_0_0/0.4)] md:hidden">
      <ul className={`mx-auto grid h-[67px] max-w-lg items-center gap-1 px-3 ${signedIn ? "grid-cols-3" : "grid-cols-4"}`}>
        {links.map(({ id, href, label, icon }) => {
          const selected = active === id;
          return (
            <li key={id} className="min-w-0">
              <Link href={href} aria-current={selected ? "location" : undefined}
                aria-label={id === "cart" && cartCount > 0 ? `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}` : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-center text-xs leading-tight transition-colors hover:bg-ivory ${selected ? "font-semibold text-primary" : "font-medium text-slate"}`}>
                <span className={`relative grid h-7 w-12 place-items-center rounded-full ${selected ? "bg-primary-container text-primary-on" : ""}`}>
                  <Icon name={icon} size={21} />
                  {id === "cart" && cartCount > 0 && (
                    <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary-button px-1 text-[10px] font-semibold text-white">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

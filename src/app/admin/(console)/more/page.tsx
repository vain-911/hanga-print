import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin";
import { logout } from "../../login/actions";
import { secondaryNavigation } from "../navigation";

export const metadata = { title: "More" };

export default async function MorePage() {
  const session = await requireAdmin();
  return (
    <div className="max-w-xl space-y-5">
      <PageTitle title="More" />
      <nav aria-label="Workspace tools" className="card divide-y divide-line">
        {secondaryNavigation.map(([href, icon, label]) => (
          <Link key={href} href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-ivory">
            <Icon name={icon} size={20} className="text-primary" /> {label}
            <Icon name="chevron_right" size={16} className="ml-auto text-slate" />
          </Link>
        ))}
        <Link href="/" className="flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-ivory">
          <Icon name="shopping_bag" size={20} className="text-primary" /> View shop
          <Icon name="chevron_right" size={16} className="ml-auto text-slate" />
        </Link>
      </nav>
      <section className="card space-y-3 p-4" aria-labelledby="operator-title">
        <div>
          <h2 id="operator-title" className="font-semibold">Signed in as</h2>
          <p className="break-all text-sm text-slate">{session.email}</p>
        </div>
        <ThemeToggle />
        <form action={logout}><button className="btn-ghost w-full">Sign out</button></form>
      </section>
    </div>
  );
}

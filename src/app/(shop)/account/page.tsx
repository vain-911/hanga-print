import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getCustomerSession } from "@/lib/session";
import { customerStatus } from "@/lib/orders/state";
import { dateOnly, orderNo, rwf } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { Icon } from "@/components/Icon";
import { SignIn } from "./SignIn";
import { ProfileForm } from "./ProfileForm";

export const metadata = { title: "Customer account", robots: { index: false } };

type AccountQuery = { mode?: string; status?: string; setup?: string };

const badgeClass = { neutral: "badge-neutral", info: "badge-info", warn: "badge-warn", success: "badge-success", danger: "badge-danger" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<AccountQuery> }) {
  const [session, params] = await Promise.all([getCustomerSession(), searchParams]);
  const lookup = params.mode === "orders";
  const setup = params.setup === "1";
  const [customer] = session ? await db.select({
    id: t.customers.id,
    name: t.customers.name,
    phone: t.customers.phone,
    accountCreatedAt: t.customers.accountCreatedAt,
  }).from(t.customers).where(and(eq(t.customers.id, session.cid), eq(t.customers.phone, session.phone))).limit(1) : [];

  if (!customer) {
    return (
      <div className="customer-flow max-w-[660px]">
        <header className="mb-6 space-y-3">
          <h1 className="h-display">{lookup ? "Find your orders" : setup ? "Create your HangaPrint account" : "Your HangaPrint account"}</h1>
          <p className="max-w-[52ch] text-slate">
            {lookup ? "Verify the phone number you used at checkout to see your orders." : setup ? "Verify your mobile number to continue." : "Use your mobile number to sign in."}
          </p>
        </header>
        <section className="card p-5 sm:p-6" aria-labelledby="phone-verification-title">
          <h2 id="phone-verification-title" className="mb-4 text-[22px] font-semibold">Verify your phone</h2>
          <SignIn />
        </section>
        {!lookup && !setup && <Link href="/account?setup=1" className="mt-5 inline-block text-sm font-semibold text-primary hover:underline">Create an account</Link>}
        <p className="mt-5 text-sm text-slate">You can shop as a guest and track an order with the private link in your SMS.</p>
        <Link href={lookup ? "/account" : "/#products"} className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
          {lookup ? "Go to customer account" : "Continue shopping"}
        </Link>
      </div>
    );
  }

  const account = customer.accountCreatedAt !== null;
  const phone = displayPhone(customer.phone);
  if (setup && !account) {
    return (
      <div className="customer-flow max-w-[660px]">
        <header className="mb-6 space-y-3">
          <h1 className="h-display">Finish setting up your account</h1>
          <p className="text-slate">Add your name to make future checkouts quicker. Your orders are linked to {phone}.</p>
        </header>
        <section className="card p-5 sm:p-6" aria-labelledby="activate-title">
          <h2 id="activate-title" className="mb-4 text-xl font-semibold">Your details</h2>
          <ProfileForm name={customer.name} creating />
          <Link href="/account?mode=orders" className="btn mt-3 w-full text-primary hover:bg-ivory">Continue without an account</Link>
        </section>
      </div>
    );
  }

  const orders = (await db.select({
    id: t.orders.id, number: t.orders.number, status: t.orders.status, proofStatus: t.orders.proofStatus,
    createdAt: t.orders.createdAt, fulfillment: t.orders.fulfillment, total: t.orders.total,
  }).from(t.orders).where(eq(t.orders.customerId, customer.id)).orderBy(desc(t.orders.createdAt), desc(t.orders.number))).map((order) => ({
    ...order, closed: order.status === "COMPLETED" || order.status === "CANCELLED",
  }));
  const filter = params.status === "active" || params.status === "past" ? params.status : "all";
  const active = orders.filter((order) => !order.closed);
  const past = orders.filter((order) => order.closed);
  const visible = filter === "active" ? active : filter === "past" ? past : orders;
  const orderView = lookup ? "/account?mode=orders" : "/account";
  const filters = [
    ["all", "All orders", orders.length],
    ["active", "In progress", active.length],
    ["past", "Past orders", past.length],
  ] as const;
  const featured = active.find((order) => order.status === "PENDING_PAYMENT" || order.proofStatus === "REQUESTED") ?? active[0];
  const featuredAction = featured ? getOrderAction(featured) : null;

  return (
    <div className="customer-flow space-y-6 md:space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <h1 className="h-display">{account ? "Your account" : "My orders"}</h1>
          <p className="break-words text-slate">{account ? `Welcome back, ${customer.name}.` : "Orders linked to your verified mobile number."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`${orderView}#account-orders`} className="btn-ghost">
            <Icon name="inventory_2" size={17} /> Track order
          </Link>
          {orders.length > 0 && <Link href="/#products" className="btn-primary">Start designing</Link>}
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
        <div className="min-w-0 space-y-5">
          {featured && featuredAction && (
            <section className="rounded-2xl bg-deep p-5 text-white sm:p-6" aria-labelledby="current-order-title">
              <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-4">
                <div>
                  <h2 id="current-order-title" className="text-[26px] font-bold leading-tight sm:text-[32px]">{featuredAction.title}</h2>
                  <p className="mt-2 text-sm text-on-deep">
                    {orderNo(featured.number)} · {featured.fulfillment === "PICKUP" ? "Pickup" : "Kigali delivery"} · {rwf(featured.total)}
                  </p>
                </div>
                <Link href={featuredAction.href} className="btn bg-white text-deep hover:bg-on-deep">
                  {featuredAction.label} <Icon name="chevron_right" size={17} />
                </Link>
              </div>
            </section>
          )}

          <section id="account-orders" tabIndex={-1} className="card scroll-mt-4" aria-labelledby="orders-title">
            <div className="space-y-4 p-5 sm:px-6">
              <h2 id="orders-title" className="text-2xl font-bold tracking-tight">Order history</h2>
              {orders.length > 0 && <nav className="flex flex-wrap gap-2" aria-label="Order filters">
                {filters.map(([value, label, count]) => {
                  const selected = filter === value;
                  const search = new URLSearchParams();
                  if (lookup) search.set("mode", "orders");
                  if (value !== "all") search.set("status", value);
                  const href = search.size ? `/account?${search}` : orderView;
                  return <Link key={value} href={href} scroll={false} aria-current={selected ? "page" : undefined} className={`btn min-h-11 border px-3 py-2 text-sm ${selected ? "border-primary-container bg-primary-container text-primary-on" : "border-line text-slate hover:text-primary"}`}>
                    {label} <span className="tabular">{count}</span>
                  </Link>;
                })}
              </nav>}
            </div>
            {visible.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {visible.map((order) => {
                  const status = customerStatus(order);
                  const collected = order.status === "COMPLETED" && order.fulfillment === "PICKUP";
                  return (
                    <li key={order.id}>
                      <Link href={`/orders/${order.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-4 hover:bg-ivory sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto_auto] sm:px-6">
                        <div>
                          <p className="font-semibold text-primary">{orderNo(order.number)}</p>
                          <p className="text-sm text-slate">{dateOnly(order.createdAt)} · {order.fulfillment === "PICKUP" ? "Pickup" : "Kigali delivery"}</p>
                        </div>
                        <div className="col-start-1 row-start-2 sm:col-start-2 sm:row-start-1">
                          <span className={badgeClass[status.tone]}>{collected ? "Collected" : status.label}</span>
                        </div>
                        <span className="tabular col-start-2 row-start-2 text-right text-sm font-semibold sm:col-start-3 sm:row-start-1">{rwf(order.total)}</span>
                        <Icon name="chevron_right" size={16} className="col-start-2 row-start-1 justify-self-end text-slate sm:col-start-4" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="border-t border-line px-5 py-6 sm:px-6">
                {orders.length ? (
                  <p className="text-slate">{filter === "active" ? "You have no orders in progress." : "You have no completed or cancelled orders yet."}</p>
                ) : (
                  <>
                    <h3 className="text-xl font-semibold">Your orders will appear here</h3>
                    <p className="mt-1 text-slate">Choose a T-shirt or mug to start your first print.</p>
                    <Link href="/#products" className="btn-primary mt-4">Start designing</Link>
                  </>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="card divide-y divide-line">
          <section className="space-y-4 p-5 sm:p-6" aria-labelledby="profile-title">
            <h2 id="profile-title" className="text-xl font-bold">{account ? "Profile" : "Signed in"}</h2>
            <div className="flex items-center gap-3">
              <Icon name="smartphone" size={22} className="text-primary" />
              <div>
                <p className="text-sm text-slate">Verified mobile number</p>
                <p className="tabular font-semibold">{phone}</p>
              </div>
            </div>
            {account && <div className="border-t border-line pt-4"><ProfileForm name={customer.name} /></div>}
            <form action="/api/logout" method="post">
              <button className="btn-ghost">Sign out</button>
            </form>
          </section>
          <section className="p-5 sm:p-6" aria-labelledby="account-help-title">
            <h2 id="account-help-title" className="text-lg font-semibold">Need a hand?</h2>
            <Link href="/help" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Help &amp; support <Icon name="chevron_right" size={16} />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

function getOrderAction(order: { id: string; status: string; proofStatus: string }) {
  if (order.status === "PENDING_PAYMENT") {
    return { title: "Awaiting payment", label: "Continue to payment", href: `/pay/${order.id}` };
  }
  if (order.proofStatus === "REQUESTED") {
    return { title: "Your proof is ready to review", label: "Review proof", href: `/orders/${order.id}#order-proof` };
  }
  return { title: customerStatus(order).label, label: "View order", href: `/orders/${order.id}` };
}

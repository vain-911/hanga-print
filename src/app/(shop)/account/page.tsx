import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getCustomerSession } from "@/lib/session";
import { customerStatus } from "@/lib/orders/state";
import { dateOnly, orderNo, rwf } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { SignIn } from "./SignIn";

export const metadata = { title: "My orders" };

export default async function AccountPage() {
  const s = await getCustomerSession();
  if (!s) {
    return (
      <div className="container-x max-w-md py-12">
        <h1 className="h-section">Track your orders</h1>
        <p className="mb-6 mt-2 text-slate">Enter the phone number you ordered with. We’ll text you a code.</p>
        <div className="card p-5"><SignIn /></div>
        <p className="mt-4 text-sm text-slate">Tip: the SMS we send after payment also has a direct tracking link.</p>
      </div>
    );
  }
  const orders = await db.select().from(t.orders).where(eq(t.orders.customerId, s.cid)).orderBy(desc(t.orders.createdAt));
  return (
    <div className="container-x max-w-2xl py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="h-section">My orders</h1>
          <p className="text-sm text-slate">{displayPhone(s.phone)}</p>
        </div>
        <form action="/api/logout" method="post"><button className="btn-ghost btn-sm">Sign out</button></form>
      </div>
      {!orders.length ? (
        <div className="card p-8 text-center"><p className="text-slate">No orders yet.</p><Link href="/#products" className="btn-primary mt-4">Start designing</Link></div>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => {
            const cs = customerStatus(o);
            return (
              <li key={o.id}>
                <Link href={`/orders/${o.id}?t=${o.accessToken}`} className="card flex items-center justify-between gap-3 p-4 hover:border-primary">
                  <div>
                    <p className="font-semibold">{orderNo(o.number)}</p>
                    <p className="text-sm text-slate">{dateOnly(o.createdAt)} · {rwf(o.total)}</p>
                  </div>
                  <span className={cs.tone === "warn" ? "badge-warn" : cs.tone === "success" ? "badge-success" : cs.tone === "danger" ? "badge-danger" : "badge-info"}>{cs.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

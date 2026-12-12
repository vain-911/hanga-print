import Link from "next/link";
import { Icon } from "@/components/Icon";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getCart, getSetting, readCartId } from "@/lib/data";
import { getCustomerSession } from "@/lib/session";
import { isSandbox } from "@/lib/payments";
import { displayPhone } from "@/lib/phone";
import { CheckoutForm } from "./CheckoutForm";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const lines = await getCart(await readCartId());
  if (!lines.length) redirect("/cart");
  const session = await getCustomerSession();
  const customer = session ? (await db.select().from(t.customers).where(eq(t.customers.id, session.cid)))[0] : null;
  return (
    <div className="customer-flow">
      <nav className="mb-3 flex items-center gap-2 text-sm text-slate" aria-label="Checkout progress">
        <Link href="/cart" className="font-semibold text-primary">Cart</Link><Icon name="chevron_right" size={15} />
        <span aria-current="step" className="font-semibold text-ink">Checkout</span><Icon name="chevron_right" size={15} /><span>Payment</span>
      </nav>
      <header className="mb-5 space-y-2">
        <h1 className="h-display">Checkout</h1>
        <p className="text-slate">Verify your phone, confirm your print and pay with Mobile Money. A customer account is optional.</p>
      </header>
      <CheckoutForm
        items={lines.map(({ designId, productName, colorName, size, quantity }) => ({ designId, productName, colorName, size, quantity }))}
        verifiedPhone={session ? displayPhone(session.phone) : null}
        defaultName={customer?.name ?? ""}
        subtotal={lines.reduce((s, l) => s + l.lineTotal, 0)}
        deliveryFee={await getSetting<number>("deliveryFee", 2000)}
        pickupLocation={await getSetting<string>("pickupLocation", "Kigali")}
        deliveryNote={await getSetting<string>("deliveryNote", "")}
        testMode={isSandbox()}
      />
    </div>
  );
}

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
    <div className="container-x py-8">
      <h1 className="h-section mb-6">Checkout</h1>
      <CheckoutForm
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

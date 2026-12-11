import Link from "next/link";
import { getCart, getSetting, readCartId } from "@/lib/data";
import { rwf } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { removeItem, updateQty } from "./actions";
import { MAX_QTY_PER_LINE } from "@/lib/config";

export const metadata = { title: "Cart" };

export default async function CartPage() {
  const lines = await getCart(await readCartId());
  const fee = await getSetting<number>("deliveryFee", 2000);
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const unavailable = lines.some((l) => !l.available);
  if (!lines.length) {
    return (
      <div className="container-x py-16 text-center">
        <Icon name="shopping_bag" size={48} className="text-outline" />
        <h1 className="h-section mt-3">Your cart is empty</h1>
        <p className="mt-2 text-slate">Design something you love — it only takes a few minutes.</p>
        <Link href="/#products" className="btn-primary mt-6">Start designing</Link>
      </div>
    );
  }
  return (
    <div className="container-x grid gap-8 py-8 lg:grid-cols-[1fr_360px]">
      <div>
        <h1 className="h-section mb-4">Your cart</h1>
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.id} className="card flex gap-4 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/media/design/${l.designId}`} alt={`${l.productName} design`} className="h-24 w-24 rounded-xl bg-ivory object-cover" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{l.productName}</p>
                    <p className="text-sm text-slate">{l.colorName}{l.size ? ` · ${l.size}` : ""} · {l.lines.map((x) => x.label).join(", ")}</p>
                    {!l.available && <p className="mt-1 text-sm font-medium text-danger">No longer available — please remove.</p>}
                    {l.flags.includes("LOW_RESOLUTION") && <p className="mt-1 text-xs text-warning">Image resolution is low — we’ll check it before printing.</p>}
                  </div>
                  <form action={removeItem.bind(null, l.id)}><button className="text-slate hover:text-danger" aria-label="Remove"><Icon name="delete" /></button></form>
                </div>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <div className="inline-flex items-center rounded-xl border border-line">
                    <form action={updateQty.bind(null, l.id, l.quantity - 1)}><button className="px-3 py-1.5" disabled={l.quantity <= 1} aria-label="Decrease">−</button></form>
                    <span className="tabular w-8 text-center text-sm font-semibold">{l.quantity}</span>
                    <form action={updateQty.bind(null, l.id, l.quantity + 1)}><button className="px-3 py-1.5" disabled={l.quantity >= MAX_QTY_PER_LINE} aria-label="Increase">+</button></form>
                  </div>
                  <p className="tabular font-bold">{rwf(l.lineTotal)}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <Link href="/#products" className="mt-4 inline-block text-sm font-medium text-primary">+ Design another item</Link>
      </div>
      <aside className="card h-fit p-5">
        <h2 className="font-semibold">Summary</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{rwf(subtotal)}</dd></div>
          <div className="flex justify-between text-slate"><dt>Kigali delivery</dt><dd className="tabular">{rwf(fee)} <span className="text-xs">(or free pickup)</span></dd></div>
        </dl>
        <Link href={unavailable ? "#" : "/checkout"} aria-disabled={unavailable} className={`btn-primary mt-5 w-full py-3 text-base ${unavailable ? "pointer-events-none opacity-50" : ""}`}>Checkout</Link>
        <p className="hint mt-3 text-center">Pay securely with MTN MoMo or Airtel Money.</p>
      </aside>
    </div>
  );
}

import Link from "next/link";
import { PrintPreviews } from "./PrintPreviews";
import { getCart, readCartId } from "@/lib/data";
import { rwf } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { removeItem, updateQty } from "./actions";
import { MAX_QTY_PER_LINE } from "@/lib/config";

export const metadata = { title: "Cart" };

export default async function CartPage() {
  const lines = await getCart(await readCartId());
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const unavailable = lines.some((line) => !line.available);
  if (!lines.length) {
    return (
      <div className="customer-flow text-center">
        <Icon name="shopping_bag" size={48} className="text-outline" />
        <h1 className="h-display mt-3">Your cart is empty</h1>
        <p className="mt-2 text-slate">Choose a T-shirt or mug to design.</p>
        <Link href="/#products" className="btn-primary mt-6">Start designing</Link>
      </div>
    );
  }

  return (
    <div className="customer-flow">
      <header className="mb-5 space-y-2">
        <h1 className="h-display">Your cart</h1>
        <p className="text-slate">Review your print before checkout.</p>
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,34.5%)]">
        <div>
          <ul className="space-y-3">
            {lines.map((line) => (
              <li key={line.id} className="card space-y-4 p-5">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-lg font-semibold sm:text-[22px]">{line.productName}</p>
                    <p className="text-sm text-slate">{line.colorName}{line.size ? ` · ${line.size}` : ""}</p>
                    {line.lines.map((part, index) =>
                      <p className="text-sm text-slate" key={part.label}>{part.label} {index > 0 && "+"}{rwf(part.amount)} per item</p>)}
                    <p className="tabular font-semibold text-primary sm:text-[19px]">{rwf(line.lineTotal)}</p>
                    {!line.available && <p className="text-sm font-medium text-danger">This item is no longer available. Remove it to continue.</p>}
                    {line.flags.includes("LOW_RESOLUTION") && <p className="text-sm text-warning">Image resolution is low. We’ll check it before printing.</p>}
                  </div>
                </div>
                <PrintPreviews designId={line.designId} productName={line.productName} faces={line.previewSides} />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {line.available && <Link href={`/studio/${line.slug}?edit=${encodeURIComponent(line.id)}`} className="btn-ghost">Edit design</Link>}
                    <form action={removeItem.bind(null, line.id)}>
                      <button className="grid h-11 w-11 place-items-center rounded-xl text-slate hover:bg-danger-container hover:text-danger" aria-label={`Remove ${line.productName}`}><Icon name="delete" /></button>
                    </form>
                  </div>
                  <div className="inline-flex min-h-11 items-center rounded-xl border border-line" aria-label="Quantity">
                    <form action={updateQty.bind(null, line.id, line.quantity - 1)}><button className="h-11 w-9 disabled:opacity-40" disabled={line.quantity <= 1} aria-label="Decrease quantity">−</button></form>
                    <span className="tabular w-8 text-center text-sm font-semibold">{line.quantity}</span>
                    <form action={updateQty.bind(null, line.id, line.quantity + 1)}><button className="h-11 w-9 disabled:opacity-40" disabled={line.quantity >= MAX_QTY_PER_LINE} aria-label="Increase quantity">+</button></form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/#products" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Design another item</Link>
        </div>
        <aside className="card h-fit space-y-3 p-5">
          <h2 className="text-[22px] font-semibold">Order summary</h2>
          <dl className="text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate">Subtotal</dt><dd className="tabular font-semibold">{rwf(subtotal)}</dd></div>
          </dl>
          <p className="text-sm text-slate">Delivery or free pickup is selected at checkout.</p>
          {unavailable ? <button type="button" disabled className="btn-primary w-full">Go to checkout</button>
            : <Link href="/checkout" className="btn-primary w-full">Go to checkout</Link>}
        </aside>
      </div>
    </div>
  );
}

import type { PrintArea } from "@/db/schema";

export type PriceLine = { label: string; amount: number };

/** Authoritative unit price: base (includes the first/front print) + fee per extra decorated side. */
export function unitPrice(product: { basePrice: number; printAreas: PrintArea[] }, decoratedSides: string[]) {
  const lines: PriceLine[] = [{ label: "Product with front print", amount: product.basePrice }];
  for (const area of product.printAreas) {
    if (area.extraFee > 0 && decoratedSides.includes(area.side)) lines.push({ label: `${area.label} print`, amount: area.extraFee });
  }
  return { unit: lines.reduce((s, l) => s + l.amount, 0), lines };
}

export function orderTotals(lines: { unit: number; quantity: number }[], deliveryFee: number) {
  const subtotal = lines.reduce((s, l) => s + l.unit * l.quantity, 0);
  return { subtotal, deliveryFee, total: subtotal + deliveryFee };
}

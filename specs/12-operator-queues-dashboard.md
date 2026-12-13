# 12 · Operator dashboard and queues

**Status:** Built · **Area:** Operator · **Code:** `src/app/admin/(console)/page.tsx`, `src/app/admin/(console)/orders/page.tsx`, `src/lib/orders/queues.ts`, `src/components/admin/ui.tsx`

## Purpose
Answer "what needs me right now?" in one screen, so no order sits unnoticed.

## Queues
Every active order belongs to at most one queue (`queueOf`):

| Queue | Meaning |
|---|---|
| **Needs review** | Paid, with `LOW_RESOLUTION` or `PAYMENT_MISMATCH` |
| **Ready to route** | Paid, no partner yet |
| **Ready to print** | Paid and routed, waiting to start production |
| **Proofs** | A proof is waiting on the customer or needs a new version |
| **In production** | At the partner |
| **Quality check** | Printed, awaiting inspection |
| **Out / ready** | Out for delivery or ready for pickup |
| **Refund needed** | Cancelled with money captured, or duplicate / late payment |
| **Awaiting payment** | Checkout started, not paid |

Completed orders and cancelled orders with nothing owed belong to no queue.

## Overdue hints (`isOverdue`)
- Proof unanswered for more than 48 hours.
- Customer asked for changes and no new proof sent.
- Order in production past the partner due date.

## Requirements
1. **Overview page:** a card per working queue (review, route, print, proofs, production, QC, out/ready, refund) with its count linking to the filtered list, a list of orders needing attention (overdue hints), plus paid-order count, net captured revenue and product margin for orders created since the start of the UTC month. Margin is shown as a percentage of subtotal across paid orders with a recorded partner cost. The new group quote count includes all requests still marked NEW, regardless of month.
2. **Orders list:** the latest 500 orders, newest first, with job reference, items, status, proof and flags, workshop, Kigali due time, and next action. Filter by queue or search by order reference, customer name, or phone number. Search respects the active queue filter. Completed and closed orders are hidden unless **All incl. completed** is selected.
3. Cards appear in workflow order, starting with items needing review. Awaiting-payment orders are reachable from the orders list.
4. On phones and tablets, the console uses bottom tabs for Overview, Production, Partners, and More. More contains group quotes, products and prices, settings, and sign-out. Overview shows follow-ups and work queues before monthly metrics. The production queue and partner directory show stacked records with their primary action inside each record. The desktop console keeps the sidebar and tables.

## Acceptance criteria
- A newly paid order shows in **Ready to route** within one page load.
- Assigning a partner moves it to **Ready to print**; opening a proof moves it to **Proofs**.
- A duplicate payment appears under **Refund needed**.
- Searching within a queue shows only matching jobs from that queue. If no jobs match, the page shows an empty state.

## Not in MVP
CSV export, date-range reports, SLA charts.

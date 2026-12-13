# 14 · Cancellation and refunds

**Status:** Built (refund money is returned manually) · **Area:** Operator · **Code:** `src/lib/orders/service.ts` (`cancelOrder`, `recordRefund`), `src/app/admin/(console)/orders/[id]/`, tables `refunds`, `orders`

## Purpose
Handle the unhappy paths cleanly: customers who cancel, double payments, late payments and quality problems, with an exact record of money in and out.

## Requirements
### Cancel
1. Allowed only in `PENDING_PAYMENT` or `PAID` (before production). After that the policy is "we fix our mistakes, we do not cancel".
2. A reason of at least 3 characters is required and stored as an internal note.
3. The customer sees "Order cancelled" and receives an SMS, which mentions the refund when money was captured.

### Record refund
1. Allowed when money has been captured (`paymentStatus` is `PAID` or `PARTIALLY_REFUNDED`).
2. Inputs: amount (positive whole RWF), reason (at least 3 characters), reference (the Mobile Money transaction id).
3. The amount cannot exceed `amountPaid − amountRefunded`; the order row is locked while checking.
4. Updates `amountRefunded` and sets `paymentStatus` to `PARTIALLY_REFUNDED` or `REFUNDED`; inserts a `refunds` row; logs a customer-visible event and SMS.
5. **MVP behaviour:** the operator sends the money back manually in the Mobile Money app, then records it here. The confirmation prompt says so. Automatic refunds via the provider API come with the real payment integration.

### Refund queue
Orders appear under **Refund needed** when they are cancelled with money still owed, or flagged `DUPLICATE_PAYMENT` / `PAID_AFTER_CANCEL`. They leave the queue once refunded.

## Known implementation gaps

**REFUND-01** A first capture after cancellation must be refundable. The callback records the amount and flags the order, but leaves its old payment status in place. The refund action can therefore refuse the operator. **REFUND-02** Refunding a duplicate capture must clear the refund queue while preserving the legitimate sale. The queue currently compares all captured money with all refunds. Verify both cases under HP-06 in the [development roadmap](../docs/DEVELOPMENT_ROADMAP.md).

## Acceptance criteria
- Refunding more than the remaining captured amount is refused.
- Two partial refunds adding up to the total end in `REFUNDED`.
- Cancelling an order in production is refused.
- A customer paying after cancellation ends up in the refund queue, not marked paid.

## Not in MVP
Automatic provider refunds, refund approval workflow, store credit, partial-item refunds.

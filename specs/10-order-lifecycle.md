# 10 · Order lifecycle (state machine)

**Status:** Built and unit-tested · **Area:** Platform · **Code:** `src/lib/orders/state.ts`, `src/lib/orders/service.ts`, `tests/state.test.ts`, tables `orders`, `order_events`

## Purpose
One authoritative definition of what can happen to an order and when. Every transition is checked on the server, so UI mistakes, stale pages and double clicks cannot put an order in an invalid state.

## States
```
PENDING_PAYMENT ──pay──▶ PAID ──start (gates)──▶ IN_PRODUCTION ──▶ QC
     │                    │                         ▲               │ pass
     └─ cancel            └─ cancel                 └── fail ───────┤
                                          READY_FOR_PICKUP │ OUT_FOR_DELIVERY ──▶ COMPLETED
```
`CANCELLED` is reachable only from `PENDING_PAYMENT` or `PAID`.

Alongside, `proofStatus` (see 09) and `paymentStatus` (`UNPAID`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`) are tracked, and `flags` hold review markers: `LOW_RESOLUTION`, `PAYMENT_MISMATCH`, `DUPLICATE_PAYMENT`, `PAID_AFTER_CANCEL`.

## Transition rules (`canDo`)
| Action | Allowed when |
|---|---|
| Assign / re-route partner | `PAID`, `IN_PRODUCTION` or `QC` |
| Request proof | `PAID` and no open proof |
| Waive proof | a proof is open |
| **Start production** | `PAID` **and** payment confirmed **and** a partner assigned **and** no open proof |
| Send to QC | `IN_PRODUCTION` |
| QC pass / fail | `QC` (pass → pickup or delivery by fulfilment type; fail → back to `IN_PRODUCTION`) |
| Complete | `READY_FOR_PICKUP` or `OUT_FOR_DELIVERY` |
| Cancel | `PENDING_PAYMENT` or `PAID` |
| Record refund | money has been captured |

## Implementation rules
1. Each transition runs in **one database transaction** that locks the order row (`SELECT … FOR UPDATE`), re-checks the rule, applies the change and writes an `order_events` row. Two operators clicking at once cannot both succeed.
2. Rule violations raise a `RuleError` whose message is shown to the operator ("Assign a printing partner first.").
3. Every event stores type, message, actor (`customer`, `system` or operator email) and whether the customer may see it. This is the audit log.
4. SMS is sent after the transaction commits; a failed SMS never changes order state.

## Acceptance criteria
- Production cannot start without payment, partner, and a closed proof (covered by unit tests).
- Cancelling after production starts is refused.
- A QC failure returns the order to production and records the reason.
- The lifecycle regression cases in [state tests](../tests/state.test.ts) pass. The outstanding proof-revision case is tracked in [conditional proof](09-conditional-proof.md).

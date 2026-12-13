# 09 · Conditional proof

**Status:** Built for first proof, decisions and waiver. Revision and overdue handling have known gaps · **Area:** Customer + Operator · **Code:** `src/lib/orders/service.ts` (`requestProof`, `waiveProof`, `customerProofDecision`, `markReviewed`), `src/app/(shop)/orders/[id]/` (`ProofPanel`), `src/app/api/media/proof/[id]`, `src/lib/orders/queues.ts`, table `proofs`

## Purpose
Proof approval protects quality but can stall orders when customers do not respond. In HangaPrint a proof is **not a default step**. The customer's checkout approval of the studio mockup ("Print as shown") is the approval. A proof is requested only when something needs checking, and it can never block an order forever.

## When the operator should request a proof
- the order is flagged for low-resolution artwork,
- the operator or partner spots a problem (colours, placement, unclear artwork),
- it is a group/bulk order.

## Requirements
1. **Request:** operator uploads a proof image (PNG/JPG/WEBP, up to 10 MB) and an optional note on a `PAID` order with no open proof. Creates proof version N+1, supersedes older pending proofs, sets `proofStatus = REQUESTED`, clears `LOW_RESOLUTION`, logs a customer-visible event and sends an SMS with the order link.
2. **Customer decision** on the order page: **Approve** or **Request changes** (comment of at least 3 characters required). Only the latest pending proof can be decided; the decision is logged with the proof version.
3. **Changes requested:** `proofStatus = CHANGES_REQUESTED`; the order appears in the Proofs queue flagged "Customer asked for changes — send a new proof". The operator uploads a new version.
4. **Waive:** the operator can waive any open proof with a reason (at least 3 characters), for example "customer approved by phone". Sets `WAIVED`, logged on the timeline.
5. **Mark reviewed:** for flagged artwork the operator can confirm it is fine without sending a proof.
6. **Production gate:** while a proof is open (`REQUESTED` or `CHANGES_REQUESTED`) the order cannot start production.

## Anti-stuck safeguards
- Open proofs appear in the **Proofs** queue.
- After **48 hours** without an answer the order is shown as overdue ("Proof unanswered 48h+ — call the customer").
- Waiving always lets the operator proceed.

## Known implementation gaps

- **PROOF-01** After a customer requests changes, the operator must be able to issue the next version while production stays blocked. The current request guard treats `CHANGES_REQUESTED` as an open proof and rejects the new request.
- **PROOF-02** The unanswered interval must start when the current proof was sent. The current queue uses the order’s last update, so an unrelated edit can delay the reminder.

Both scenarios are outstanding verification cases for HP-07 in the [development roadmap](../docs/DEVELOPMENT_ROADMAP.md).

## Proof status values
`NOT_REQUIRED → REQUESTED ⇄ CHANGES_REQUESTED → APPROVED | WAIVED`

## Acceptance criteria
- An order with no proof requested goes straight from paid to production once a partner is assigned.
- Starting production with an open proof is refused with an explanation.
- Waiving without a reason is refused; waiving with one unblocks production.
- A superseded proof cannot be approved.

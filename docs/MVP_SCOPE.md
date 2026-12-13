# HangaPrint — Web MVP Scope (v0.1)

**Owner:** engineering · **Status:** building · This is the single source of truth for the MVP (earlier PDF specs retired).

## 1. Product in one sentence
HangaPrint is a single-brand online shop where customers customise T-shirts and mugs, pay with Mobile Money, and receive a quality-checked product. Behind the scenes the operator routes each order to a printing partner. Partners are **internal only** — customers never see, choose or talk to them.

## 2. What the MVP must prove
1. Strangers will design and **pay** for custom products online (conversion, AOV).
2. Orders can be produced and delivered **on time and to standard** through partners (on-time %, QC fail %, reprints).
3. Unit economics hold (retail price − partner cost − delivery − payment fees > 0 per order).
4. Partners will accept structured jobs from the tool (used in partner pitches).

## 3. In scope (build)

### Customer
| Feature | Notes |
|---|---|
| Catalog | T-shirts and mugs only. Colours, sizes, price, lead-time text. Inactive products hidden. |
| Customisation studio | Upload image + add text; move/scale/rotate; front & back for tees, one face for mugs. Rotatable 3D preview, surface placement, flat editor and local draft recovery. See [design studio](../specs/02-design-studio.md). |
| Automatic artwork checks | Checks tee layer centres against the garment and mug artwork against its rectangle. See [artwork rules and DPI thresholds](../specs/03-artwork-checks-and-print-files.md). |
| Print files | Studio exports a transparent print-ready PNG per side at target DPI + a mockup preview; original uploads kept. Stored privately. |
| Cart | Anonymous cart (cookie). Prices always recomputed on the server. |
| Checkout | Guest checkout with an SMS-verified phone or checkout with a signed-in account, Kigali delivery or free pickup, mandatory **"Print as shown"** approval, policy acceptance. Idempotent order creation. |
| Mobile Money payment | Provider adapter interface. Ships with a **Sandbox** adapter (simulates success / pending / failure). Signed webhook, duplicate/late events ignored safely, amount + currency verified. |
| Order tracking | Private order link for guests, with account order history for signed-in customers. Single customer-facing status and timeline. |
| Optional customer account | Explicit opt-in with phone verification, password sign-in, recovery codes, and a dashboard with order history and editable name. See [customer account](../specs/21-customer-account-and-dashboard.md). |
| Conditional proof | Only when the operator requests it (see §5). Customer approves or asks for a change on the order page. |
| Bulk / group quote request | Form only (product, quantity, deadline, contact). Operator quotes manually. |

### Operator (admin console — one role: admin)
| Feature | Notes |
|---|---|
| Sign-in | Email + password, signed session cookie. |
| Queues dashboard | Needs review (flagged), Ready to route, Awaiting proof, overdue hints (> 48 h), In production, QC, Ready to dispatch, Quotes. |
| Order detail | Items, mockups, **download print files**, customer contact, timeline / audit log. |
| Partner routing | Assign whole order to a partner, record agreed partner cost + due date. Partner cost never shown to customers. Copy-ready job sheet text for WhatsApp/SMS. |
| Conditional proof | Upload proof image + note → customer notified. Customer response logged. |
| Production gates | Start production only if **paid + partner assigned + no open proof**. QC pass/fail with photo & notes. Dispatch/pickup only after QC pass. Complete on delivery/collection. |
| Cancel / refund | Record refund (amount ≤ captured, reason, reference). Refund executed manually in MoMo for MVP. |
| Partners (internal) | Name, contact, capabilities, notes, active flag. |
| Products & pricing | Base price, back-print fee, active flag, lead-time text. |
| Settings | Delivery fee, pickup location text. |

## 4. Out of scope (do manually / later)
Partner portal & partner logins · split-quantity allocation · settlement ledger & partner payouts (spreadsheet) · support tickets (WhatsApp Business) · linked reprint jobs (new order + note) · CMS · reviews/ratings · promo codes · card payments · Kinyarwanda/French UI (strings kept in one place for later) · Android app · multi-role staff permissions · advanced reports (CSV export is v0.2).

## 5. Conditional proof rules
Proof is **not** a default step. The customer’s checkout approval of the studio mockup (“Print as shown”) is the approval.

The operator requests a proof only when:
- the order is auto-flagged (low-resolution artwork), or
- a partner/operator spots a problem (colours, placement, unclear artwork), or
- it is a bulk/group order.

Anti-stuck safeguards:
- Proof requests appear in the **Proofs** queue; the queue shows an overdue hint for operator follow-up. See [proof rules and open gaps](../specs/09-conditional-proof.md).
- The operator can **waive** the proof (with reason, logged) and proceed — e.g. customer approved by phone.
- Only the latest proof version can be approved; requesting a change re-opens the proof.

## 6. Order lifecycle
```
PENDING_PAYMENT ──pay──▶ PAID ──start (gates)──▶ IN_PRODUCTION ──▶ QC
     │                     │                                      │  fail → IN_PRODUCTION
     └─cancel              └─cancel(+refund)                      ▼ pass
                                               READY_FOR_PICKUP / OUT_FOR_DELIVERY ──▶ COMPLETED
```
Proof status runs alongside: `NOT_REQUIRED → REQUESTED → (CHANGES_REQUESTED ↔ REQUESTED) → APPROVED | WAIVED`.
All transitions are enforced on the server and written to the order timeline.

## 7. Architecture
- **Next.js 15 (App Router, TypeScript)**: one deployable (Vercel) for storefront, admin console and API.
- **Supabase**: Postgres database (Drizzle ORM over the transaction pooler), Auth for operator sign-in, and a private Storage bucket for artwork, print files, proofs and QC photos. The database is never exposed to browsers (RLS on, no policies, no anon/authenticated privileges).
- **Local development** needs no accounts: embedded PGlite database, files on disk, local operator login.
- **Adapters**: `PaymentProvider` (Sandbox now; MTN MoMo / Airtel / aggregator later) and SMS transport (console locally, Twilio for hosted SMS).
- Money in **integer RWF**; timestamps UTC, displayed Africa/Kigali.
- Detailed per-feature specifications: see [`specs.md`](../specs.md).

## 8. Open items blocking public launch (not blocking build)
Payment provider/aggregator contract & API keys · SMS provider · real print-area dimensions and partner costs per product · delivery zones & courier · policies text (refund, privacy) · domain & hosting · company registration.

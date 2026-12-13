# Hanga Print development roadmap

Working scope is the [Web MVP](MVP_SCOPE.md) and its [feature specifications](../specs.md). Keep the Next.js storefront and operator console, Supabase Postgres/Auth/Storage, and Fabric.js/Three.js studio. GitHub and Supabase are already provisioned based on the project owner's update. Confirm the checkout and hosted configuration as part of the baseline.

## Milestones

| Milestone | Outcome | Exit gate |
| --- | --- | --- |
| 0. Reproduce the baseline | A repeatable build and an isolated test target | Clean install, typecheck, unit tests and build run on the intended Node version. One documented sandbox order reaches completion. GitHub branch and Supabase staging configuration are identified. |
| 1. Fix order integrity | A checkout, payment and operator workflow that handles retries and exceptions | Duplicate submissions and payment events preserve balances. Late and extra money can be reconciled. Proof revisions and waivers work. QC and dispatch match what customers are told. |
| 2. Verify private artwork and identity | A phone-verified customer can reliably submit a printable design and privately track it | Hosted front/back tee and mug submissions work at agreed sizes. Cross-account access checks pass. OTP limits and single-use rules hold. |
| 3. Rehearse a Kigali pilot | Providers, printing partners and fulfilment are validated together | In staging, Mobile Money settlement and SMS delivery are observed. A physical tee and mug pass QC. The operator rehearses delivery, pickup and refunds. The owner approves prices, coverage and policies. |
| 4. Launch and measure | A limited launch with traceable orders and a recovery procedure | Monitoring, backups and restore, provider reconciliation and operating instructions are exercised. Pilot results inform the public release decision. |

Milestones 1 and 2 can overlap after the baseline. Provider onboarding and partner sampling can begin in parallel as business work. Ticket priorities reflect launch impact.

## Baseline progress · 11 December 2026

| Task | Status | Evidence and remaining work |
| --- | --- | --- |
| HP-01 | Local checks pass | The locked install, lint, typecheck, Vitest and production build run on Node 26.14.0. This workspace is a ZIP export and has no Git remote. At that baseline, the live GitHub branch and hosted workflow had yet to be checked. |
| HP-02 | Hosted verification complete for the existing schema | `hanga-print` is healthy. All 18 public tables have RLS, the client roles have zero table grants, the file bucket is private, and two catalog products are active. The local SQL matches hosted migration `20261211114248`. There are zero hosted Auth users and zero operator allowlist entries. Hosted operator sign-in, deployed app credentials and the disposable test migration remain open. |
| HP-03 | Browser flow passes locally | One RWF 14,500 test order, `HH-0001`, went from the tee studio through phone verification, simulator approval, operator print-file download, partner assignment, production, QC and delivery. The operator and customer views both showed completion. The smoke test uses an isolated database and local files and removes its fixture when done. [Browser test](../scripts/sandbox-order.mjs), [CI workflow](../.github/workflows/ci.yml) |

## Source audit · 13 December 2026

GitHub `main` at `aa35c1b` includes the mobile operator console. The studio now supports full-panel tee artwork, mug placement and local draft recovery. The current checkout serializes cart consumption. The sandbox exercises customer enrollment and password recovery. The hosted SMS adapter is implemented. Hosted migration status and delivery to a phone require separate verification. The open acceptance cases under HP-05, HP-06 and HP-07 are recorded in [payments](../specs/07-mobile-money-payments.md), [refunds](../specs/14-cancellation-and-refunds.md) and [proofs](../specs/09-conditional-proof.md).

## Task backlog

| ID | Priority | Depends on | Task and acceptance check |
| --- | --- | --- | --- |
| HP-01 | P0 | — | Match the working checkout to the existing GitHub branch and record the commit. Install from the lockfile, agree on the CI Node version, then record results for lint, typecheck, unit tests, build and local seed. Verify dependency advisories through GitHub or the registry before release. |
| HP-02 | P0 | HP-01 | Confirm the existing Supabase migration history, server-side database access, operator Auth allowlist and private bucket in a safe environment. Agree on how Drizzle and Supabase migrations stay in sync and apply a test migration to disposable data. |
| HP-03 | P0 | HP-01 | Add or restore the scripted sandbox checkout-to-completion flow in GitHub CI. Cover tee and mug storefront entry, a sandbox order from studio to operator completion, and an isolated fixture for subsequent regression cases. Update feature status labels as coverage becomes reproducible. |
| HP-04 | P0 | HP-03 | Make cart consumption and order creation atomic under concurrent requests. Replaying the same key returns the original order, two keys cannot duplicate one cart, and the committed item prices and approved design are preserved. |
| HP-05 | P0 | HP-02, HP-03, HP-04 | Make payment initiation and capture safe under retries and concurrent events. Confirm failure, timeout, duplicate event IDs, concurrent events for the same capture, callback-before-registration, amount/currency mismatch and late success. Define when a pending checkout expires. Captured money and timeline events reflect each actual transaction once, and unresolved mismatches reach the operator. |
| HP-06 | P0 | HP-05 | Reconcile manual refunds against captured transactions. Late payments on cancelled orders can be refunded. The extra-payment queue clears when the excess is refunded and the legitimate sale remains paid. Repeated refund references are handled safely. |
| HP-07 | P0 | HP-03 | Repair proof revision and the 48-hour timer. A customer requests changes, the operator sends version two, and only the newest pending version can be decided. Record the age of the active request independently of unrelated order edits. Verify waiver and production gating. |
| HP-08 | P1 | HP-07 | Align QC and dispatch with the operating procedure. Failed QC goes back to printing. Delivery notices reflect actual handoff, pickup notices reflect readiness, and only eligible orders can be completed. Rehearse both paths with an operator. |
| HP-09 | P0 | HP-02, HP-03 | Move large originals, print exports, proofs and QC photos through authorized private-storage transfers. Confirm the app accepts the agreed per-file limits and aggregate on the deployed platform, retries preserve ownership, and another customer cannot read or attach these objects. |
| HP-10 | P0 | HP-09 | Validate print assets and geometry on the trusted side of upload finalization. Cover empty designs, duplicate sides, unsupported types, physical print dimensions, bounds, the 72/150 DPI boundaries and invalid files. Commit the design and cart line together and clean up failed or abandoned staged files. |
| HP-11 | P0 | HP-02, HP-03 | Make OTP send limits, verification attempts, code supersession and consumption safe under concurrent requests. Require explicit demo mode for test codes and provider simulators. Verify operator access, private tracking/preview/proof permissions and redaction of phone codes, private links and customer data from routine logs. |
| HP-12 | P0 | HP-05, HP-06, HP-11 | Integrate the selected Rwanda Mobile Money provider in staging. Verify a real provider sandbox settlement, callback authenticity, server-side transaction identity, amount and currency, bounded recovery of pending attempts, and a provider-to-order reconciliation report. Keep the agreed manual refund procedure for the MVP. |
| HP-13 | P0 | HP-11 | Integrate the selected SMS provider and sender ID. Confirm OTP delivery and payment, proof, dispatch/pickup and refund messages. A failed OTP send provides a recoverable error. An order notification failure preserves the order state and is observable. |
| HP-14 | P0 | HP-10 | Approve real tee and mug visuals, printable dimensions and partner costs. Print and compare physical samples against the preview and job sheet. Approve integer RWF pricing and measure contribution after production, delivery and payment fees. |
| HP-15 | P0 | HP-08 | Confirm Kigali delivery coverage, courier handoff, pickup location, support number and lead times. Approve order, artwork, privacy and refund terms, publish the agreed copy and verify consent versioning. |
| HP-16 | P0 | HP-06, HP-08, HP-10, HP-12, HP-13, HP-14, HP-15 | Run the hosted pilot rehearsal. Test a two-sided tee and mug, narrow mobile studio, payment failure/recovery, proof revision, QC reprint, pickup, delivery and refund. Verify private access and record the evidence and any remaining release blockers. |
| HP-17 | P0 | HP-16 | Verify monitoring, backup and restore, rollback, provider reconciliation and the operator handoff. Approve a controlled pilot, then use its results to decide whether to open public ordering. |

## Future operator work

- **HP-18 · Reusable 3D product templates.** Start with adding a colour variant of the Classic Tee from the admin Products screen. See the [workflow and acceptance criteria](../specs/22-reusable-product-templates.md).

## Decisions and pilot measures

| Owner | Input needed | Needed by |
| --- | --- | --- |
| Engineering | GitHub branch and CI runtime, Supabase environment mapping and deployed hosting limits | Baseline |
| Business | Mobile Money provider and SMS provider/sender ID | Provider integration |
| Operations | Print areas, samples, partner prices, handoff rules, courier and pickup location | Pilot rehearsal |
| Business | Approved prices, support contacts, policies and pilot launch criteria | Pilot launch |

During the pilot, capture studio-to-paid conversion, average order value, on-time completion, QC failures and reprints, and per-order contribution. Start with existing order data and a simple operating record for missing cost and delivery data. Keep the two-product Kigali scope, operator-managed partner routing and manual group quotes. Partner accounts, marketplace features, split allocation, payouts and automatic refunds remain later work.

The checkout now locks the cart and request key (HP-04). The [checkout spec](../specs/06-checkout.md) records retry behaviour. Hosted provider, operator and physical print rehearsals remain separate pilot gates. See the [starter review](STARTER_REVIEW.md) for the priority findings.

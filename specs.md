# HangaPrint · Specifications

HangaPrint is a single-brand print-on-demand shop in Kigali. Customers customise T-shirts and mugs, pay with Mobile Money, and receive a quality-checked product. Behind the scenes the operator routes each order to a printing partner. Partners are internal only: no marketplace, no multi-vendor features.

This file is the entry point. Each feature has its own spec in [`specs/`](specs/). The overall product scope, what is in and out of the MVP, is in [`docs/MVP_SCOPE.md`](docs/MVP_SCOPE.md).

**Status key:** Built = implemented and covered by the scripted end-to-end test · Stub = works through a test provider until the real one is connected.

## Customer experience
| # | Spec | Summary | Status |
|---|---|---|---|
| 01 | [Catalog](specs/01-catalog.md) | Products, colours, sizes, print areas, lead times | Built |
| 02 | [Design studio](specs/02-design-studio.md) | Upload and text editor on a live mockup; front/back; add to cart | Built |
| 03 | [Artwork checks and print files](specs/03-artwork-checks-and-print-files.md) | Print-area and DPI checks, print-ready PNG export | Built |
| 04 | [Cart](specs/04-cart.md) | Anonymous cart, server-side pricing | Built |
| 05 | [Customer verification](specs/05-customer-verification.md) | Phone OTP for guest checkout, order lookup and account sign-in | Built (SMS stub) |
| 06 | [Checkout](specs/06-checkout.md) | Delivery or pickup, "Print as shown" approval, idempotent order creation | Built |
| 07 | [Mobile Money payments](specs/07-mobile-money-payments.md) | Provider adapter, signed webhook, duplicate and mismatch handling | Built (sandbox provider) |
| 08 | [Order tracking](specs/08-order-tracking.md) | Private link and phone-verified lookup, status and timeline | Built |
| 09 | [Conditional proof](specs/09-conditional-proof.md) | Proof only when needed; 48 h overdue; waive | Built |
| 17 | [Group quotes](specs/17-group-quotes.md) | Quote request form and operator follow-up | Built |
| 21 | [Optional customer account and dashboard](specs/21-customer-account-and-dashboard.md) | Explicit opt-in, order filters and profile | Built |

## Operator console
| # | Spec | Summary | Status |
|---|---|---|---|
| 11 | [Operator access](specs/11-operator-access.md) | Supabase Auth sign-in restricted to `admin_users` | Built |
| 12 | [Dashboard and queues](specs/12-operator-queues-dashboard.md) | Work queues, overdue hints, monthly KPIs | Built |
| 13 | [Order handling and fulfilment](specs/13-operator-fulfilment.md) | Routing, job sheet, production, QC, dispatch, complete | Built |
| 14 | [Cancellation and refunds](specs/14-cancellation-and-refunds.md) | Cancel rules, manual refund recording, refund queue | Built |
| 15 | [Printing partners](specs/15-partners.md) | Internal partner directory | Built |
| 16 | [Products, pricing and settings](specs/16-products-pricing-and-settings.md) | Prices, lead times, delivery fee | Built |

## Platform
| # | Spec | Summary | Status |
|---|---|---|---|
| 10 | [Order lifecycle](specs/10-order-lifecycle.md) | State machine, gates and audit log | Built, unit-tested |
| 18 | [Private file storage](specs/18-file-storage.md) | Private Supabase bucket, authorised file delivery | Built |
| 19 | [Notifications](specs/19-notifications.md) | SMS adapter and message triggers | Built (console stub) |
| 20 | [Platform, security and data](specs/20-platform-security-and-data.md) | Stack, schema, RLS, secrets, quality gates | Built |

## How the pieces fit
```
Customer: catalog → studio → cart → verify phone → checkout → pay (MoMo) → track
                         │                                   │
                  checks + print files                 order PAID
                                                             ▼
Operator: queues → order page → route to partner → [proof if needed] → production → QC → deliver
                                                             │
                                              state machine (10) enforces every step
```

## Reading order
- New to the project: this page, then `docs/MVP_SCOPE.md`, then specs 10, 07 and 09 (the rules that matter most).
- Building a feature: its spec, then 10 (lifecycle) and 20 (security).
- Connecting real providers: specs 07 (payments), 19 (SMS) and 20 (environment).

## Before public launch (collected from the specs)
Payment provider and keys (07) · SMS provider and sender id, and `DEV_SHOW_OTP=false` (05, 19) · real product photos, print-area dimensions and partner costs (01, 03, 15) · delivery zones and courier (06, 13) · reviewed policy text (06, 14) · domain, monitoring and backups (20).

## Keeping these specs current
Change the spec in the same commit as the behaviour it describes. New features get the next number, a file in `specs/`, and a row in the table above.

## Spec format
Each spec has: status and code locations, purpose, requirements and rules, acceptance criteria, and what is deliberately out of the MVP or still open.

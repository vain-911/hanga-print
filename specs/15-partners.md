# 15 · Printing partners (internal)

**Status:** Built · **Area:** Operator · **Code:** `src/app/admin/(console)/partners/page.tsx`, `src/app/admin/(console)/actions.ts` (`savePartner`), table `partners`

## Purpose
Keep a simple directory of the workshops that produce orders. Partners stay **abstract**: HangaPrint is the only brand the customer ever sees, and there is no marketplace, partner login or partner-facing feature in the MVP.

## Requirements
1. Operator can add and edit partners with: name (required, at least 2 characters), contact name, phone, location, capabilities (comma-separated tags such as "DTF apparel", "mugs"), notes, and an **active** flag.
2. Only active partners can be selected when routing an order. Deactivating a partner does not change orders already routed to them.
3. Partner phone is used to build a WhatsApp link from the order page.
4. Partner data is operator-only. It is never included in any customer page, API response, SMS or file name.

## Out of scope on purpose
Partner portal and logins · automatic job offers or bidding · quantity split across partners · partner ratings · settlement ledger and payouts (tracked in a spreadsheet) · partner-specific price lists.

## Data used elsewhere
Order records store `partnerId`, `partnerCost` (agreed cost) and `partnerDueAt`; these feed the margin KPI and overdue hints (see 12, 13).

## Acceptance criteria
- A new partner appears in the routing dropdown immediately.
- An inactive partner is not offered for routing.
- Searching the customer order page source for the partner name finds nothing.

## Seed data
Local development seeds two demo partners. Production starts with none; the operator adds real partners before routing the first order.

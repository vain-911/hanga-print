# 17 · Group and business quote requests

**Status:** Built · **Area:** Customer + Operator · **Code:** `src/app/(shop)/bulk/` (`page.tsx`, `actions.ts`), `src/app/admin/(console)/quotes/page.tsx`, `setQuoteStatus` in `src/app/admin/(console)/actions.ts`, table `quote_requests`

## Purpose
Capture demand for team, school, event and company orders without building bulk pricing, partner allocation or proofs into the MVP. The operator quotes by phone/WhatsApp and, if won, handles it manually or as a normal order.

## Customer form (`/bulk`)
| Field | Rule |
|---|---|
| Name | 2 to 80 characters |
| Phone | Valid Rwandan mobile number |
| Organisation | optional, up to 120 |
| Product | required, 2 to 80 characters |
| Quantity | whole number, **10** to **100,000** |
| Deadline | optional text, up to 40 characters |
| Notes | optional, up to 1,500 characters |

On success the customer sees a confirmation that the team will contact them. No account or OTP is needed.

## Operator side (`/admin/quotes`)
- List of requests with contact details and notes, newest first.
- Requests start at `NEW`. Operators can select `NEW`, `CONTACTED`, `QUOTED`, `WON` or `LOST` directly as the conversation progresses.
- The count of `NEW` requests appears on the overview KPIs.

## Rules
- Single-line quantities above 24 in the studio direct customers to this form.
- Group orders always get a proof when processed as orders (see 09).

## Acceptance criteria
- A quantity outside 10–100,000 and overlong text are refused with field-specific feedback.
- A submitted request appears in the console with status `NEW`.
- Only an admin can change the status.

## Not in MVP
Automatic quote calculation, quote documents, converting a quote into an order with one click, email notifications to the operator (the overview count is the alert for now).

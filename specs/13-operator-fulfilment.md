# 13 · Operator order handling and fulfilment

**Status:** Built · **Area:** Operator · **Code:** `src/app/admin/(console)/orders/[id]/` (`page.tsx`, `actions.ts`, `Forms.tsx`), `src/lib/orders/service.ts`, `src/app/api/admin/file`, tables `orders`, `qc_checks`, `order_events`

## Purpose
Give the operator everything needed to take an order from "paid" to "delivered" on one page: what to print, who prints it, what quality was checked, and where it is.

## Order page contents
- Header: order number, placed time, customer name, status and proof badges.
- A **Next step** panel that always names the one thing to do now and shows only the buttons that are currently allowed.
- **Items & print files:** mockup preview, colour, size, quantity, price breakdown, lowest DPI, download buttons for the print PNG per side and for the original uploads.
- **Customer:** phone with WhatsApp link, delivery address or pickup, "Copy tracking link".
- **Production partner (internal):** assigned partner, agreed cost, due date, product margin, "Copy job sheet" and a WhatsApp deep link to the partner.
- **Payment:** subtotal, delivery, total, captured amount, payment attempts with provider reference and status, refund controls.
- **Timeline:** every event with time and actor; the operator can add an **internal note** (never shown to the customer).

## Actions
1. **Route to partner:** choose an active partner, enter the agreed cost (whole RWF, optional) and due date. Re-routing is allowed until dispatch and is logged.
2. **Job sheet:** generated text (order number, each item with quantity, product, colour, size and printed sides, due date, agreed cost, and a reminder to send a photo when done) ready to paste into WhatsApp/SMS to the partner. Print files are sent separately from the download buttons.
3. **Start production:** gated, see 10. Customer sees "Printing has started".
4. **Send to QC** when the partner returns the goods.
5. **QC result:** **Pass** or **Fail**, notes (required, at least 3 characters, on fail) and an optional photo (PNG/JPG/WEBP, up to 10 MB). Fail returns the order to production with the reason on the timeline. Pass moves to **Ready for pickup** or **Out for delivery** depending on fulfilment and SMSes the customer.
6. **Courier reference:** free text (rider name, phone, reference) saved on the order.
7. **Complete:** marks "Delivered" or "Collected", optional delivery note (internal), SMS thank-you.

## Rules
- Partner cost and margin are operator-only. They never appear on customer pages or messages.
- An empty optional photo field is treated as "no photo", not as an error.
- Every action is atomic and creates a timeline entry.

## Acceptance criteria
- End-to-end happy path: paid → route → production → QC pass → delivery → completed, without errors (verified by the scripted browser test).
- QC fail without notes is refused.
- The job sheet contains no customer name, phone number or address.

## Not in MVP
Splitting one order across several partners, partner login or status updates by partner, courier integration, label printing.

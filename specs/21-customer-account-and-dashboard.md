# 21 · Optional customer account and dashboard

**Status:** Built · **Area:** Customer · **Code:** `src/app/(shop)/account/`, `src/app/(shop)/pay/[id]/`, `src/lib/session.ts`, table `customers`

## Purpose
Give repeat customers one place to see their orders and manage their profile while letting anyone buy and track an order as a guest.

## Requirements

1. Signed-out shoppers can reach **Account** and **Track order** from navigation. Once signed in, customers find **Track order** in **Account**, where it opens their order list. Both entry points use the existing Rwandan mobile-number and SMS code flow (05).
2. Checkout always verifies the mobile number. Verification creates or reuses a customer record and session for order ownership. Account setup is a separate, explicit choice.
3. Guests can choose **Create an account** from the signed-out account page or **Set up account** after a successful payment. Saving a name of 2–80 characters activates the account. The setup screen includes **Continue without an account**. Signed-in order history shows the customer's orders, and tracking remains the primary action after payment.
4. An account includes a dashboard with **All orders**, **In progress**, and **Past orders**. In-progress orders include unpaid and open orders. Completed and cancelled orders appear under Past orders. Each order shows its reference, date, fulfilment method, total, and customer-facing status, with a link to its detail.
5. The profile shows the verified phone number and lets customers save a name. The saved name prefills checkout. A different name entered at checkout belongs to that order and does not change the saved account name.
6. Verified guests retain phone-based order lookup. The private tracking link (08) opens its order without a session. Earlier orders are visible after account setup with the same verified phone.
7. Sign-out clears the customer session. A customer can use a new SMS code to regain access.
8. First-time signed-out visitors to the storefront see a welcome screen with **Sign up**, **Sign in**, and **Skip** in the bottom-right corner. Sign-up starts voluntary account setup, sign-in opens phone verification, and Skip opens the storefront. The selection is remembered in that browser. Signed-in shoppers and visitors following a direct link to a product, order, or checkout can continue straight to that page.
9. The dashboard highlights the latest in-progress order that needs payment or proof review, or the latest in-progress order when none need action. The highlighted order links to the relevant payment, proof, or tracking screen. Customers with no orders can start a design from the order history.

## Data and access

- `customers.account_created_at` is null for guest identities and stores the opt-in timestamp for enrolled accounts. The migration leaves existing customer records as guests.
- Dashboard reads and profile changes are scoped to the verified customer session. Dashboard order links use session ownership, while SMS links continue to use their own order token.
- The account stays passwordless. Order ownership and order records remain unchanged when a customer activates an account or edits their name.

## Acceptance criteria

- A customer places, pays for, and tracks an order after phone verification without creating an account.
- That guest can skip the setup prompt and still find their order, or opt in and see the same order immediately.
- An enrolled customer can edit and save their name, sign out, then sign in again to see the saved profile.
- Another verified phone cannot see the first customer's orders or open their order detail by ID alone.
- In-progress and past order filters reflect the order lifecycle.
- Skipping or choosing an account action dismisses the first-visit screen on subsequent storefront visits in the same browser.

## Not in scope
Changing the verified phone, saved addresses, password or email sign-in, saved payment methods, and marketing preferences.

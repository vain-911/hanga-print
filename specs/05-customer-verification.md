# 05 · Customer verification (phone OTP)

**Status:** Built (SMS delivery is a console stub) · **Area:** Customer · **Code:** `src/lib/otp.ts`, `src/lib/phone.ts`, `src/lib/session.ts`, `src/app/api/otp/send`, `src/app/api/otp/verify`, `src/components/shop/PhoneVerify.tsx`, `src/app/(shop)/account/`, tables `customers`, `otp_codes`

## Purpose
Identify customers by their mobile number without passwords. The verified phone is the customer's identity for orders, payment prompts and SMS updates.

## Requirements
1. **Phone format:** Rwandan mobile numbers (078, 079, 072, 073 prefixes) accepted as `07XXXXXXXX` or international form, normalised to a single stored format. Anything else is rejected.
2. **Send code:** a 6-digit code, valid for 10 minutes, sent by SMS. Maximum **3 codes per phone per 10 minutes**.
3. **Verify code:** maximum **5 wrong attempts** per code, after which it is locked. A used code cannot be reused.
4. Codes are stored only as a salted SHA-256 hash.
5. On success a customer identity is created (or found by phone) and a signed session cookie `hh_c` is set: httpOnly, `SameSite=Lax`, secure in production, **30 days**.
6. **Order lookup and optional account** (`/account`): a verified guest can see their orders and sign out (`POST /api/logout`). Setting up an account is an explicit step after verification (21).
7. **Dev convenience:** while `SMS_PROVIDER=console` and `DEV_SHOW_OTP` is not `false`, the code is shown on screen. This must be turned off before launch.

## Acceptance criteria
- A fourth code request within 10 minutes is refused with a friendly message.
- Six wrong attempts lock the code; the right code afterwards is also refused.
- An expired code returns "expired" and offers a new code.
- Two customers cannot see each other's orders.

## Open items
Real SMS provider and sender ID; OTP delivery fallback (WhatsApp) if SMS is unreliable.

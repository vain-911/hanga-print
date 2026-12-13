# 05 · Customer authentication and phone verification

**Area:** Customer · **Code:** `src/lib/otp.ts`, `src/lib/session.ts`, `src/lib/customer-credentials.ts`, `src/app/api/otp/`, `src/app/(shop)/account/`

## Requirements

1. Routinely sign in with a normalized Rwandan mobile number and password. Signup and one-time enrollment of an existing passwordless account verify phone ownership before setting credentials.
2. Checkout can use a password-authenticated account or a short-lived guest verification tied to the browser cart. Guest verification grants neither account history nor credential changes. Private order links support guest tracking.
3. SMS codes expire after 10 minutes. Send at most three codes per phone across purposes in 10 minutes. A resend supersedes earlier codes for the same purpose. Each code applies to its issued purpose, accepts no more than five failed attempts, and succeeds at most once.
4. Store salted password hashes, require 15–128 Unicode code points, and screen common passwords. Rate-limit sign-in and recovery attempts. Accept password-manager entry and paste.
5. Issue a one-time recovery code at enrollment and a replacement after reset. Store only its digest. The customer can replace a lost recovery code from their profile by confirming their password. Reset uses the recovery code without SMS, invalidates existing account sessions, and returns the customer to sign-in. Guest access and operator sessions use separate credentials.
6. Only the local sandbox exposes OTPs on screen. The hosted app requires a configured SMS transport to issue signup and guest checkout codes.

## Acceptance criteria

- **AUTH-LOGIN:** A returning customer signs in without an SMS request.
- **AUTH-SCOPE:** Guest verification cannot read an account, activate it, reset a password, or open an order by ID.
- **AUTH-OTP:** Expired, superseded, locked, and consumed codes are refused. Concurrent verification accepts a code once.
- **AUTH-RECOVERY:** Reset consumes the recovery code, generates a replacement, invalidates prior sessions, and requires a new password sign-in.
- **AUTH-RETRY:** A disconnected customer can retry sending or verifying a code without reloading checkout.

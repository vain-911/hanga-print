# 11 · Operator access (admin sign-in)

**Status:** Built · **Area:** Operator · **Code:** `src/app/admin/login/`, `src/middleware.ts`, `src/lib/session.ts` (`getAdminSession`), `src/lib/admin.ts` (`requireAdmin`), `src/lib/supabase/`, table `admin_users`

## Purpose
Only the HangaPrint operator can reach the console, orders, customer contact details and private files.

## Requirements
1. Console lives under `/admin`. Unauthenticated visits redirect to `/admin/login`.
2. **Production mode (Supabase Auth):** email + password via Supabase Auth. After sign-in, the session is validated with `getClaims()` and the email must exist in `admin_users`; a valid Supabase user not in that table is refused. Sessions are refreshed by `middleware.ts` on `/admin/*`.
3. **Local mode** (no Supabase env vars): email and password from `ADMIN_EMAIL` / `ADMIN_PASSWORD` are seeded as a bcrypt-hashed operator; a signed `hh_a` cookie (httpOnly, `SameSite=Strict`, 12 hours) holds the session.
4. Every server action and admin API route calls `requireAdmin()` itself; it does not rely on the middleware alone.
5. Sign out ends the session in either mode.
6. One role only: **admin**. Operators are created in the Supabase dashboard (Authentication → Add user) and added to `admin_users`.

## Rules
- Admin-only file downloads (`/api/admin/file`) return `401` without a session.
- The Supabase secret key is used server-side only and never sent to the browser. Only `NEXT_PUBLIC_*` variables reach the client.
- The default local password `ChangeMe123!` is for development only and must not be used in production.

## Acceptance criteria
- Visiting `/admin` signed out redirects to login.
- A Supabase-authenticated user whose email is not in `admin_users` cannot enter.
- Calling an admin server action without a session fails.

## Not in MVP
Multiple roles and permissions, MFA, audit of logins, password reset UI (use the Supabase dashboard).

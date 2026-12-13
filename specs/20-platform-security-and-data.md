# 20 · Platform, security and data

**Status:** Built · **Area:** Platform · **Code:** `src/db/`, `supabase/migrations/`, `drizzle/`, `src/lib/supabase/`, `src/middleware.ts`, `next.config.mjs`, `.env.example`

## Purpose
Describe the shared foundations every feature relies on, so security and data decisions are in one place.

## Stack
- **Next.js 15** (App Router, server actions, route handlers), React 19, TypeScript 5.9, Tailwind 3, Fabric.js for artwork editing and Three.js for the live product preview.
- **Supabase**: Postgres (project `hanga-print`, region eu-west-1), Auth (operator sign-in), private Storage bucket.
- **Drizzle ORM**. Production uses `postgres-js` over the Supabase **transaction pooler** (`prepare: false`, pool size from `DB_POOL_MAX`, default 5). Local development and tests use embedded **PGlite** in `./.data`, so no installation is needed.
- Hosting target: Vercel (storefront, console and API in one deployable).
- The manifest uses exact versions and compatible ranges. CI installs the committed lockfile with `npm ci`.

## Data
- 19 tables: `products`, `customers`, `customer_auth_limits`, `otp_codes`, `designs`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `payment_events`, `proofs`, `qc_checks`, `refunds`, `order_events`, `partners`, `quote_requests`, `admin_users`, `settings`.
- Money is **integer RWF**. Timestamps are UTC and displayed in Africa/Kigali.
- Customer rows are created for verified guest identities. A nullable `customers.account_created_at` records explicit account opt-in (21).
- Orders keep snapshots (price, product name, colour name) so later catalogue edits do not rewrite history.
- Indexes cover order lookups by customer and status, per-order child tables, cart items and quote status; idempotency and order number are unique.

## Security model
1. **The database is not exposed to browsers.** Row-level security is enabled on every public table with **no policies**, and all privileges are revoked from `anon` and `authenticated`, including default privileges for future tables. The app reaches data only through server code. Verify hosted privileges after applying each migration.
2. **Secrets:** `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `SESSION_SECRET`, `PAYMENT_WEBHOOK_SECRET` and Twilio credentials live only in server environment variables. Only `NEXT_PUBLIC_SUPABASE_URL` and the publishable key reach the browser. `.env` files are git-ignored.
3. **Sessions:** password-authenticated customer sessions (`hh_c`, 30 days), guest checkout (`hh_guest`, 20 minutes), and enrollment (`hh_enroll`, 10 minutes) use separate signed, httpOnly cookies. Local operator sessions (`hh_a`, 12 hours) and hosted Supabase operator authentication remain independent.
4. **Authorisation is enforced in server code** at every action, route and file download (see 08, 11, 18). Tokens are compared in constant time.
5. **Payments:** signed webhooks, idempotent event storage, amount and currency verification (see 07).
6. **Abuse limits:** OTP rate and attempt limits (05); quantity cap and size limits (02, 18).
7. **Customer credentials:** password hashes and recovery-code digests are server-only. Password recovery increments the customer session version. Customer authentication rate limits persist across app instances.
8. **Input validation** with zod on checkout, designs, quotes and admin forms.

## Environment variables
See `.env.example` for the full list and comments. Production needs at minimum: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL` (pooler, port 6543), `SESSION_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `APP_URL`, `ADMIN_EMAIL`, and the hosted SMS settings in spec 19. Keep `DEV_SHOW_OTP=false` in hosted environments.

## Migrations
The schema is defined in `src/db/schema.ts`. `drizzle/` holds the generated SQL for local development. `supabase/migrations/20261211114248_init.sql` adds RLS, privilege revocation and the storage bucket. Its version matches the Supabase project's migration history. The optional account migration adds a nullable activation timestamp without changing existing customer ownership or access rules. The customer password migration adds credentials, scoped OTPs, private rate limits and the artwork ownership lookup index.

## Quality gates
CI runs spec checks, lint, typecheck, unit tests, local database setup, the production build and the sandbox browser journey. Unit tests cover the order rules, pricing, phone numbers and tee surface mapping. The browser journey exercises both studios, checkout retry, payment, account recovery and operator fulfilment. See the [CI workflow](../.github/workflows/ci.yml) and [sandbox order test](../scripts/sandbox-order.mjs).

## Open items before launch
Real payment provider and hosted SMS sender verification; custom domain and `APP_URL`; error monitoring and uptime alerts; database backups policy (Supabase plan dependent); legal text for terms, privacy and refunds; load check of the studio on low-end Android phones.

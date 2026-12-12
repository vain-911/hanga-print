# 20 · Platform, security and data

**Status:** Built · **Area:** Platform · **Code:** `src/db/`, `supabase/migrations/`, `drizzle/`, `src/lib/supabase/`, `src/middleware.ts`, `next.config.mjs`, `.env.example`

## Purpose
Describe the shared foundations every feature relies on, so security and data decisions are in one place.

## Stack
- **Next.js 15** (App Router, server actions, route handlers), React 19, TypeScript 5.9 (pinned), Tailwind 3.
- **Supabase**: Postgres (project `hanga-print`, region eu-west-1), Auth (operator sign-in), private Storage bucket.
- **Drizzle ORM**. Production uses `postgres-js` over the Supabase **transaction pooler** (`prepare: false`, pool size from `DB_POOL_MAX`, default 5). Local development and tests use embedded **PGlite** in `./.data`, so no installation is needed.
- Hosting target: Vercel (storefront, console and API in one deployable).
- Dependencies are pinned exactly and the lockfile is committed.

## Data
- 18 tables: `products`, `customers`, `otp_codes`, `designs`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `payment_events`, `proofs`, `qc_checks`, `refunds`, `order_events`, `partners`, `quote_requests`, `admin_users`, `settings`.
- Money is **integer RWF**. Timestamps are UTC and displayed in Africa/Kigali.
- Customer rows are created for verified guest identities. A nullable `customers.account_created_at` records explicit account opt-in (21).
- Orders keep snapshots (price, product name, colour name) so later catalogue edits do not rewrite history.
- Indexes cover order lookups by customer and status, per-order child tables, cart items and quote status; idempotency and order number are unique.

## Security model
1. **The database is not exposed to browsers.** Row-level security is enabled on every public table with **no policies**, and all privileges are revoked from `anon` and `authenticated`, including default privileges for future tables. The app reaches data only through server code. (The Supabase advisor reports "RLS enabled, no policy" as INFO on all 18 tables; this is intentional.)
2. **Secrets:** `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `SESSION_SECRET` and `PAYMENT_WEBHOOK_SECRET` live only in server environment variables. Only `NEXT_PUBLIC_SUPABASE_URL` and the publishable key reach the browser. `.env` files are git-ignored.
3. **Sessions:** customer (`hh_c`, 30 days) and local admin (`hh_a`, 12 h) are signed JWTs in httpOnly cookies; production admin uses Supabase Auth.
4. **Authorisation is enforced in server code** at every action, route and file download (see 08, 11, 18). Tokens are compared in constant time.
5. **Payments:** signed webhooks, idempotent event storage, amount and currency verification (see 07).
6. **Abuse limits:** OTP rate and attempt limits (05); quantity cap and size limits (02, 18).
7. **Input validation** with zod on checkout, designs, quotes and admin forms.

## Environment variables
See `.env.example` for the full list and comments. Production needs at minimum: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL` (pooler, port 6543), `SESSION_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `APP_URL`, `ADMIN_EMAIL`, with `DEV_SHOW_OTP=false` once real SMS exists.

## Migrations
The schema is defined in `src/db/schema.ts`. `drizzle/` holds the generated SQL for local development. `supabase/migrations/20261211114248_init.sql` adds RLS, privilege revocation and the storage bucket. Its version matches the Supabase project's migration history. The optional account migration adds a nullable activation timestamp without changing existing customer ownership or access rules.

## Quality gates
`npm run typecheck`, `npm test` (state machine, pricing, phone), `npm run build`, and the scripted end-to-end flow (design → guest checkout → sandbox payment → optional account and order isolation → operator fulfilment → delivered).

## Open items before launch
Real payment and SMS providers; custom domain and `APP_URL`; error monitoring and uptime alerts; database backups policy (Supabase plan dependent); legal text for terms, privacy and refunds; load check of the studio on low-end Android phones.

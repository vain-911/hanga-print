# HangaPrint

Single-brand print-on-demand shop for Kigali. Customers customise T-shirts and mugs, pay with Mobile Money, and receive a quality-checked product. The operator routes each order to a printing partner behind the scenes.

- Product scope: [`docs/MVP_SCOPE.md`](docs/MVP_SCOPE.md)
- Feature specifications: [`specs.md`](specs.md)

## Stack
Next.js 15 (App Router, server actions) · React 19 · TypeScript · Tailwind · Drizzle ORM · Supabase (Postgres, Auth, private Storage) · Fabric.js studio.

## Run locally (no accounts needed)
```bash
npm install
cp .env.example .env.local      # leave DATABASE_URL and SUPABASE_SECRET_KEY empty
npm run setup                   # embedded dev database, seed products, operator and demo partners
npm run dev                     # http://localhost:3000
```
Local mode uses an embedded PGlite database in `./.data`, files in `./storage`, and a local operator login (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from your env file). Phone codes are shown on screen and payments use the sandbox simulator.

Operator console: `/admin`.

## Checks
```bash
npm run typecheck
npm test
npm run build
```

## Deploy (Vercel + Supabase)
1. The schema is in `supabase/migrations/`. It has already been applied to the `hanga-print` project; for a new project, run that SQL in the Supabase SQL editor. It enables row-level security on every table and creates the private `private-files` bucket.
2. In Vercel, set the environment variables from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (public)
   - `SUPABASE_SECRET_KEY` (**server only**, never prefix with `NEXT_PUBLIC_`)
   - `DATABASE_URL`: Supabase Dashboard → Connect → **Transaction pooler** URI (port 6543), with your database password
   - `SESSION_SECRET`, `PAYMENT_WEBHOOK_SECRET`: long random strings
   - `APP_URL`: your public URL; `ADMIN_EMAIL`: operator email
3. Create the operator in Supabase Dashboard → Authentication → Add user, with the same email as `ADMIN_EMAIL`.
4. Seed once against production: `npm run setup` with the production env loaded (adds products, settings and the `admin_users` row; it does not run migrations in Supabase mode).
5. Before real customers: connect a real Mobile Money provider and SMS provider, and set `DEV_SHOW_OTP=false`. See specs 07 and 19.

## Security notes
Never commit `.env` files. The database is not exposed to browsers (RLS on, no policies); all data access goes through server code. See [`specs/20-platform-security-and-data.md`](specs/20-platform-security-and-data.md).

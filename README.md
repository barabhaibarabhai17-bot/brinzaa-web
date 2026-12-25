# BRINZAA — Official E-Commerce Website

Premium, production-ready e-commerce storefront and admin platform for **BRINZAA** (*"Powerful Cleaning. Freshness You Can Feel."*), built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase** (PostgreSQL + Auth + Storage).

## Quick Start (Local)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
3. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env.local` if running in local fallback mode before connecting Supabase.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

> When `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are blank, the platform automatically uses a persistent local JSON store (`.brinzaa-data/store.json`) so every workflow (products, cart, COD checkout, order tracking, review moderation, newsletter, FAQs, website settings, and admin dashboard) works immediately.

## Connecting Supabase (Production Database, Auth & Storage)

1. Create a new project in [Supabase](https://supabase.com/).
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the **Supabase SQL Editor**.
3. Create a public Storage bucket named `product-images` for product photography uploads.
4. Populate these environment variables in `.env.local` (and your hosting provider):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only — never expose in client code)
5. Register your admin account, then set `role = 'admin'` in `public.user_profiles` for that user.

## Online Payment Gateway Setup (Pakistan)

- Cash on Delivery (COD) is enabled and works end-to-end out of the box.
- Online payment intentionally **does not simulate fake success**.
- Complete merchant onboarding with a supported Pakistani gateway (e.g., **Safepay**, **PayFast**, **JazzCash**, or **EasyPaisa**), set `PAYMENT_GATEWAY_*` env vars, and finalize the redirect mapping in `src/lib/payments/gateway.ts`.
- Webhook signature verification lives at `POST /api/payments/webhook`.

## Client Assets & Details to Supply Before Launch

Where client details were not yet provided, clean editable placeholders are in place (zero fake reviews, zero invented certifications, zero unverified claims):

1. Final product photography (replacing or confirming starter studio images in `public/images/`).
2. Official pack sizes, SKUs, PKR prices, stock quantities, and usage instructions (editable in `/admin` → Products).
3. Official factory/office address, customer support phone, email, and social media URLs (editable in `/admin` → Website & FAQs).
4. Finalized brand story copy and real factory/team photos (editable in `/admin` → Website & FAQs).
5. Legal review of `/privacy` and `/terms`.
6. Payment gateway merchant credentials for live online payments.

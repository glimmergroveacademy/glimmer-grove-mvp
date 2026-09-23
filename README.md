# Glimmer Grove Academy MVP

A responsive, installable web-app prototype for 拾光中文学校 / Glimmer Grove Academy.

## Included flows

- Parent dashboard, course browsing, application submission and review status
- Admin review workflow: start review, accept, waitlist, decline, withdraw
- Payment opens only after acceptance; no payment link is shown during initial registration/application
- Chinese classes and approved transport may use monthly billing; all other courses are charged full-semester
- Morning Star-inspired billing model: invoices, payments, reminders, deposits, payment imports
- QuickPay/Zelle manual confirmation path, with optional Stripe Checkout route
- Invoice history with printable/PDF-friendly invoice
- Parent/teacher class messaging
- Private-class gallery UI with local photo previews
- Teacher dashboard and roster
- Teacher homework/photo/video module shape for weekly updates
- Admin dashboard, course management, applications and enrollment overview
- Role switcher and responsive mobile navigation
- PWA manifest for “Add to Home Screen” testing

## Run locally

```bash
npm install
npm run dev
```

Then open `http://localhost:4173`.

The visual styles are in `src/styles.css`; application behavior and demo data are in `app.js`.
The app now runs through Next.js, so Vercel-style API routes are available during local development.

## Vercel + Supabase path

This repo is still frontend-first, but it now includes the production integration scaffolding:

- `supabase/schema.sql` creates the core tables, roles, application workflow, Morning Star-style billing tables and Row Level Security policies.
- `.env.example` lists the Vercel/Supabase/Stripe/Zelle variables.
- `src/config.js` controls demo vs connected mode.
- `src/supabaseClient.js` is the browser Supabase client entrypoint.
- `app/api/create-checkout-session/route.js` is the Vercel/Next route for Stripe Checkout or Zelle fallback.
- `app/api/stripe-webhook/route.js` verifies Stripe webhooks and marks invoices paid in Supabase.

For the first live school version, set `PAYMENT_MODE=zelle`. That keeps costs low: the system generates invoices and payment instructions, then an admin manually confirms received Zelle/QuickPay payments.

Admins set the full-semester tuition when creating courses. Each term has `billing_months`, used to split Chinese tuition into monthly invoices; non-Chinese courses remain full-semester even when a family also has a monthly Chinese or transport invoice.

The intended admissions flow is:

```text
Parent registers
  -> Student application submitted
  -> Admin reviews application
  -> Admin accepts / waitlists / declines
  -> Only accepted applications can open payment
  -> Invoice created
  -> QuickPay/Zelle manual confirmation or Stripe Checkout
  -> Invoice marked paid in billing
  -> Admin finalizes enrollment
```

The important security rule is enforced in both UI design and API shape: payment should only be created when the application status is `payment_open`, `invoiced`, `paid`, or `enrolled`. Payment confirmation updates invoices and payments only; enrollment is a separate admin action.

When you are ready for card payments, set `PAYMENT_MODE=stripe`, add the Stripe keys in Vercel, and configure the webhook URL:

```text
https://your-vercel-domain.vercel.app/api/stripe-webhook
```

## Supabase setup checklist

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL editor.
3. Create a private Storage bucket for class media and homework files.
4. Copy `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` into Vercel.
5. Copy `SUPABASE_SERVICE_ROLE_KEY` into Vercel only as a server-side secret.
6. Set `NEXT_PUBLIC_SITE_URL=https://glimmer-grove-mvp.vercel.app` in Vercel.
7. In Supabase Auth URL Configuration, set Site URL to `https://glimmer-grove-mvp.vercel.app` and add `https://glimmer-grove-mvp.vercel.app/reset-password` to Redirect URLs.
8. Create the first admin user in Supabase Auth, then update `public.profiles.role` to `admin`.
9. Keep `PAYMENT_MODE=zelle` until Stripe is configured and tested.

## Production integration boundary

This repository is intentionally a frontend-first MVP with demo state. Before accepting real registrations:

1. Replace demo arrays in `app.js` with Supabase queries for `applications`, `application_course_choices`, `invoices`, and `teacher_weekly_updates`.
2. Add Supabase Auth UI and keep role-based Row Level Security for `parent`, `teacher`, and `admin`.
3. Store photos in a private Supabase Storage bucket and serve only short-lived signed URLs.
4. Create Stripe Checkout sessions server-side; never expose the Stripe secret key to the browser.
5. Confirm enrollment only after a verified Stripe webhook such as `checkout.session.completed` or `invoice.paid`.
6. Configure transactional email and a data-retention policy.

No real payment information is collected by this demo.

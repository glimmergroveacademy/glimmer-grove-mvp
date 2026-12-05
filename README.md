# Glimmer Grove Academy MVP

A responsive, installable web-app prototype for 拾光中文学校 / Glimmer Grove Academy.

Production: https://glimmer-grove-mvp.vercel.app
Repository: https://github.com/glimmergroveacademy/glimmer-grove-mvp

The original `glimmer-grove-mvp.vercel.app` address is now assigned to the
current `glimmergroveacademy/glimmer-grove-mvp` Vercel project.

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
- Teacher dashboard and roster share active enrollments; student totals count
  each child once across assigned courses and never substitute example students.
- Teacher homework/photo/video module shape for weekly updates
- Admin dashboard, course management, applications and enrollment overview
- Role switcher and responsive mobile navigation
- PWA manifest for “Add to Home Screen” testing

## Course tuition fields (2026-11-26)

The course form requires semester tuition and offers optional monthly tuition,
independently of course category. An empty monthly amount disables monthly payment
for that course. Book/material fees continue using `book_fee_cents`.

Before deploying these fields to an existing Supabase project, apply
`supabase/migrations/20261126_course_tuition_options.sql`. This adds nullable
`semester_tuition_cents` and `monthly_tuition_cents` without rewriting existing
prices or invoices. Legacy Chinese courses retain their existing monthly price
and calculated semester price until saved with explicit amounts; other legacy
courses retain their semester price. Explicit semester tuition is used directly
and is never multiplied by the term length.

## Run locally

Before using course deletion with a connected Supabase project, apply
`supabase/migrations/20261204010000_course_deletion.sql`. Only admins can preview live
registration counts and confirm deletion with the exact stored course title.
The confirmation checks counts again before marking the course deleted. Deleted
courses cannot be edited or restored through the site, and are excluded from
catalogs, new applications, course copying, active teacher lists and channels.
Applications, enrollments, messages and financial history remain intact.
Admins can include deleted courses using the unchecked-by-default checkbox beside
the term selector. The enrollment summary shows open/closed/deleted status;
deleted cards only show a red deleted badge. Database guards block parent and
teacher writes, including messaging, homework, registration and payment actions.
An active card checkout must be cancelled before marking a course deleted.

Apply `supabase/migrations/20261204010400_transport_destinations.sql` for admin-managed
transport destinations by term. Semester fees are required; monthly fees are
optional. Seat type is chosen by the parent when applying for transport and is
required, with no preselected value. New requests snapshot destination pricing, so later
destination changes do not change historical charges. Legacy requests retain
their captured prices.

Apply `supabase/migrations/20261204010200_teacher_contact_details.sql` when publishing
teacher editing. Admins can change name, email, phone, WeChat and active status.
Email and phone are required on creation and edits; WeChat is optional. Existing
teacher records remain intact and require missing contact details when next edited.

Apply `supabase/migrations/20261204020000_teacher_preferred_name.sql` for the
optional parent-facing teacher display name. Admins manage it in the teacher
editor. Parent course cards, messages and homework (including downloads) use the
preferred name, falling back to “老师” if blank. Admin course selectors and the
teacher workspace continue to use the full name. No honorific is inferred.

Apply `supabase/migrations/20261204020100_teacher_self_profile.sql` after the
preferred-name migration for the teacher's My profile page. Active, linked
teachers can update their own phone, WeChat and preferred name through a scoped
RPC. Full name, email, active status, account binding and invitation fields remain
admin-managed; the self-service endpoint never accepts a teacher ID. A teacher
who is also a parent keeps their existing parent profile unchanged.

Apply `supabase/migrations/20261204030000_parent_profile.sql` for parent My profile,
opened from the top-right avatar. Email registration requires a phone number;
Google users and teacher-parent accounts fill any missing parent name and phone.
Parent navigation requires name, phone and login email only; a missing historical
profile-confirmation timestamp does not block access. Parent contact edits do not
change teacher records or children.
The parent name is read from profiles, and later child/application saves preserve
these edits instead of replacing them with stale sign-up metadata.

Avatars use the private `parent-avatars` bucket with per-user upload/read/delete
policies. Images are cropped to a square JPEG in the browser, then displayed with
short-lived signed URLs. Saving a new avatar removes the prior avatar; removing
an avatar restores initials. SVG files are rejected. Login emails are read-only
in the parent portal; changes require an administrator. SMS/phone verification
is not enabled by this change.

Apply `supabase/migrations/20261204040000_parent_invitations.sql` after the profile
migration. Parents with a confirmed email and complete profile can invite another
parent by email from My profile. The server uses the existing SMTP configuration
and the configured site URL (`/parent-join` must be allowed as an Auth redirect).
New recipients verify their email through the link and supply their own name,
phone and password; existing accounts retain their login. Only the other parent's
email is shown, without granting access to their personal profile.
Requests are limited to one per minute and five per 24 hours per sender, including
failed sends. Invitations never add a teacher role or change an existing password.

Then apply `supabase/migrations/20261204050000_shared_children.sql`. Invitations
require explicit selection of children created by the inviter. The recipient must
confirm the invitation after completing their own profile before any access is
granted. Multiple parents may be invited, with independent child selections.
Guardians share the same child, applications, enrollments, transport requests and
per-child invoices, including invoice items, payments and checkout. The account
that created the child controls sharing; shared guardians cannot forward access.
Adding/editing a child offers each prior invited email independently; pending
recipients receive access only after acceptance. Unchecking an email revokes that
child immediately, and reopening an accepted invitation does not restore access.
Personal profiles, private office messages and credit wallets are not shared;
each guardian can apply only their own credit to a shared child's invoice.
Mismatched invoice/application/enrollment child references fail closed. Sharing
is enforced in database policies, atomic save RPCs and server checkout routes.

Apply `supabase/migrations/20261204060000_parent_permission_levels.sql` next for
one permission tier per invited parent across all children shared by that owner.
New invitations default to `view`; `pay` also permits checkout and spending one's
own credit; `manage` also permits child edits, course applications, transport
requests and class messages. Sharing selections remain per child; the tier is
set only on the invited parent and is inherited by future shared children.
The owner can change it under My profile, immediately affecting all those children.
Existing full-management shares retain `manage` on migration. Read access stays
independent of write/payment access; RLS, RPC triggers and server payment checks
enforce the same levels. Renamed implementation helpers are not client-callable.

Apply `supabase/migrations/20261205010000_remove_shared_parent.sql` to add removal
from My profile > Shared parents. Confirmation revokes the selected parent's
access to every child shared by the caller, including read, edit and payment
access, and invalidates accepted, pending and in-flight outgoing invitations.
Child profiles, application/enrollment history, invoices, payments, accounts and
other guardians' access are preserved. Re-sharing requires a fresh invitation
and recipient acceptance; old links, permission edits and stale child forms
cannot restore access. A parent's incoming access to children owned by the other
account remains independent. Contact locks serialize removal with sharing and
acceptance; revoked invitation records remain stored for audit purposes.

Apply `supabase/migrations/20261205040000_emergency_contacts.sql` for the separate
family emergency-contact form below parent invitations. It requires 1–3 complete
name/phone/relationship rows when saving contacts. Each new child receives a copy
of those defaults; per-child edits and future family-default changes do not affect
siblings or existing children. Legacy single-contact fields stay readable and
are synchronized to the first saved contact. Family contacts are private profile
data; shared parents can see/edit only the child copies allowed by their tier.
Only name, phone and login email gate parent navigation. Emergency-contact saving
is independent of basic-profile saving and never adds a navigation prerequisite.

Apply `20261205050000_student_grade_advancement.sql` and then
`20261205050100_student_grade_cron.sql` from `supabase/migrations/` for annual
student grade advancement on August 1 in America/Chicago. Existing students are
anchored to the school year at installation; new students start with their entered
current grade. PreK advances to Kindergarten, then Grades 1–5, then 已毕业.
The database cron runs daily at 05:00 UTC (midnight locally on August 1), catches
up missed school years, and never advances a student twice in one school year.
Historical applications, enrollments and invoices are not rewritten. Unknown
grades remain unchanged. Manual grade changes reset the current-year anchor;
stale child forms must refresh before saving after an automatic advancement.
Child school options use the current term's transport destination names, with
Other retained. Birthdays are no longer collected; existing values stay stored.

Apply `20261205060000_required_student_health.sql` and then
`20261205061000_student_soft_deletion.sql` from `supabase/migrations/` for required
pediatrician/clinic, pediatrician phone and allergy information on child saves
(use None/无 for no allergies), and owner/admin-only confirmed child deletion.
Deletion requires the exact child name and is blocked if any course application,
enrollment, transport request or invoice exists, including historical records.
Eligible deleted children are hidden from daily lists and
cannot be edited, enrolled, shared anew, paid for or advanced to another grade.
Historical billing remains readable. Shared guardians cannot delete the owner's child. Existing
incomplete health records remain readable and do not block scheduled grade jobs;
their next profile save requires complete health information.

Apply `supabase/migrations/20261205070000_student_term_review.sql` to require a
child profile review before registering for each new term. A parent with manage
permission checks the confirmation box and saves the child profile. Profile save
and review are atomic, including new children. Reviews are per child and term,
shared by that child's managing guardians, and compare a snapshot of name, grade,
school, emergency contacts and health information. Changing relevant profile
details invalidates an old snapshot until confirmed again. Active-term changes
require a new review; stale-term saves roll back completely. Database triggers
enforce reviews for new course/Camp applications, added course choices, new or
reactivated enrollments and transport applications, while preserving historical
enrollments and allowing settlement of existing applications. No review is
automatically granted to existing children at deployment.

Apply `supabase/migrations/20261205080000_student_profile_stamps.sql` for the
administrator child review overview and append-only operation stamps. Every real
profile save records its actor identity, school-local display time, changed fields
and before/after snapshots; internal updates in one save coalesce into one stamp.
Every explicit term confirmation is retained separately, even without field
changes. Review names/emails are frozen at confirmation time. System grade changes
and empty-child deletion also produce stamps. Existing profiles receive a clearly
labelled baseline, while existing confirmations import their recorded actor/time;
earlier unrecorded edit actors are never invented. Only administrators can read
these stamps or the reviewer identity overview; parents retain the existing
email-only co-parent privacy model. The admin child list includes children without
applications and shows deduplicated transport school names instead of counts.
The same child overview is available from both Applications and Students.

Transport destination badges use locally hosted school artwork in
`public/school-logos/`; official page and image URLs are retained in its
`SOURCES.md`. School aliases resolve the former abbreviated names to the same
badge as the current full destination name. BASIS and Challenger display only the
left emblem from their official campus-site artwork. The homework page now shows only
stored homework and its download links, with an empty state when none is published.

Apply `supabase/migrations/20261205090000_current_transport_quotes.sql` for current
transport quotes. New requests must identify a configured active-term destination
and submit the displayed semester/monthly cents. The database locks that destination,
rejects missing/stale quotes and snapshots its authoritative name and fees. The
parent form resolves legacy school names to the active-term destination even when
using the child's default school, and never falls back to hardcoded prices.
Unconfigured schools show a contact-school notice; previous request and invoice
prices are unchanged. A rejected stale quote refreshes prices while retaining the
parent's destination, pickup note and seat choice for reconfirmation.

Apply `supabase/migrations/20261205020000_homework_file_uploads.sql` for real weekly
homework publishing. The teacher chooses a completion date with the native date
picker (default: next Monday in America/Chicago) and 1–5 files, up to 20 MB each.
PDF, Office documents, common images, TXT, MP3 and MP4 are supported. Publishing
uploads privately to `teacher-homework`, then atomically records the title, due
date and file metadata for that course/week. A same-week replacement archives
prior attachments; earlier weeks and legacy text homework remain stored.
Only active assigned teachers may publish; only course teachers, administrators
and parents of active enrolled children may download. Shared-parent view access
includes homework; removing that access also revokes attachment reads. Downloads
use authenticated requests rather than public or long-lived signed URLs. Storage
restrictions override old broad policies. Failed uploads clean up unreferenced
files; published attachments cannot be removed via client storage operations.
No homework emails are sent. Refreshing or returning to the browser preserves
an unfinished homework form instead of discarding selected files.

Apply `supabase/migrations/20261205030000_invite_parent_without_children.sql` to
allow email/permission invitations before adding children. Child selection is
optional in both the API and form. A recipient can register and accept with an
empty child list; this establishes the connection without granting any child
access. Later child saves explicitly select pending or accepted invited emails,
and inherit the existing parent-wide tier. Removing and re-inviting remains
protected: accepting a fresh empty invitation never restores old child grants.

Apply `supabase/migrations/20261204010300_teacher_invitations.sql` after the teacher
contact migration to enable manual invitations and additive teacher membership.
Creating or editing a teacher never sends email. Admins use Send invitation or
Resend invitation, with a one-minute cooldown. The server verifies admin access
before requesting an email authentication link; sending requires the public
Supabase settings and `NEXT_PUBLIC_SITE_URL`, with no service key in the browser.

Before publishing, add `https://<production-domain>/teacher-activate` to Supabase
Auth redirect URLs (query parameters must be supported) and keep ConfirmationURL
in the email template so the email contains a clickable activation link. New
teachers set their own password; an existing parent can keep their login method.
The verified recipient accepts the latest invitation to bind teacher membership.
Parent profiles, passwords, children, applications and invoices are not replaced.
The role selector switches interfaces; parent views include only their family.
Changing a teacher email or deactivating a teacher revokes the teacher binding;
re-enabling requires a new invitation. Invitation tests mock email delivery and
never send real emails.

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

### Registration fields, Credit and Stripe (2026-10-31)

Before deploying this version, run the entire file
`supabase/migrations/20261031_registration_credit_stripe.sql` in Supabase Dashboard
> SQL Editor > New query > Run. Run it after `schema.sql` for a new database too.
It preserves existing data and may be rerun. The migration adds eligible course
grades, emergency/pediatrician fields, carseat requirements and Credit transactions.

Admin > Billing supports school-issued Credit adjustments with a required reason.
Parents see their balance and history, and may apply available Credit to an open
invoice before paying. Credit is an invoice discount, not a cash payment, refund,
transfer or card top-up. Completed payments remain in payment history.

To test card payments, set `NEXT_PUBLIC_PAYMENT_MODE=stripe`,
`STRIPE_SECRET_KEY` to a Stripe test secret, `STRIPE_WEBHOOK_SECRET`,
`SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_SITE_URL` in the server environment.
The Supabase public URL and anon key must also be configured. Never expose server
secrets in a `NEXT_PUBLIC_` variable. Redeploy after environment changes.

Register `/api/stripe-webhook` in Stripe for `checkout.session.completed`,
`checkout.session.async_payment_succeeded` and `checkout.session.expired`.
For local testing use Stripe CLI forwarding to
`http://127.0.0.1:4173/api/stripe-webhook` and its signing secret. Test partial
payments, Credit plus card, cancellation and duplicate webhook delivery before
switching to live keys. Checkout uses the database balance and verified parent;
webhook recording is transactional and deduplicated. An active card checkout must
be cancelled before applying Credit, changing totals or recording manual payment.
The app includes a cancel-checkout button on invoices with an active checkout.

Run the focused server checks with `node --test tests/billing.test.mjs`.

This repository is intentionally a frontend-first MVP with demo state. Before accepting real registrations:

1. Replace demo arrays in `app.js` with Supabase queries for `applications`, `application_course_choices`, `invoices`, and `teacher_weekly_updates`.
2. Add Supabase Auth UI and keep role-based Row Level Security for `parent`, `teacher`, and `admin`.
3. Store photos in a private Supabase Storage bucket and serve only short-lived signed URLs.
4. Create Stripe Checkout sessions server-side; never expose the Stripe secret key to the browser.
5. Confirm enrollment only after a verified Stripe webhook such as `checkout.session.completed` or `invoice.paid`.
6. Configure transactional email and a data-retention policy.

No real payment information is collected by this demo.

-- Glimmer Grove Academy MVP schema for Supabase.
-- Run this in the Supabase SQL editor after creating a new project.
--
-- Design notes:
-- - Auth is Supabase Auth. public.profiles stores role/profile metadata only.
-- - Parents submit applications first. Applications do not create invoices.
-- - Admins review applications, then open payment for accepted applications.
-- - Only payment_open / invoiced / paid / enrolled applications may expose payment.
-- - Billing borrows Morning Star's mature invoice/payment/reminder shape.

create extension if not exists pgcrypto;

create type app_role as enum ('parent', 'teacher', 'admin');
create type application_status as enum (
  'submitted',
  'under_review',
  'accepted',
  'waitlisted',
  'declined',
  'payment_open',
  'invoiced',
  'paid',
  'enrolled',
  'withdrawn'
);
create type invoice_status as enum ('draft', 'unpaid', 'partial', 'paid', 'void');
create type invoice_category as enum ('course', 'bus', 'registration_fee', 'deposit', 'manual');
create type invoice_type as enum ('semester', 'monthly', 'one_time');
create type payment_provider as enum ('quickpay', 'zelle', 'stripe', 'manual');
create type payment_import_provider as enum ('boa_email', 'gmail', 'outlook', 'manual_email', 'csv');
create type payment_import_status as enum ('new', 'matched', 'confirmed', 'ignored', 'duplicate');
create type teacher_post_type as enum ('homework', 'media', 'text_update');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role app_role not null default 'parent',
  full_name text not null,
  email text not null default '',
  phone text,
  avatar_path text not null default '',
  parent_profile_completed_at timestamptz,
  emergency_contacts jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  year integer not null,
  season text not null,
  status text not null default 'active',
  starts_on date not null,
  ends_on date not null,
  application_open boolean not null default true,
  payment_open boolean not null default false,
  billing_months numeric(4,2) not null default 4.50,
  penalty_cents integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(year, season)
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  grade text not null,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id),
  grade_school_year integer not null default extract(year from (timezone('America/Chicago',now()) - interval '7 months'))::integer,
  birthdate date,
  notes text not null default '',
  bus_service boolean not null default false,
  elementary_school text not null default '',
  allergies text not null default '',
  emergency_contact_name text not null default '',
  emergency_contact_relationship text not null default '',
  emergency_contact_phone text not null default '',
  emergency_contacts jsonb not null default '[]'::jsonb,
  pediatrician_name text not null default '',
  pediatrician_phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.student_term_reviews (
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.terms(id) on delete cascade,
  reviewed_by uuid not null references public.profiles(id),
  reviewed_at timestamptz not null default now(),
  profile_snapshot jsonb not null,
  primary key(student_id,term_id)
);
alter table public.student_term_reviews enable row level security;

create table public.student_profile_stamps (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.students(id),
  term_id uuid references public.terms(id),
  event_type text not null check(event_type in ('profile_created','profile_updated','profile_deleted','term_reviewed','baseline','review_imported')),
  actor_id uuid,
  actor_name text not null,
  actor_email text not null default '',
  occurred_at timestamptz not null default now(),
  transaction_id bigint not null default txid_current(),
  changed_fields text[] not null default '{}',
  before_snapshot jsonb,
  after_snapshot jsonb not null
);
alter table public.student_profile_stamps enable row level security;

create unique index terms_only_one_active_idx
on public.terms ((status))
where status = 'active';

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null,
  preferred_name text not null default '',
  email text not null default '' constraint teachers_email_required check (length(trim(email)) > 0),
  phone text constraint teachers_phone_required check (phone is not null and length(trim(phone)) > 0),
  wechat text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms(id) on delete restrict,
  title text not null,
  category text not null,
  deleted_at timestamptz,
  eligible_grades text[] not null default '{}',
  teacher_id uuid references public.teachers(id) on delete set null,
  teacher_name text not null default 'TBD',
  weekday text not null default '',
  starts_at time,
  ends_at time,
  location text not null default '',
  description text not null default '',
  tuition_cents integer not null default 0,
  semester_tuition_cents integer check (semester_tuition_cents >= 0),
  monthly_tuition_cents integer check (monthly_tuition_cents >= 0),
  book_fee_cents integer not null default 0,
  clothing_fee_cents integer not null default 0,
  first_month_tuition_cents integer,
  last_month_tuition_cents integer,
  billing_type invoice_type not null default 'semester',
  capacity integer not null default 12,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.terms(id) on delete restrict,
  status application_status not null default 'submitted',
  requested_bus_service boolean not null default false,
  student_fee_type text not null default '',
  parent_notes text not null default '',
  admin_notes text not null default '',
  decision_reason text not null default '',
  submitted_at timestamptz not null default now(),
  review_started_at timestamptz,
  decided_at timestamptz,
  payment_opened_at timestamptz,
  enrolled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id, term_id)
);

create table public.application_course_choices (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete restrict,
  include_book_fee boolean not null default true,
  priority integer not null default 1,
  created_at timestamptz not null default now(),
  unique(application_id, course_id)
);

create table public.application_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  note text not null,
  visibility text not null default 'internal',
  created_at timestamptz not null default now()
);

create table public.transport_destinations (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms(id) on delete restrict,
  school_name text not null check (length(trim(school_name)) > 0),
  semester_fee_cents integer not null check (semester_fee_cents >= 0),
  monthly_fee_cents integer check (monthly_fee_cents >= 0),
  created_at timestamptz not null default now()
);
alter table public.transport_destinations enable row level security;

create table public.transport_requests (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  school_name text not null,
  destination_id uuid references public.transport_destinations(id) on delete restrict,
  semester_fee_cents integer check (semester_fee_cents >= 0),
  monthly_fee_cents integer check (monthly_fee_cents >= 0),
  service_type text not null,
  schedule_note text not null default '',
  seat_requirement text check (seat_requirement in ('carseat', 'booster', 'no_need')),
  status text not null default 'pending',
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.portal_messages (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role app_role not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.course_messages (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role app_role not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references public.applications(id) on delete set null,
  student_id uuid not null references public.students(id) on delete restrict,
  course_id uuid not null references public.courses(id) on delete restrict,
  term_id uuid not null references public.terms(id) on delete restrict,
  include_book_fee boolean not null default true,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id, course_id, term_id)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete restrict,
  student_id uuid not null references public.students(id) on delete restrict,
  application_id uuid references public.applications(id) on delete set null,
  enrollment_id uuid references public.enrollments(id) on delete set null,
  term_id uuid references public.terms(id) on delete set null,
  invoice_category invoice_category not null default 'course',
  item_key text not null default '',
  invoice_type invoice_type not null default 'semester',
  period_key text not null default 'legacy',
  label text not null default 'Tuition invoice',
  base_amount_cents integer not null default 0,
  discount_cents integer not null default 0,
  credit_cents integer not null default 0,
  penalty_cents integer not null default 0,
  total_cents integer not null default 0,
  paid_cents integer not null default 0,
  status invoice_status not null default 'unpaid',
  due_on date,
  payment_provider payment_provider not null default 'quickpay',
  stripe_checkout_session_id text,
  payment_opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(enrollment_id, invoice_type, period_key),
  unique(student_id, item_key, invoice_type, period_key)
);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  amount_cents integer not null,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  provider payment_provider not null,
  amount_cents integer not null,
  note text not null default '',
  reference text not null default '',
  received_at timestamptz not null default now(),
  confirmed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.payment_imports (
  id uuid primary key default gen_random_uuid(),
  provider payment_import_provider not null default 'boa_email',
  payment_provider payment_provider not null default 'zelle',
  external_message_id text,
  source_hash text not null,
  email_date timestamptz,
  received_at timestamptz,
  raw_subject text not null default '',
  raw_excerpt text not null default '',
  raw_body_hash text not null default '',
  amount_cents integer not null default 0,
  sender_name text not null default '',
  sender_email text not null default '',
  memo_text text not null default '',
  parsed_payload jsonb not null default '{}'::jsonb,
  suggested_parent_id uuid references public.profiles(id) on delete set null,
  suggested_student_id uuid references public.students(id) on delete set null,
  matched_invoice_id uuid references public.invoices(id) on delete set null,
  confidence_score numeric(5,2) not null default 0,
  suggested_allocations jsonb not null default '[]'::jsonb,
  status payment_import_status not null default 'new',
  review_note text not null default '',
  confirmed_at timestamptz,
  confirmed_payment_id uuid references public.payments(id) on delete set null,
  ignored_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(source_hash),
  unique(provider, external_message_id)
);

create index payment_imports_status_created_idx on public.payment_imports(status, created_at desc);
create index payment_imports_matched_invoice_idx on public.payment_imports(matched_invoice_id);
create index payment_imports_sender_amount_idx on public.payment_imports(sender_name, amount_cents);

create table public.family_deposits (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms(id) on delete cascade,
  parent_id uuid references public.profiles(id) on delete set null,
  payment_import_id uuid references public.payment_imports(id) on delete set null,
  payer_name text not null default '',
  memo text not null default '',
  amount_cents integer not null,
  remaining_cents integer not null,
  status text not null default 'unclaimed',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.family_deposit_claims (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  term_id uuid not null references public.terms(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  student_names text not null default '',
  amount_cents integer not null,
  status text not null default 'pending',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tuition_reminders (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null default 'database',
  status text not null default 'stored',
  subject text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table public.teaching_classes (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms(id) on delete restrict,
  course_id uuid references public.courses(id) on delete set null,
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  title text not null,
  update_mode text not null default 'full',
  roster_grade text not null default '',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teaching_class_students (
  class_id uuid not null references public.teaching_classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (class_id, student_id)
);

create table public.teacher_weekly_updates (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete cascade,
  teaching_class_id uuid references public.teaching_classes(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete restrict,
  week_key text not null,
  title text not null default '本周作业',
  due_on date,
  homework text not null default '',
  homework_visible_until timestamptz,
  objectives text not null default '',
  media_caption text not null default '',
  status text not null default 'draft',
  published_at timestamptz,
  last_notified_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(course_id, week_key),
  unique(teaching_class_id, week_key)
);

create table public.teacher_homework_files (
  id uuid primary key default gen_random_uuid(),
  update_id uuid not null references public.teacher_weekly_updates(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null default 'application/pdf',
  size_bytes integer not null default 0,
  status text not null default 'current',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teacher_media (
  id uuid primary key default gen_random_uuid(),
  update_id uuid not null references public.teacher_weekly_updates(id) on delete cascade,
  storage_path text not null,
  kind text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null default 0,
  thumbnail_path text not null default '',
  content_hash text not null default '',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.profiles enable row level security;
alter table public.terms enable row level security;
alter table public.students enable row level security;
alter table public.teachers enable row level security;
alter table public.courses enable row level security;
alter table public.applications enable row level security;
alter table public.application_course_choices enable row level security;
alter table public.application_notes enable row level security;
alter table public.transport_requests enable row level security;
alter table public.portal_messages enable row level security;
alter table public.course_messages enable row level security;
alter table public.enrollments enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.payment_imports enable row level security;
alter table public.family_deposits enable row level security;
alter table public.family_deposit_claims enable row level security;
alter table public.tuition_reminders enable row level security;
alter table public.teaching_classes enable row level security;
alter table public.teaching_class_students enable row level security;
alter table public.teacher_weekly_updates enable row level security;
alter table public.teacher_homework_files enable row level security;
alter table public.teacher_media enable row level security;

create or replace function public.current_role()
returns app_role
language sql
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select coalesce(public.current_role() = 'admin', false)
$$;

create or replace function public.is_teacher_or_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select coalesce(public.current_role() in ('teacher', 'admin'), false)
$$;

create or replace function public.invoice_balance_cents(invoice public.invoices)
returns integer
language sql
stable
as $$
  select greatest(0, invoice.total_cents - invoice.paid_cents)
$$;

create or replace function public.can_create_checkout(invoice_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.invoices i
    left join public.applications a on a.id = i.application_id
    where i.id = invoice_id
      and i.parent_id = auth.uid()
      and i.status in ('unpaid', 'partial')
      and i.total_cents > i.paid_cents
      and (
        i.application_id is null
        or a.status in ('payment_open', 'invoiced', 'paid', 'enrolled')
      )
  )
$$;

create policy "profiles read own or admin" on public.profiles
for select using (id = auth.uid() or public.is_admin());

create policy "profiles create own" on public.profiles
for insert with check (id = auth.uid());

create policy "profiles update own" on public.profiles
for update using (id = auth.uid()) with check (id = auth.uid());

create policy "terms readable by signed-in users" on public.terms
for select using (auth.uid() is not null);

create policy "admins manage terms" on public.terms
for all using (public.is_admin()) with check (public.is_admin());

create policy "students visible to owner staff" on public.students
for select using (parent_id = auth.uid() or public.is_teacher_or_admin());

create policy "parents create own students" on public.students
for insert with check (parent_id = auth.uid());

create policy "parents update own students before enrollment" on public.students
for update using (parent_id = auth.uid()) with check (parent_id = auth.uid());

create policy "teachers visible to signed-in users" on public.teachers
for select using (auth.uid() is not null);

create policy "admins manage teachers" on public.teachers
for all using (public.is_admin()) with check (public.is_admin());

create policy "courses readable by signed-in users" on public.courses
for select using (auth.uid() is not null);

create policy "admins manage courses" on public.courses
for all using (public.is_admin()) with check (public.is_admin());

create policy "parents read own applications" on public.applications
for select using (parent_id = auth.uid() or public.is_teacher_or_admin());

create policy "parents submit own applications" on public.applications
for insert with check (parent_id = auth.uid() and status = 'submitted');

create policy "admins manage applications" on public.applications
for update using (public.is_admin()) with check (public.is_admin());

create policy "application choices visible through application" on public.application_course_choices
for select using (
  public.is_teacher_or_admin()
  or exists (
    select 1 from public.applications a
    where a.id = application_course_choices.application_id
      and a.parent_id = auth.uid()
  )
);

create policy "parents create own application choices" on public.application_course_choices
for insert with check (
  exists (
    select 1 from public.applications a
    where a.id = application_course_choices.application_id
      and a.parent_id = auth.uid()
      and a.status = 'submitted'
  )
);

create policy "application notes visible to staff" on public.application_notes
for select using (public.is_teacher_or_admin());

create policy "staff create application notes" on public.application_notes
for insert with check (public.is_teacher_or_admin());

create policy "transport requests visible to owner admin" on public.transport_requests
for select using (parent_id = auth.uid() or public.is_admin());

create policy "parents create own transport requests" on public.transport_requests
for insert with check (
  parent_id = auth.uid()
  and exists (
    select 1 from public.students s
    where s.id = transport_requests.student_id
      and s.parent_id = auth.uid()
  )
);

create policy "admins manage transport requests" on public.transport_requests
for update using (public.is_admin()) with check (public.is_admin());

create policy "portal messages visible to parent admin" on public.portal_messages
for select using (parent_id = auth.uid() or public.is_admin());

create policy "parents send own portal messages" on public.portal_messages
for insert with check (
  parent_id = auth.uid()
  and sender_id = auth.uid()
  and sender_role = 'parent'
);

create policy "admins send portal messages" on public.portal_messages
for insert with check (
  public.is_admin()
  and sender_id = auth.uid()
  and sender_role = 'admin'
);

create policy "course messages visible to course families staff" on public.course_messages
for select using (
  public.is_admin()
  or exists (
    select 1
    from public.teachers t
    join public.courses c on c.teacher_id = t.id
    where c.id = course_messages.course_id
      and t.profile_id = auth.uid()
  )
  or exists (
    select 1
    from public.applications a
    join public.application_course_choices acc on acc.application_id = a.id
    where acc.course_id = course_messages.course_id
      and a.parent_id = auth.uid()
      and a.status in ('accepted', 'payment_open', 'invoiced', 'paid', 'enrolled')
  )
  or exists (
    select 1
    from public.enrollments e
    join public.students s on s.id = e.student_id
    where e.course_id = course_messages.course_id
      and s.parent_id = auth.uid()
  )
);

create policy "course members send course messages" on public.course_messages
for insert with check (
  sender_id = auth.uid()
  and (
    public.is_admin()
    or exists (
      select 1
      from public.teachers t
      join public.courses c on c.teacher_id = t.id
      where c.id = course_messages.course_id
        and t.profile_id = auth.uid()
        and sender_role = 'teacher'
    )
    or exists (
      select 1
      from public.applications a
      join public.application_course_choices acc on acc.application_id = a.id
      where acc.course_id = course_messages.course_id
        and a.parent_id = auth.uid()
        and a.status in ('accepted', 'payment_open', 'invoiced', 'paid', 'enrolled')
        and sender_role = 'parent'
    )
  )
);

create policy "enrollments visible to owner staff" on public.enrollments
for select using (
  public.is_teacher_or_admin()
  or exists (
    select 1 from public.students s
    where s.id = enrollments.student_id and s.parent_id = auth.uid()
  )
);

create policy "admins create enrollments" on public.enrollments
for insert with check (public.is_admin());

create policy "invoices visible after payment opened" on public.invoices
for select using (
  public.is_admin()
  or (
    parent_id = auth.uid()
    and (
      application_id is null
      or exists (
        select 1 from public.applications a
        where a.id = invoices.application_id
          and a.status in ('payment_open', 'invoiced', 'paid', 'enrolled')
      )
    )
  )
);

create policy "admins manage invoices" on public.invoices
for all using (public.is_admin()) with check (public.is_admin());

create policy "invoice items visible through invoice" on public.invoice_items
for select using (
  exists (
    select 1 from public.invoices i
    where i.id = invoice_items.invoice_id
      and (i.parent_id = auth.uid() or public.is_admin())
  )
);

create policy "admins manage invoice items" on public.invoice_items
for all using (public.is_admin()) with check (public.is_admin());

create policy "payments visible through invoice" on public.payments
for select using (
  exists (
    select 1 from public.invoices i
    where i.id = payments.invoice_id
      and (i.parent_id = auth.uid() or public.is_admin())
  )
);

create policy "admins manage payments" on public.payments
for all using (public.is_admin()) with check (public.is_admin());

create policy "payment imports staff only" on public.payment_imports
for all using (public.is_admin()) with check (public.is_admin());

create policy "deposit claims owner and admin" on public.family_deposit_claims
for select using (parent_id = auth.uid() or public.is_admin());

create policy "parents create deposit claims" on public.family_deposit_claims
for insert with check (parent_id = auth.uid());

create policy "family deposits admin only" on public.family_deposits
for all using (public.is_admin()) with check (public.is_admin());

create policy "reminders visible to parent admin" on public.tuition_reminders
for select using (parent_id = auth.uid() or public.is_admin());

create policy "teaching classes visible to signed-in users" on public.teaching_classes
for select using (auth.uid() is not null);

create policy "teaching class rosters staff visible" on public.teaching_class_students
for select using (
  public.is_teacher_or_admin()
  or exists (
    select 1 from public.students s
    where s.id = teaching_class_students.student_id
      and s.parent_id = auth.uid()
  )
);

create policy "weekly updates visible to enrolled families staff" on public.teacher_weekly_updates
for select using (auth.uid() is not null);

create policy "teachers admins manage weekly updates" on public.teacher_weekly_updates
for all using (public.is_teacher_or_admin()) with check (public.is_teacher_or_admin());

create policy "homework files visible to signed-in users" on public.teacher_homework_files
for select using (auth.uid() is not null);

create policy "teachers admins manage homework files" on public.teacher_homework_files
for all using (public.is_teacher_or_admin()) with check (public.is_teacher_or_admin());

create policy "teacher media visible to signed-in users" on public.teacher_media
for select using (auth.uid() is not null);

create policy "teachers admins manage teacher media" on public.teacher_media
for all using (public.is_teacher_or_admin()) with check (public.is_teacher_or_admin());

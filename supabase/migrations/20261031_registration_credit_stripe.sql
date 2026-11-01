-- Run this migration once in Supabase SQL Editor before deploying this version.
begin;
alter table public.students
  add column if not exists emergency_contact_name text not null default '',
  add column if not exists emergency_contact_relationship text not null default '',
  add column if not exists emergency_contact_phone text not null default '',
  add column if not exists pediatrician_name text not null default '',
  add column if not exists pediatrician_phone text not null default '';
alter table public.courses add column if not exists eligible_grades text[] not null default '{}';
alter table public.transport_requests add column if not exists seat_requirement text
  check (seat_requirement in ('carseat', 'booster', 'no_need'));
alter table public.invoices
  add column if not exists credit_cents integer not null default 0,
  add column if not exists stripe_checkout_session_id text;

create table if not exists public.family_credit_ledger (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete restrict,
  invoice_id uuid references public.invoices(id) on delete restrict,
  amount_cents integer not null check (amount_cents <> 0),
  reason text not null check (length(trim(reason)) > 0),
  created_by uuid references public.profiles(id),
  request_id uuid not null unique,
  created_at timestamptz not null default now()
);
create index if not exists family_credit_parent_idx on public.family_credit_ledger(parent_id, created_at);
alter table public.family_credit_ledger enable row level security;
drop policy if exists "family credit read own admin" on public.family_credit_ledger;
create policy "family credit read own admin" on public.family_credit_ledger
  for select to authenticated using (parent_id = auth.uid() or public.is_admin());
grant select on public.family_credit_ledger to authenticated;
revoke insert, update, delete on public.family_credit_ledger from anon, authenticated;

create or replace function public.adjust_family_credit(p_parent_id uuid, p_amount_cents integer, p_reason text, p_request_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_balance bigint; v_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Admin only'; end if;
  if p_amount_cents is null or p_amount_cents = 0 or nullif(trim(p_reason), '') is null or p_request_id is null then raise exception 'Amount and reason required'; end if;
  if not exists(select 1 from public.profiles where id = p_parent_id and role = 'parent') then raise exception 'Parent account required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_parent_id::text, 0));
  select id into v_id from public.family_credit_ledger where request_id = p_request_id;
  if found then return v_id; end if;
  select coalesce(sum(amount_cents), 0) into v_balance from public.family_credit_ledger where parent_id = p_parent_id;
  if v_balance + p_amount_cents < 0 then raise exception 'Credit balance cannot be negative'; end if;
  insert into public.family_credit_ledger(parent_id, amount_cents, reason, created_by, request_id)
    values(p_parent_id, p_amount_cents, trim(p_reason), auth.uid(), p_request_id) returning id into v_id;
  return v_id;
end $$;

create or replace function public.apply_family_credit(p_invoice_id uuid, p_request_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare v_invoice public.invoices; v_balance bigint; v_amount integer;
begin
  if auth.uid() is null or p_request_id is null then raise exception 'Sign in required'; end if;
  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found or (v_invoice.parent_id <> auth.uid() and not public.is_admin()) then raise exception 'Invoice unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_invoice.parent_id::text, 0));
  if exists(select 1 from public.family_credit_ledger where request_id = p_request_id) then return 0; end if;
  if v_invoice.status not in ('unpaid', 'partial') or v_invoice.stripe_checkout_session_id is not null then raise exception 'Invoice is paid, void or has an active card checkout'; end if;
  if v_invoice.application_id is not null and not exists(select 1 from public.applications where id = v_invoice.application_id and status in ('payment_open', 'invoiced', 'paid', 'enrolled')) then raise exception 'Payment is not open'; end if;
  select coalesce(sum(amount_cents), 0) into v_balance from public.family_credit_ledger where parent_id = v_invoice.parent_id;
  v_amount := least(v_balance, v_invoice.total_cents - v_invoice.paid_cents);
  if v_amount <= 0 then raise exception 'No credit or balance available'; end if;
  insert into public.family_credit_ledger(parent_id, invoice_id, amount_cents, reason, created_by, request_id)
    values(v_invoice.parent_id, p_invoice_id, -v_amount, 'Invoice credit', auth.uid(), p_request_id);
  update public.invoices set credit_cents = credit_cents + v_amount, total_cents = total_cents - v_amount,
    status = case when total_cents - v_amount <= paid_cents then 'paid'::public.invoice_status else status end,
    updated_at = now() where id = p_invoice_id;
  return v_amount;
end $$;

create table if not exists public.stripe_payment_events (
  event_id text primary key,
  session_id text not null unique,
  invoice_id uuid not null references public.invoices(id),
  amount_cents integer not null,
  created_at timestamptz not null default now()
);
alter table public.stripe_payment_events enable row level security;
revoke all on public.stripe_payment_events from anon, authenticated;

create or replace function public.record_stripe_invoice_payment(p_event_id text, p_session_id text, p_invoice_id uuid, p_amount_cents integer)
returns void language plpgsql security definer set search_path = public as $$
declare v_invoice public.invoices; v_paid integer;
begin
  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if exists(select 1 from public.stripe_payment_events where event_id = p_event_id or session_id = p_session_id) then return; end if;
  if v_invoice.stripe_checkout_session_id <> p_session_id or v_invoice.stripe_checkout_session_id is null then raise exception 'Checkout mismatch'; end if;
  if p_amount_cents is null or p_amount_cents <= 0 or p_amount_cents <> v_invoice.total_cents - v_invoice.paid_cents then raise exception 'Payment amount mismatch'; end if;
  insert into public.stripe_payment_events(event_id, session_id, invoice_id, amount_cents) values(p_event_id, p_session_id, p_invoice_id, p_amount_cents);
  insert into public.payments(invoice_id, provider, amount_cents, reference, note)
    values(p_invoice_id, 'stripe', p_amount_cents, p_session_id, 'Stripe Checkout');
  v_paid := v_invoice.paid_cents + p_amount_cents;
  update public.invoices set paid_cents = v_paid, status = 'paid', payment_provider = 'stripe', updated_at = now() where id = p_invoice_id;
end $$;

-- Protect totals while Stripe owns the checkout, including direct admin edits.
create or replace function public.guard_invoice_checkout()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.stripe_checkout_session_id is not null and
    (new.total_cents is distinct from old.total_cents or new.credit_cents is distinct from old.credit_cents or new.parent_id is distinct from old.parent_id or new.invoice_type is distinct from old.invoice_type or new.period_key is distinct from old.period_key or (new.paid_cents is distinct from old.paid_cents and coalesce(auth.role(), '') <> 'service_role')) then
    raise exception 'Cancel the active Stripe checkout before changing this invoice';
  end if;
  return new;
end $$;
drop trigger if exists guard_invoice_checkout on public.invoices;
create trigger guard_invoice_checkout before update on public.invoices for each row execute function public.guard_invoice_checkout();

create or replace function public.guard_manual_payment_checkout()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_session text;
begin
  select stripe_checkout_session_id into v_session from public.invoices where id = new.invoice_id for update;
  if v_session is not null and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Cancel the active Stripe checkout before recording a manual payment';
  end if;
  return new;
end $$;
drop trigger if exists guard_manual_payment_checkout on public.payments;
create trigger guard_manual_payment_checkout before insert on public.payments for each row execute function public.guard_manual_payment_checkout();

revoke all on function public.adjust_family_credit(uuid,integer,text,uuid) from public, anon;
revoke all on function public.apply_family_credit(uuid,uuid) from public, anon;
grant execute on function public.adjust_family_credit(uuid,integer,text,uuid) to authenticated;
grant execute on function public.apply_family_credit(uuid,uuid) to authenticated;
revoke all on function public.record_stripe_invoice_payment(text,text,uuid,integer) from public, anon, authenticated;
grant execute on function public.record_stripe_invoice_payment(text,text,uuid,integer) to service_role;
notify pgrst, 'reload schema';
commit;

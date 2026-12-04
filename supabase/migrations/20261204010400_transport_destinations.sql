begin;
create table if not exists public.transport_destinations (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms(id) on delete restrict,
  school_name text not null check (length(trim(school_name)) > 0),
  semester_fee_cents integer not null check (semester_fee_cents >= 0),
  monthly_fee_cents integer check (monthly_fee_cents >= 0),
  created_at timestamptz not null default now()
);
create unique index if not exists transport_destination_school_term on public.transport_destinations(term_id,lower(trim(school_name)));
alter table public.transport_destinations enable row level security;
drop policy if exists "destinations readable" on public.transport_destinations;
create policy "destinations readable" on public.transport_destinations for select to authenticated using (true);
drop policy if exists "admins manage destinations" on public.transport_destinations;
create policy "admins manage destinations" on public.transport_destinations for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select,insert,update,delete on public.transport_destinations to authenticated;

alter table public.transport_requests add column if not exists destination_id uuid references public.transport_destinations(id) on delete restrict;
alter table public.transport_requests add column if not exists semester_fee_cents integer check (semester_fee_cents >= 0);
alter table public.transport_requests add column if not exists monthly_fee_cents integer check (monthly_fee_cents >= 0);

create or replace function public.snapshot_transport_destination()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_destination public.transport_destinations;
begin
  if tg_op = 'INSERT' and (new.seat_requirement is null or new.seat_requirement not in ('carseat','booster','no_need')) then
    raise exception '请选择安全座椅类型：carseat、booster 或 no need';
  end if;
  if tg_op = 'UPDATE' and not public.is_admin() then
    if new.destination_id is distinct from old.destination_id
      or new.semester_fee_cents is distinct from old.semester_fee_cents
      or new.monthly_fee_cents is distinct from old.monthly_fee_cents then
      raise exception '只有管理员可以修改接送目的地和费用';
    end if;
  end if;
  if tg_op = 'INSERT' and new.destination_id is not null then
    select * into v_destination from public.transport_destinations where id = new.destination_id;
    if not found or not exists(select 1 from public.terms where id=v_destination.term_id and status='active') then
      raise exception '该目的地不属于当前开放的学期';
    end if;
    new.school_name := v_destination.school_name;
    new.semester_fee_cents := v_destination.semester_fee_cents;
    new.monthly_fee_cents := v_destination.monthly_fee_cents;
  elsif tg_op = 'INSERT' then
    -- Existing destinations keep the legacy price captured in schedule_note.
    new.semester_fee_cents := null;
    new.monthly_fee_cents := null;
  end if;
  return new;
end $$;
drop trigger if exists snapshot_transport_destination on public.transport_requests;
create trigger snapshot_transport_destination before insert or update on public.transport_requests
for each row execute function public.snapshot_transport_destination();
commit;

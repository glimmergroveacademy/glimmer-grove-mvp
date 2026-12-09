begin;

-- Closed by default; only a verified school administrator can change it.
create table if not exists public.registration_settings (
  singleton boolean primary key default true check(singleton),
  is_open boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.registration_settings(singleton) values(true) on conflict do nothing;
alter table public.registration_settings enable row level security;
revoke all on public.registration_settings from public,anon,authenticated;

create or replace function public.registration_is_open()
returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select is_open from public.registration_settings where singleton),false)
$$;
create or replace function public.set_registration_open(p_open boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not public.is_admin() or not exists(
    select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null
  ) then raise exception '只有已验证邮箱的管理员可以修改注册设置'; end if;
  if p_open is null then raise exception '请选择是否开放注册'; end if;
  update public.registration_settings set is_open=p_open,updated_at=clock_timestamp(),updated_by=auth.uid() where singleton;
  return p_open;
end $$;
revoke all on function public.registration_is_open() from public;
grant execute on function public.registration_is_open() to anon,authenticated;
revoke all on function public.set_registration_open(boolean) from public,anon;
grant execute on function public.set_registration_open(boolean) to authenticated;

-- Called only by Supabase Auth BEFORE account creation, including OAuth. A
-- client-supplied invitation flag or redirect URL never grants an exception.
-- A short reservation covers OTP's creation-before-email-send ordering.
create or replace function public.hook_registration_policy(event jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  v_email text:=lower(btrim(event->'user'->>'email'));
  v_provider text:=event->'user'->'app_metadata'->>'provider';
  v_invited boolean;
begin
  if nullif(v_email,'') is null or v_provider is null or v_provider not in ('email','google') then
    return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','请使用邮箱或 Google 注册'));
  end if;
  v_invited:=exists(select 1 from public.teachers t where t.active
    and lower(btrim(t.email))=v_email and t.invitation_id is not null and t.invitation_accepted_at is null
    and (t.invitation_sent_at>now()-interval '7 days'
      or (t.invitation_sent_at is null and t.invitation_requested_at>now()-interval '2 minutes')))
    or exists(select 1 from public.parent_invitations i where lower(btrim(i.recipient_email))=v_email
      and i.revoked_at is null and i.accepted_at is null
      and (i.sent_at>now()-interval '7 days' or (i.sent_at is null and i.requested_at>now()-interval '2 minutes')));
  if v_invited then return '{}'::jsonb; end if;
  if not coalesce((select is_open from public.registration_settings where singleton),false) then
    return jsonb_build_object('error',jsonb_build_object('http_code',403,
      'message','本学期注册暂未开放，如需报名请联系学校。'));
  end if;
  -- OAuth users supply their phone in the mandatory profile completion screen.
  if v_provider='email' and (
    nullif(btrim(event->'user'->'user_metadata'->>'full_name'),'') is null
    or nullif(btrim(event->'user'->'user_metadata'->>'phone'),'') is null
    or length(event->'user'->'user_metadata'->>'full_name')>200
    or length(event->'user'->'user_metadata'->>'phone')>60
  ) then return jsonb_build_object('error',jsonb_build_object('http_code',400,'message','请填写家长姓名和电话'));
  end if;
  return '{}'::jsonb;
end $$;
grant usage on schema public to supabase_auth_admin;
grant select on public.registration_settings to supabase_auth_admin;
grant select(active,email,invitation_id,invitation_accepted_at,invitation_sent_at,invitation_requested_at) on public.teachers to supabase_auth_admin;
grant select(recipient_email,revoked_at,accepted_at,sent_at,requested_at) on public.parent_invitations to supabase_auth_admin;
drop policy if exists registration_hook_read on public.registration_settings;
create policy registration_hook_read on public.registration_settings for select to supabase_auth_admin using(true);
drop policy if exists registration_hook_teachers on public.teachers;
create policy registration_hook_teachers on public.teachers for select to supabase_auth_admin using(true);
drop policy if exists registration_hook_invitations on public.parent_invitations;
create policy registration_hook_invitations on public.parent_invitations for select to supabase_auth_admin using(true);
revoke all on function public.hook_registration_policy(jsonb) from public,anon,authenticated;
grant execute on function public.hook_registration_policy(jsonb) to supabase_auth_admin;
commit;

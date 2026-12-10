-- QA only: an allowlist protects the public Auth API as well as the protected
-- QA website. SMTP credentials are configured in Supabase, never in this file.
begin;
do $$ begin
 if to_regclass('qa_environment.schema_migrations') is null then
  raise exception 'Registration testing setup is restricted to the QA database';
 end if;
end $$;
create table if not exists qa_environment.registration_control (
 singleton boolean primary key default true check(singleton),
 email_ready boolean not null default false
);
insert into qa_environment.registration_control(singleton) values(true) on conflict do nothing;
create table if not exists qa_environment.registration_testers (
 email text primary key check(email=lower(btrim(email)) and email like '%@%'),
 enabled boolean not null default true
);
alter table qa_environment.registration_control enable row level security;
alter table qa_environment.registration_testers enable row level security;
revoke all on qa_environment.registration_control,qa_environment.registration_testers from public,anon,authenticated;
grant usage on schema qa_environment to supabase_auth_admin;
grant select on qa_environment.registration_control,qa_environment.registration_testers to supabase_auth_admin;
drop policy if exists registration_hook_read on qa_environment.registration_control;
create policy registration_hook_read on qa_environment.registration_control for select to supabase_auth_admin using(true);
drop policy if exists registration_hook_read on qa_environment.registration_testers;
create policy registration_hook_read on qa_environment.registration_testers for select to supabase_auth_admin using(true);

create or replace function public.qa_registration_email_ready()
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select email_ready from qa_environment.registration_control where singleton),false)
$$;
revoke all on function public.qa_registration_email_ready() from public;
grant execute on function public.qa_registration_email_ready() to anon,authenticated;

create or replace function public.hook_qa_registration_policy(event jsonb)
returns jsonb language plpgsql set search_path='' as $$
begin
 if not coalesce((select email_ready from qa_environment.registration_control where singleton),false) then
  return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','QA 注册验证邮件尚未配置，请联系管理员。'));
 end if;
 if event->'user'->'app_metadata'->>'provider' is distinct from 'email' then
  return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','QA 暂未开放 Google 登录，请使用测试邮箱注册。'));
 end if;
 if not exists(select 1 from qa_environment.registration_testers where enabled and email=lower(btrim(event->'user'->>'email'))) then
  return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','此邮箱未加入 QA 测试名单，请联系管理员。'));
 end if;
 return public.hook_registration_policy(event);
end $$;
revoke all on function public.hook_qa_registration_policy(jsonb) from public,anon,authenticated;
grant execute on function public.hook_qa_registration_policy(jsonb) to supabase_auth_admin;
commit;

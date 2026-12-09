-- QA-only infrastructure. Never apply this file to the production database.
create schema if not exists qa_environment;
revoke all on schema qa_environment from public,anon,authenticated;
create table if not exists qa_environment.schema_migrations(name text primary key,checksum text not null,applied_at timestamptz not null default now());
revoke all on qa_environment.schema_migrations from public,anon,authenticated;
create or replace function public.qa_verify_schema(p_migrations jsonb)
returns boolean language sql stable security definer set search_path=public as $$
 select jsonb_typeof(p_migrations)='object' and not exists(
  select 1 from jsonb_each_text(p_migrations) needed where not exists(
   select 1 from qa_environment.schema_migrations m where m.name=needed.key and m.checksum=needed.value))
$$;
revoke all on function public.qa_verify_schema(jsonb) from public,anon,authenticated;
grant execute on function public.qa_verify_schema(jsonb) to service_role;

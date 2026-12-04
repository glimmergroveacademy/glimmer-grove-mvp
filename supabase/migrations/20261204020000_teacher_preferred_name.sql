begin;
alter table public.teachers add column if not exists preferred_name text not null default '';
commit;

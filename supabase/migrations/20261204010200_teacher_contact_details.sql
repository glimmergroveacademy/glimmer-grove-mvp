begin;
alter table public.teachers add column if not exists phone text;
alter table public.teachers add column if not exists wechat text not null default '';
-- Preserve existing teachers without inventing phone numbers. New records and
-- future edits must supply a phone number.
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid='public.teachers'::regclass and conname='teachers_phone_required') then
    alter table public.teachers add constraint teachers_phone_required
      check (phone is not null and length(trim(phone)) > 0) not valid;
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid='public.teachers'::regclass and conname='teachers_email_required') then
    alter table public.teachers add constraint teachers_email_required
      check (email is not null and length(trim(email)) > 0) not valid;
  end if;
end $$;
commit;

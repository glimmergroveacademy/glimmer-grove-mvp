-- Add before deploying the separate semester/monthly tuition form.
-- Existing tuition_cents values and issued invoices are preserved.
begin;
alter table public.courses
  add column if not exists semester_tuition_cents integer
    check (semester_tuition_cents >= 0),
  add column if not exists monthly_tuition_cents integer
    check (monthly_tuition_cents >= 0);
commit;

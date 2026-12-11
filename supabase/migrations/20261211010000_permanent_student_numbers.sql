begin;
-- A student number identifies one permanent student record, independently of
-- school year, registration, course, guardian, invoice or payment state.
lock table public.students in access exclusive mode;
create sequence if not exists public.student_number_sequence as bigint start with 1;
revoke all on sequence public.student_number_sequence from public,anon,authenticated,service_role;
alter table public.students add column if not exists student_number text;

-- Include hidden/deleted students, so their numbers are never reassigned.
-- Only the deletion guard is suspended inside this exclusive, atomic migration;
-- no concurrent request can write while backfill is running.
alter table public.students disable trigger protect_student_deletion;
-- The table lock prevents a new profile racing the deterministic backfill.
do $$declare s record;v_number bigint;begin
 for s in select id from public.students where student_number is null order by created_at,id loop
  v_number:=nextval('public.student_number_sequence'::regclass);
  update public.students set student_number='GGA-'||lpad(v_number::text,greatest(6,length(v_number::text)),'0') where id=s.id;
 end loop;
end $$;
-- Flush deferred profile-audit events before subsequent ALTER TABLE statements.
set constraints all immediate;
alter table public.students enable trigger protect_student_deletion;
alter table public.students alter column student_number set not null;
alter table public.students add constraint students_student_number_unique unique(student_number),
 add constraint students_student_number_format check(student_number ~ '^GGA-[0-9]{6,}$');

create or replace function public.guard_student_number()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_number bigint;
begin
 if tg_op='INSERT' then
  if new.student_number is not null then raise exception '学号由系统自动生成，不能自行指定';end if;
  v_number:=nextval('public.student_number_sequence'::regclass);
  new.student_number:='GGA-'||lpad(v_number::text,greatest(6,length(v_number::text)),'0');
 elsif new.student_number is distinct from old.student_number then
  raise exception '固定学号不能修改';
 end if;
 return new;
end $$;
revoke all on function public.guard_student_number() from public,anon,authenticated,service_role;
create trigger guard_student_number before insert or update of student_number on public.students
 for each row execute function public.guard_student_number();
comment on column public.students.student_number is 'Permanent school-wide student number, e.g. GGA-000001. Never changes or resets by term; issued numbers are not recycled.';
notify pgrst,'reload schema';
commit;

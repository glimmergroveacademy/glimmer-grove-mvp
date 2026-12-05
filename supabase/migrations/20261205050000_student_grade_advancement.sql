begin;

create or replace function public.student_school_year(p_date date)
returns integer language sql immutable strict set search_path=public as $$
  select extract(year from (p_date - interval '7 months'))::integer;
$$;

-- Existing records start in the current school year; deployment never promotes
-- students retroactively based on their account creation date.
alter table public.students add column if not exists grade_school_year integer not null
  default public.student_school_year(timezone('America/Chicago',now())::date);
alter table public.students alter column grade_school_year set default public.student_school_year(timezone('America/Chicago',now())::date);

create or replace function public.advanced_student_grade(p_grade text,p_years integer)
returns text language plpgsql immutable strict set search_path=public as $$
declare v_index integer;v_label text:=lower(trim(p_grade));
  v_grades text[]:=array['PreK','Kindergarten','Grade 1','Grade 2','Grade 3','Grade 4','Grade 5','已毕业'];
begin
  v_index:=case
    when v_label in ('prek','pre-k') then 1
    when v_label in ('k','kindergarten','kindergarden','幼儿园') then 2
    when v_label in ('grade 1','1st grade','first grade','一年级') then 3
    when v_label in ('grade 2','2nd grade','second grade','二年级') then 4
    when v_label in ('grade 3','3rd grade','3nd grade','third grade','三年级') then 5
    when v_label in ('grade 4','4th grade','fourth grade','四年级') then 6
    when v_label in ('grade 5','5th grade','fifth grade','五年级') then 7
    when v_label in ('已毕业','graduated') then 8 else null end;
  if v_index is null or p_years<=0 then return p_grade; end if;
  return v_grades[least(8,v_index+least(p_years,8))];
end $$;

create or replace function public.guard_student_grade_year()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then
    new.grade_school_year:=public.student_school_year(timezone('America/Chicago',now())::date);
  else
    if auth.uid() is not null and new.grade_school_year is distinct from old.grade_school_year then
      raise exception '不能自行修改自动升年级记录';
    end if;
    if new.grade is distinct from old.grade and new.grade_school_year=old.grade_school_year then
      new.grade_school_year:=public.student_school_year(timezone('America/Chicago',now())::date);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_student_grade_year on public.students;
create trigger guard_student_grade_year before insert or update of grade,grade_school_year on public.students
  for each row execute function public.guard_student_grade_year();

create or replace function public.advance_student_grades(p_today date default timezone('America/Chicago',now())::date)
returns integer language plpgsql security definer set search_path=public as $$
declare v_year integer:=public.student_school_year(p_today);v_count integer;
begin
  update public.students set
    grade=public.advanced_student_grade(grade,v_year-grade_school_year),
    grade_school_year=v_year,updated_at=now()
  where grade_school_year<v_year
    and grade is distinct from public.advanced_student_grade(grade,v_year-grade_school_year);
  get diagnostics v_count=row_count;
  return v_count;
end $$;
revoke all on function public.advance_student_grades(date) from public,anon,authenticated,service_role;

-- Reject a form opened before the automatic advancement instead of restoring its
-- stale grade. Lock the child until all existing permission/contact/sharing
-- wrappers finish, so a cron update cannot race the save.
do $$begin
  if to_regprocedure('public.save_my_student_contacts_base(jsonb,text[])') is null then
    alter function public.save_my_student(jsonb,text[]) rename to save_my_student_contacts_base;
  end if;
end $$;
revoke all on function public.save_my_student_contacts_base(jsonb,text[]) from public,anon,authenticated;
create or replace function public.save_my_student(p_student jsonb,p_shared_emails text[] default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_id uuid:=nullif(p_student->>'id','')::uuid;v_year integer;
begin
  if auth.uid() is null then raise exception '请先登录家长账号'; end if;
  if v_id is not null then
    if not public.can_edit_student(v_id) then raise exception '当前权限不允许修改此孩子资料'; end if;
    select grade_school_year into v_year from public.students where id=v_id for no key update;
    if v_year is distinct from nullif(p_student->>'expected_grade_school_year','')::integer then
      raise exception '孩子年级资料已更新，请刷新页面后重新保存';
    end if;
  end if;
  return public.save_my_student_contacts_base(p_student,p_shared_emails);
end $$;
revoke all on function public.save_my_student(jsonb,text[]) from public,anon;
grant execute on function public.save_my_student(jsonb,text[]) to authenticated;
commit;

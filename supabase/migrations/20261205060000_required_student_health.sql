begin;
create or replace function public.validate_student_health(p_pediatrician text,p_phone text,p_allergies text)
returns void language plpgsql immutable set search_path=public as $$
begin
  if nullif(trim(p_pediatrician),'') is null then raise exception '请填写儿医姓名／诊所'; end if;
  if nullif(trim(p_phone),'') is null then raise exception '请填写儿医联系电话'; end if;
  if nullif(trim(p_allergies),'') is null then raise exception '请填写过敏信息，没有过敏请填写“无”或 None'; end if;
end $$;

create or replace function public.guard_student_health()
returns trigger language plpgsql set search_path=public as $$
begin
  if tg_op='UPDATE' then
    perform public.validate_student_health(new.pediatrician_name,new.pediatrician_phone,new.allergies);
  end if;
  new.pediatrician_name:=trim(new.pediatrician_name);
  new.pediatrician_phone:=trim(new.pediatrician_phone);
  new.allergies:=trim(new.allergies);
  return new;
end $$;
-- Old records remain readable; only a new child or an explicit health-field edit
-- must meet these requirements. Grade cron updates never rewrite health fields.
drop trigger if exists guard_student_health on public.students;
create trigger guard_student_health before insert or update of pediatrician_name,pediatrician_phone,allergies
  on public.students for each row execute function public.guard_student_health();

-- The existing atomic child RPC first inserts identity, then fills the profile.
-- Validate inserts at transaction completion, using the final stored row.
create or replace function public.check_inserted_student_health()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_student public.students;
begin
  select * into v_student from public.students where id=new.id;
  if found then perform public.validate_student_health(v_student.pediatrician_name,v_student.pediatrician_phone,v_student.allergies);end if;
  return null;
end $$;
drop trigger if exists check_inserted_student_health on public.students;
create constraint trigger check_inserted_student_health after insert on public.students
  deferrable initially deferred for each row execute function public.check_inserted_student_health();

do $$begin
  if to_regprocedure('public.save_my_student_grade_base(jsonb,text[])') is null then
    alter function public.save_my_student(jsonb,text[]) rename to save_my_student_grade_base;
  end if;
end $$;
revoke all on function public.save_my_student_grade_base(jsonb,text[]) from public,anon,authenticated;
create or replace function public.save_my_student(p_student jsonb,p_shared_emails text[] default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_id uuid:=nullif(p_student->>'id','')::uuid;
begin
  if auth.uid() is null then raise exception '请先登录家长账号';end if;
  if v_id is not null and not public.can_edit_student(v_id) then raise exception '当前权限不允许修改此孩子资料';end if;
  perform public.validate_student_health(p_student->>'pediatrician_name',p_student->>'pediatrician_phone',p_student->>'allergies');
  return public.save_my_student_grade_base(p_student,p_shared_emails);
end $$;
revoke all on function public.save_my_student(jsonb,text[]) from public,anon;
grant execute on function public.save_my_student(jsonb,text[]) to authenticated;
commit;

begin;
alter table public.students add column if not exists deleted_at timestamptz;
alter table public.students add column if not exists deleted_by uuid references public.profiles(id);

create or replace function public.can_edit_student(p_student uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(public.student_permission_for(p_student,auth.uid())='manage',false)
    and exists(select 1 from public.students where id=p_student and deleted_at is null);
$$;

create or replace function public.student_deletion_summary(p_student_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_student public.students;
begin
  if auth.uid() is null then raise exception '请先登录';end if;
  select * into v_student from public.students where id=p_student_id;
  if not found or (v_student.parent_id<>auth.uid() and not public.is_admin()) then raise exception '只有建立档案的家长或管理员可以删除孩子';end if;
  if v_student.deleted_at is not null then raise exception '孩子档案已删除';end if;
  return jsonb_build_object('id',v_student.id,'name',v_student.full_name,
    'applicationCount',(select count(*) from public.applications where student_id=p_student_id),
    'enrollmentCount',(select count(*) from public.enrollments where student_id=p_student_id),
    'transportCount',(select count(*) from public.transport_requests where student_id=p_student_id),
    'invoiceCount',(select count(*) from public.invoices where student_id=p_student_id));
end $$;

create or replace function public.confirm_student_deletion(p_student_id uuid,p_name text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_student public.students;v_summary jsonb;
begin
  v_summary:=public.student_deletion_summary(p_student_id);
  select * into v_student from public.students where id=p_student_id for update;
  if v_student.deleted_at is not null then raise exception '孩子档案已删除';end if;
  if p_name is distinct from v_student.full_name then raise exception '孩子姓名不匹配，请重新输入';end if;
  v_summary:=public.student_deletion_summary(p_student_id);
  if (v_summary->>'applicationCount')::integer>0 or (v_summary->>'enrollmentCount')::integer>0
    or (v_summary->>'transportCount')::integer>0 or (v_summary->>'invoiceCount')::integer>0 then
    raise exception '孩子已有课程申请、报名、接送申请或账单记录，不能删除';
  end if;
  perform set_config('glimmer.confirm_student_deletion',p_student_id::text,true);
  update public.students set deleted_at=now(),deleted_by=auth.uid(),updated_at=now() where id=p_student_id;
  perform set_config('glimmer.confirm_student_deletion','',true);
  return v_summary;
end $$;
revoke all on function public.student_deletion_summary(uuid),public.confirm_student_deletion(uuid,text) from public,anon;
grant execute on function public.student_deletion_summary(uuid),public.confirm_student_deletion(uuid,text) to authenticated;

create or replace function public.protect_student_deletion()
returns trigger language plpgsql set search_path=public as $$
begin
  if tg_op='DELETE' then raise exception '请使用确认删除功能，孩子历史记录必须保留';end if;
  if tg_op='INSERT' then
    if new.deleted_at is not null or new.deleted_by is not null then raise exception '不能新建已删除的孩子档案';end if;
  else
    if old.deleted_at is not null then raise exception '已删除的孩子档案不可修改或恢复';end if;
    if (new.deleted_at is distinct from old.deleted_at or new.deleted_by is distinct from old.deleted_by)
      and current_setting('glimmer.confirm_student_deletion',true) is distinct from old.id::text then
      raise exception '请使用确认删除功能';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_student_deletion on public.students;
create trigger protect_student_deletion before insert or update or delete on public.students for each row execute function public.protect_student_deletion();

create or replace function public.assert_student_operable(p_student uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_deleted timestamptz;
begin
  select deleted_at into v_deleted from public.students where id=p_student for share;
  if not found or v_deleted is not null then raise exception '孩子档案已删除，无法进行此操作';end if;
end $$;
revoke all on function public.assert_student_operable(uuid) from public,anon,authenticated;
create or replace function public.reject_deleted_student_activity()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_table_name='enrollments' then
    if tg_op='UPDATE' then
      if new.student_id=old.student_id and new.status<>'active' then return new;end if;
    end if;
  end if;
  perform public.assert_student_operable(new.student_id);
  return new;
end $$;
do $$declare v_table text;begin
  foreach v_table in array array['applications','transport_requests','invoices','student_guardians','teaching_class_students'] loop
    execute format('drop trigger if exists reject_deleted_student_activity on public.%I',v_table);
    execute format('create trigger reject_deleted_student_activity before insert or update of student_id on public.%I for each row execute function public.reject_deleted_student_activity()',v_table);
  end loop;
end $$;
drop trigger if exists reject_deleted_student_activity on public.enrollments;
create trigger reject_deleted_student_activity before insert or update of student_id,course_id,status on public.enrollments
  for each row execute function public.reject_deleted_student_activity();
create or replace function public.reject_deleted_student_choice()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_student uuid;
begin
  select student_id into v_student from public.applications where id=new.application_id;
  perform public.assert_student_operable(v_student);
  return new;
end $$;
drop trigger if exists reject_deleted_student_choice on public.application_course_choices;
create trigger reject_deleted_student_choice before insert or update of application_id,course_id on public.application_course_choices
  for each row execute function public.reject_deleted_student_choice();

-- Financial history remains readable; new payment sessions must be closed.
do $$begin
  if to_regprocedure('public.invoice_payment_access_for_student_base(uuid,uuid)') is null then
    alter function public.invoice_payment_access_for(uuid,uuid) rename to invoice_payment_access_for_student_base;
  end if;
end $$;
revoke all on function public.invoice_payment_access_for_student_base(uuid,uuid) from public,anon,authenticated,service_role;
create or replace function public.invoice_payment_access_for(p_invoice uuid,p_parent uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select public.invoice_payment_access_for_student_base(p_invoice,p_parent)
    and exists(select 1 from public.invoices i join public.students s on s.id=i.student_id where i.id=p_invoice and s.deleted_at is null);
$$;
revoke all on function public.invoice_payment_access_for(uuid,uuid) from public,anon,authenticated;
grant execute on function public.invoice_payment_access_for(uuid,uuid) to service_role;

create or replace function public.advance_student_grades(p_today date default timezone('America/Chicago',now())::date)
returns integer language plpgsql security definer set search_path=public as $$
declare v_year integer:=public.student_school_year(p_today);v_count integer;
begin
  update public.students set grade=public.advanced_student_grade(grade,v_year-grade_school_year),grade_school_year=v_year,updated_at=now()
  where deleted_at is null and grade_school_year<v_year and grade is distinct from public.advanced_student_grade(grade,v_year-grade_school_year);
  get diagnostics v_count=row_count;return v_count;
end $$;
commit;

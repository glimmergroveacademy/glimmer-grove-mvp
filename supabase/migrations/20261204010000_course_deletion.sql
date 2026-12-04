-- Preserve application, enrollment and financial history when removing a course.
begin;
alter table public.courses add column if not exists deleted_at timestamptz;

create or replace function public.billing_course_ids(p_application_id uuid, p_enrollment_id uuid)
returns table(course_id uuid) language sql stable security definer set search_path = public as $$
  select c.course_id from public.application_course_choices c where c.application_id = p_application_id
  union select e.course_id from public.enrollments e where e.id = p_enrollment_id
$$;

create or replace function public.assert_courses_operable(p_course_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare v_course public.courses;
begin
  for v_course in select * from public.courses where id = any(p_course_ids) order by id for share loop
    if v_course.deleted_at is not null or v_course.status = 'deleted' then
      raise exception '课程已标记为已删除，相关操作已关闭';
    end if;
  end loop;
end $$;

create or replace function public.course_deletion_summary(p_course_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_course public.courses;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以删除课程'; end if;
  select * into v_course from public.courses where id = p_course_id;
  if not found or v_course.deleted_at is not null or v_course.status = 'deleted' then raise exception '课程不存在或已删除'; end if;
  return jsonb_build_object(
    'id', v_course.id, 'title', v_course.title,
    'enrolledCount', (select count(distinct student_id) from public.enrollments where course_id = p_course_id and status = 'active'),
    'applicantCount', (select count(distinct a.student_id) from public.applications a join public.application_course_choices c on c.application_id = a.id where c.course_id = p_course_id)
  );
end $$;

create or replace function public.confirm_course_deletion(p_course_id uuid, p_title text, p_enrolled_count integer, p_applicant_count integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_course public.courses; v_summary jsonb;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以删除课程'; end if;
  select * into v_course from public.courses where id = p_course_id for update;
  if not found or v_course.deleted_at is not null or v_course.status = 'deleted' then raise exception '课程不存在或已删除'; end if;
  if p_title is distinct from v_course.title then raise exception '课程名称不匹配，请重新确认'; end if;
  v_summary := public.course_deletion_summary(p_course_id);
  if p_enrolled_count is distinct from (v_summary->>'enrolledCount')::integer
    or p_applicant_count is distinct from (v_summary->>'applicantCount')::integer then
    raise exception '报名人数已变化，请重新查看人数并确认删除';
  end if;
  if exists (
    select 1 from public.invoices i cross join lateral public.billing_course_ids(i.application_id, i.enrollment_id) c
    where c.course_id = p_course_id and i.stripe_checkout_session_id is not null and i.status not in ('paid','void')
  ) then raise exception '相关账单正在银行卡结账，请先取消结账，再标记为已删除'; end if;
  perform set_config('glimmer.confirm_course_deletion', p_course_id::text, true);
  update public.courses set deleted_at = now(), status = 'deleted', updated_at = now() where id = p_course_id;
  perform set_config('glimmer.confirm_course_deletion', '', true);
  return v_summary;
end $$;

create or replace function public.protect_course_deletion()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then raise exception '请通过课程名称确认流程删除课程，历史记录必须保留'; end if;
  if tg_op = 'INSERT' then
    if new.deleted_at is not null or new.status = 'deleted' then raise exception '不能创建已删除课程'; end if;
  else
    if old.deleted_at is not null or old.status = 'deleted' then raise exception '已删除课程不可修改或恢复'; end if;
    if (new.deleted_at is distinct from old.deleted_at or new.status = 'deleted')
      and current_setting('glimmer.confirm_course_deletion', true) is distinct from old.id::text then
      raise exception '请通过课程名称确认流程删除课程';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_course_deletion on public.courses;
create trigger protect_course_deletion before insert or update or delete on public.courses
  for each row execute function public.protect_course_deletion();

-- A shared row lock serializes new registrations with a concurrent deletion.
create or replace function public.reject_deleted_course_registration()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_deleted_at timestamptz;
begin
  select deleted_at into v_deleted_at from public.courses where id = new.course_id for share;
  if not found or v_deleted_at is not null then raise exception '课程已删除，无法新增申请或报名'; end if;
  return new;
end $$;
drop trigger if exists reject_deleted_course_choice on public.application_course_choices;
create trigger reject_deleted_course_choice before insert or update of course_id, application_id on public.application_course_choices
  for each row execute function public.reject_deleted_course_registration();
drop trigger if exists reject_deleted_course_enrollment on public.enrollments;
create trigger reject_deleted_course_enrollment before insert or update of course_id, student_id on public.enrollments
  for each row execute function public.reject_deleted_course_registration();

create or replace function public.guard_deleted_course_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_new jsonb := '{}'; v_old jsonb := '{}'; v_ids uuid[];
begin
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_table_name = 'applications' then
    if not public.is_admin() and auth.role() is distinct from 'service_role' then
      select array_agg(course_id) into v_ids from public.application_course_choices
        where application_id in ((v_new->>'id')::uuid, (v_old->>'id')::uuid);
    end if;
  elsif tg_table_name = 'enrollments' and (public.is_admin() or auth.role() = 'service_role') then
    v_ids := '{}';
  else
    v_ids := array[(v_new->>'course_id')::uuid, (v_old->>'course_id')::uuid];
    v_ids := v_ids || array(select course_id from public.teaching_classes where id = any(array[
      (v_new->>'teaching_class_id')::uuid, (v_old->>'teaching_class_id')::uuid,
      (v_new->>'class_id')::uuid, (v_old->>'class_id')::uuid
    ]));
    v_ids := v_ids || array(select u.course_id from public.teacher_weekly_updates u
      where u.id in ((v_new->>'update_id')::uuid, (v_old->>'update_id')::uuid));
    v_ids := v_ids || array(select c.course_id from public.teacher_weekly_updates u
      join public.teaching_classes c on c.id = u.teaching_class_id
      where u.id in ((v_new->>'update_id')::uuid, (v_old->>'update_id')::uuid));
  end if;
  perform public.assert_courses_operable(v_ids);
  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists guard_deleted_course_activity on public.course_messages;
create trigger guard_deleted_course_activity before insert or update or delete on public.course_messages
  for each row execute function public.guard_deleted_course_activity();
drop trigger if exists guard_deleted_course_activity on public.teacher_weekly_updates;
create trigger guard_deleted_course_activity before insert or update or delete on public.teacher_weekly_updates
  for each row execute function public.guard_deleted_course_activity();
drop trigger if exists guard_deleted_course_activity on public.teaching_classes;
create trigger guard_deleted_course_activity before insert or update or delete on public.teaching_classes
  for each row execute function public.guard_deleted_course_activity();
drop trigger if exists guard_deleted_course_activity on public.teaching_class_students;
create trigger guard_deleted_course_activity before insert or update or delete on public.teaching_class_students
  for each row execute function public.guard_deleted_course_activity();
drop trigger if exists guard_deleted_course_activity on public.applications;
drop trigger if exists guard_deleted_course_activity on public.teacher_homework_files;
create trigger guard_deleted_course_activity before insert or update or delete on public.teacher_homework_files
  for each row execute function public.guard_deleted_course_activity();
drop trigger if exists guard_deleted_course_activity on public.teacher_media;
create trigger guard_deleted_course_activity before insert or update or delete on public.teacher_media
  for each row execute function public.guard_deleted_course_activity();
create trigger guard_deleted_course_activity before update or delete on public.applications
  for each row execute function public.guard_deleted_course_activity();
drop trigger if exists guard_deleted_course_activity on public.application_course_choices;
create trigger guard_deleted_course_activity before delete on public.application_course_choices
  for each row execute function public.guard_deleted_course_activity();
drop trigger if exists guard_deleted_course_activity on public.enrollments;
create trigger guard_deleted_course_activity before update or delete on public.enrollments
  for each row execute function public.guard_deleted_course_activity();

create or replace function public.guard_deleted_course_billing()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_new jsonb := '{}'; v_old jsonb := '{}'; v_ids uuid[];
begin
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_table_name = 'invoices' then
    v_ids := array(select course_id from public.billing_course_ids((v_new->>'application_id')::uuid, (v_new->>'enrollment_id')::uuid)
      union select course_id from public.billing_course_ids((v_old->>'application_id')::uuid, (v_old->>'enrollment_id')::uuid));
  else
    select array_agg(c.course_id) into v_ids from public.invoices i
      cross join lateral public.billing_course_ids(i.application_id,i.enrollment_id) c
      where i.id in ((v_new->>'invoice_id')::uuid, (v_old->>'invoice_id')::uuid);
  end if;
  -- Even a server-side Stripe reservation must serialize with deletion.
  if (tg_table_name = 'invoices' and v_new->>'stripe_checkout_session_id' is not null
      and (v_new->>'stripe_checkout_session_id' is distinct from v_old->>'stripe_checkout_session_id'
        or v_new->>'status' not in ('paid','void')))
    or (not public.is_admin() and auth.role() is distinct from 'service_role') then
    perform public.assert_courses_operable(v_ids);
  end if;
  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists guard_deleted_course_billing on public.invoices;
create trigger guard_deleted_course_billing before insert or update or delete on public.invoices
  for each row execute function public.guard_deleted_course_billing();
drop trigger if exists guard_deleted_course_billing on public.invoice_items;
create trigger guard_deleted_course_billing before insert or update or delete on public.invoice_items
  for each row execute function public.guard_deleted_course_billing();
drop trigger if exists guard_deleted_course_billing on public.payments;
create trigger guard_deleted_course_billing before insert or update or delete on public.payments
  for each row execute function public.guard_deleted_course_billing();

revoke all on function public.billing_course_ids(uuid,uuid) from public,anon,authenticated;
revoke all on function public.assert_courses_operable(uuid[]) from public,anon,authenticated;

revoke all on function public.course_deletion_summary(uuid) from public, anon;
revoke all on function public.confirm_course_deletion(uuid, text, integer, integer) from public, anon;
grant execute on function public.course_deletion_summary(uuid) to authenticated;
grant execute on function public.confirm_course_deletion(uuid, text, integer, integer) to authenticated;
commit;

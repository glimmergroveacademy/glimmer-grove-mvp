begin;
create table if not exists public.admin_course_changes(
  request_id uuid primary key,
  student_id uuid not null references public.students(id),
  from_application_id uuid references public.applications(id),
  to_application_id uuid not null references public.applications(id),
  changed_by uuid not null references auth.users(id),
  changed_at timestamptz not null default clock_timestamp(),
  grade_override boolean not null,
  reason text not null
);
alter table public.admin_course_changes enable row level security;
revoke all on public.admin_course_changes from public,anon,authenticated;
grant select on public.admin_course_changes to authenticated;
grant all on public.admin_course_changes to service_role;
drop policy if exists "admins read course adjustments" on public.admin_course_changes;
create policy "admins read course adjustments" on public.admin_course_changes for select to authenticated using(public.is_admin());

-- Make a fresh approved application, never overwrite the course on an existing
-- application: receipts and past enrollments keep their original associations.
create or replace function public.admin_change_student_course(
  p_student_id uuid,p_course_id uuid,p_request_id uuid,p_reason text,
  p_replace_application_id uuid default null,p_expected_updated_at timestamptz default null,
  p_allow_grade_override boolean default false,p_include_book_fee boolean default true
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare s public.students;c public.courses;old_app public.applications;prior public.applications;
  done public.admin_course_changes;v_id uuid;v_previous uuid;v_override boolean;v_count integer;v_time timestamptz:=clock_timestamp();
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以手动调整学生课程';end if;
  if p_request_id is null then raise exception '缺少保存标识，请重新打开';end if;
  if length(trim(coalesce(p_reason,''))) not between 1 and 1000 then raise exception '请填写调整原因，最多 1000 字';end if;
  select * into s from public.students where id=p_student_id and deleted_at is null for update;
  if not found then raise exception '找不到有效的学生档案';end if;
  select * into done from public.admin_course_changes where request_id=p_request_id;
  if found then
    if done.student_id<>p_student_id or done.from_application_id is distinct from p_replace_application_id or
      not exists(select 1 from public.applications where id=done.to_application_id and course_id=p_course_id) then raise exception '保存标识不匹配，请重新打开';end if;
    return jsonb_build_object('applicationId',done.to_application_id,'status','accepted','gradeOverride',done.grade_override,'repeated',true);
  end if;
  select * into c from public.courses where id=p_course_id for update;
  if not found or c.deleted_at is not null or c.status<>'open' then raise exception '课程已关闭或删除，不能安排';end if;
  if lower(trim(c.category))='camp' then raise exception 'Camp 请在 Camp 页面单独处理';end if;
  if not exists(select 1 from public.terms where id=c.term_id and status in ('active','draft')) then raise exception '此学期已结束，不能安排新课程';end if;
  perform public.assert_student_term_reviewed(s.id,c.term_id);
  v_override:=coalesce(cardinality(c.eligible_grades)>0 and not(s.grade=any(c.eligible_grades)),false);
  if v_override and not coalesce(p_allow_grade_override,false) then raise exception '学生年级不在课程适用范围，请确认跨年级安排';end if;
  if p_replace_application_id is not null then
    select * into old_app from public.applications where id=p_replace_application_id for update;
    if not found or old_app.student_id<>s.id or old_app.term_id<>c.term_id or old_app.superseded_at is not null or old_app.dropped_at is not null or
      old_app.status not in ('submitted','under_review','waitlisted','accepted','payment_open','invoiced','paid','enrolled') then raise exception '原课程申请已变化，或不属于此学生和学期，请刷新后重试';end if;
    if old_app.updated_at is distinct from p_expected_updated_at then raise exception '原课程已被其他操作修改，请刷新后重试';end if;
    if old_app.course_id=c.id then raise exception '请选择与原课程不同的课程';end if;
    if exists(select 1 from public.courses where id=old_app.course_id and lower(trim(category))='camp') then raise exception 'Camp 请在 Camp 页面单独处理';end if;
  end if;
  select * into prior from public.applications where student_id=s.id and term_id=c.term_id and course_id=c.id and superseded_at is null for update;
  if found then
    if prior.status not in ('withdrawn','declined') then raise exception '学生已申请或已加入此课程，请勿重复安排';end if;
    v_previous:=prior.id;
  end if;
  if exists(select 1 from public.enrollments where student_id=s.id and course_id=c.id and term_id=c.term_id and status='active') then raise exception '学生已有该课程的有效名额，请勿重复安排';end if;
  -- The course row lock serializes manual allocations. Count distinct students
  -- across both approved applications and active enrollments.
  select count(*) into v_count from (
    select student_id from public.applications where course_id=c.id and term_id=c.term_id and superseded_at is null and dropped_at is null and status in ('accepted','payment_open','invoiced','paid','enrolled')
    union select student_id from public.enrollments where course_id=c.id and term_id=c.term_id and status='active'
  ) occupied;
  if v_count>=c.capacity then raise exception '课程名额已满，请先调整课程容量或安排候补';end if;
  if v_previous is not null then update public.applications set superseded_at=v_time,updated_at=v_time where id=v_previous;end if;
  insert into public.applications(parent_id,student_id,term_id,course_id,status,admin_notes,replaces_application_id)
    values(s.parent_id,s.id,c.term_id,c.id,'submitted','管理员手动安排：'||trim(p_reason),v_previous) returning id into v_id;
  insert into public.application_course_choices(application_id,course_id,include_book_fee) values(v_id,c.id,coalesce(p_include_book_fee,true));
  update public.applications set status='accepted',decided_at=v_time,updated_at=v_time where id=v_id;
  if old_app.id is not null then
    if old_app.status in ('accepted','payment_open','invoiced','paid','enrolled') then perform public.drop_course_application(old_app.id);
    else update public.applications set status='withdrawn',updated_at=v_time,admin_notes=concat_ws(E'\n',nullif(admin_notes,''),'管理员换课：'||trim(p_reason)) where id=old_app.id;end if;
  end if;
  insert into public.admin_course_changes(request_id,student_id,from_application_id,to_application_id,changed_by,grade_override,reason)
    values(p_request_id,s.id,old_app.id,v_id,auth.uid(),v_override,trim(p_reason));
  return jsonb_build_object('applicationId',v_id,'status','accepted','gradeOverride',v_override,'repeated',false);
end $$;
revoke all on function public.admin_change_student_course(uuid,uuid,uuid,text,uuid,timestamptz,boolean,boolean) from public,anon;
grant execute on function public.admin_change_student_course(uuid,uuid,uuid,text,uuid,timestamptz,boolean,boolean) to authenticated;
notify pgrst,'reload schema';
commit;

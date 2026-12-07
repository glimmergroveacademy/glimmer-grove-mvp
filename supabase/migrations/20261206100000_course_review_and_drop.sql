begin;
alter table public.applications add column if not exists dropped_at timestamptz;
alter table public.applications add column if not exists dropped_by uuid references public.profiles(id);
alter table public.enrollments add column if not exists dropped_at timestamptz;
alter table public.enrollments add column if not exists dropped_by uuid references public.profiles(id);
-- Dropping a course ends class access but preserves the family's billing history.
create or replace function public.invoice_access_for(p_invoice uuid,p_parent uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.invoices i where i.id=p_invoice
    and public.student_access_for(i.student_id,p_parent)
    and (i.application_id is null or exists(select 1 from public.applications a where a.id=i.application_id
      and a.student_id=i.student_id and (a.status in ('payment_open','invoiced','paid','enrolled') or a.dropped_at is not null)))
    and (i.enrollment_id is null or exists(select 1 from public.enrollments e where e.id=i.enrollment_id and e.student_id=i.student_id)))
$$;
-- Keep each past enrollment intact when a student drops and later registers again.
alter table public.enrollments drop constraint if exists enrollments_student_id_course_id_term_id_key;
create unique index if not exists one_active_enrollment_per_student_course_term
  on public.enrollments(student_id,course_id,term_id) where status='active';
alter table public.parent_request_events drop constraint if exists parent_request_events_event_type_check;
alter table public.parent_request_events add constraint parent_request_events_event_type_check
  check(event_type in ('submitted','withdrawn','replaced','baseline','seat_cancelled','course_dropped'));

create or replace function public.guard_dropped_application()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' and old.dropped_at is not null then
    if new.status<>'withdrawn' then raise exception '已退课的历史申请不能重新启用，请重新提交申请';end if;
    new.dropped_at:=old.dropped_at;new.dropped_by:=old.dropped_by;
  elsif new.dropped_at is not null and auth.uid() is not null and not public.is_admin() and auth.role() is distinct from 'service_role' then
    raise exception '只有管理员可以办理退课';
  end if;
  return new;
end $$;
drop trigger if exists guard_dropped_application on public.applications;
create trigger guard_dropped_application before insert or update on public.applications
  for each row execute function public.guard_dropped_application();
revoke all on function public.guard_dropped_application() from public,anon,authenticated;

create or replace function public.decide_course_application(p_application_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.applications;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以审核课程申请';end if;
  if p_status is null or p_status not in ('accepted','waitlisted','declined') then raise exception '请选择通过、候补或拒绝';end if;
  select * into a from public.applications where id=p_application_id for update;
  if not found or a.superseded_at is not null or a.dropped_at is not null or a.status not in ('submitted','under_review','waitlisted') then
    raise exception '申请状态已变更，请刷新后查看';end if;
  if exists(select 1 from public.students where id=a.student_id and deleted_at is not null) then raise exception '学生档案已移除';end if;
  update public.applications set status=p_status::public.application_status,decided_at=clock_timestamp(),updated_at=clock_timestamp() where id=a.id;
  return jsonb_build_object('id',a.id,'status',p_status);
end $$;

create or replace function public.drop_course_application(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.applications;v_student uuid;v_time timestamptz:=clock_timestamp();
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以办理退课';end if;
  select student_id into v_student from public.applications where id=p_application_id;
  perform 1 from public.students where id=v_student for update;
  select * into a from public.applications where id=p_application_id for update;
  if not found or a.superseded_at is not null then raise exception '此申请已发生变化，请刷新后重试';end if;
  if a.dropped_at is not null then return jsonb_build_object('applicationId',a.id,'dropped_at',a.dropped_at);end if;
  if a.status not in ('accepted','payment_open','invoiced','paid','enrolled') then raise exception '只有已通过的课程可以退课';end if;
  if a.course_id is null or (select count(*) from public.application_course_choices where application_id=a.id)<>1 then
    raise exception '此历史申请包含多门课程，请先拆分后再办理单门退课';end if;
  update public.applications set status='withdrawn',dropped_at=v_time,dropped_by=auth.uid(),updated_at=v_time where id=a.id;
  update public.enrollments set status='cancelled',dropped_at=v_time,dropped_by=auth.uid(),updated_at=v_time
    where student_id=a.student_id and course_id=a.course_id and term_id=a.term_id and status='active';
  -- The existing withdrawal trigger writes the immutable snapshot in this same
  -- transaction. Identify this school action separately from a parent's withdrawal.
  update public.parent_request_events set event_type='course_dropped',occurred_at=v_time,
    snapshot=snapshot||jsonb_build_object('dropped_at',v_time,'dropped_by',auth.uid())
    where request_kind='course' and request_id=a.id and event_type='withdrawn' and transaction_id=txid_current();
  return jsonb_build_object('applicationId',a.id,'dropped_at',v_time);
end $$;

create or replace function public.finalize_course_enrollment(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.applications;v_student uuid;i public.invoices;choice record;existing public.enrollments;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以确认入班';end if;
  select student_id into v_student from public.applications where id=p_application_id;
  perform 1 from public.students where id=v_student and deleted_at is null for update;
  if not found then raise exception '找不到生效的学生档案';end if;
  select * into a from public.applications where id=p_application_id for update;
  if not found or a.superseded_at is not null or a.dropped_at is not null or a.status not in ('accepted','payment_open','invoiced','paid','enrolled') then
    raise exception '此申请无法确认入班，请刷新后重试';end if;
  if not exists(select 1 from public.application_course_choices where application_id=a.id) then raise exception '申请未选择课程';end if;
  select * into i from public.invoices where application_id=a.id and status<>'void' order by created_at desc,id desc limit 1 for share;
  if not found or (i.status<>'paid' and i.paid_cents<i.total_cents) then raise exception '账单尚未付清，不能确认入班';end if;
  for choice in select * from public.application_course_choices where application_id=a.id loop
    if exists(select 1 from public.courses where id=choice.course_id and (deleted_at is not null or status='deleted')) then raise exception '课程已删除，不能确认入班';end if;
    select * into existing from public.enrollments where student_id=a.student_id and course_id=choice.course_id and term_id=a.term_id and status='active' for update;
    if found then
      if existing.application_id is distinct from a.id then raise exception '此学生已有该课程的有效名额';end if;
    else
      insert into public.enrollments(application_id,student_id,course_id,term_id,include_book_fee,status)
        values(a.id,a.student_id,choice.course_id,a.term_id,choice.include_book_fee,'active');
    end if;
  end loop;
  update public.applications set status='enrolled',enrolled_at=coalesce(enrolled_at,clock_timestamp()),updated_at=clock_timestamp() where id=a.id;
  return jsonb_build_object('applicationId',a.id,'invoiceId',i.id);
end $$;
revoke all on function public.decide_course_application(uuid,text),public.drop_course_application(uuid),public.finalize_course_enrollment(uuid) from public,anon;
grant execute on function public.decide_course_application(uuid,text),public.drop_course_application(uuid),public.finalize_course_enrollment(uuid) to authenticated;
commit;

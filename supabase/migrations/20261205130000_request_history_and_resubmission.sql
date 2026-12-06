begin;
alter table public.applications add column if not exists superseded_at timestamptz;
alter table public.applications add column if not exists replaces_application_id uuid references public.applications(id);
alter table public.applications add column if not exists course_id uuid references public.courses(id);
alter table public.applications drop constraint if exists applications_student_id_term_id_key;
-- Split existing unbilled bundles without changing any financial or enrollment records.
-- Lock the tables while the temporary migration-only trigger suspension is active.
alter table public.applications disable trigger guard_student_term_registration;
alter table public.application_course_choices disable trigger guard_student_term_registration;
alter table public.application_course_choices disable trigger reject_deleted_course_choice;
do $$declare v_app public.applications;v_choice record;v_id uuid;v_first boolean;begin
  for v_app in select a.* from public.applications a where a.course_id is null order by a.created_at,a.id for update loop
    if (select count(*) from public.application_course_choices where application_id=v_app.id)>1 and (
      exists(select 1 from public.invoices where application_id=v_app.id) or
      exists(select 1 from public.enrollments where student_id=v_app.student_id and term_id=v_app.term_id)) then
      raise exception '存在已有账单或报名的合并申请，需要保留原账单并单独迁移';end if;
    v_first:=true;
    for v_choice in select * from public.application_course_choices where application_id=v_app.id order by created_at,id loop
      if v_first then
        update public.applications set course_id=v_choice.course_id where id=v_app.id;
        v_first:=false;
      else
        v_id:=gen_random_uuid();
        insert into public.applications select (jsonb_populate_record(null::public.applications,
          to_jsonb(v_app)||jsonb_build_object('id',v_id,'course_id',v_choice.course_id))).*;
        update public.application_course_choices set application_id=v_id where id=v_choice.id;
      end if;
    end loop;
  end loop;
end $$;
alter table public.applications enable trigger guard_student_term_registration;
alter table public.application_course_choices enable trigger guard_student_term_registration;
alter table public.application_course_choices enable trigger reject_deleted_course_choice;
create unique index if not exists one_current_application_per_student_course on public.applications(student_id,term_id,course_id) where superseded_at is null and course_id is not null;

create or replace function public.enforce_one_course_per_application()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if (select course_id from public.applications where id=new.application_id) is distinct from new.course_id then
    raise exception '每门课程需要单独申请';end if;
  return new;
end $$;
drop trigger if exists enforce_one_course_per_application on public.application_course_choices;
create trigger enforce_one_course_per_application before insert or update on public.application_course_choices for each row execute function public.enforce_one_course_per_application();

create or replace function public.guard_parent_student_record()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_table_name='applications' and tg_op='UPDATE' and old.superseded_at is not null then
    raise exception '此申请已存档，请查看当前申请';end if;
  if auth.uid() is not null and not public.is_admin() and auth.role() is distinct from 'service_role' then
    if not public.can_manage_student(new.student_id) then raise exception '无权管理此孩子';end if;
    if tg_op='INSERT' and new.parent_id is distinct from (select parent_id from public.students where id=new.student_id) then raise exception '孩子所属账号不匹配';end if;
    if tg_op='UPDATE' then
      if new.parent_id is distinct from old.parent_id or new.student_id is distinct from old.student_id then raise exception '不能更换报名关联的家长或孩子';end if;
      if tg_table_name='applications' then
        if new.status='withdrawn' and old.status in ('submitted','under_review') and old.decided_at is null
          and (to_jsonb(new)-array['status','updated_at'])=(to_jsonb(old)-array['status','updated_at']) then return new;end if;
        if old.status='withdrawn' and new.status='withdrawn' and old.superseded_at is null and new.superseded_at is not null
          and (to_jsonb(new)-array['superseded_at','updated_at'])=(to_jsonb(old)-array['superseded_at','updated_at']) then return new;end if;
        if old.status<>'submitted' or new.status<>'submitted'
          or (to_jsonb(new)-array['parent_notes','requested_bus_service','updated_at']) is distinct from
             (to_jsonb(old)-array['parent_notes','requested_bus_service','updated_at']) then
          raise exception '请刷新页面，通过课程页面重新提交；审核完成的申请请联系学校';end if;
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.submit_parent_course_application(p_student_id uuid,p_course_id uuid,p_parent_note text default '',p_include_book_fee boolean default true)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_student public.students;v_course public.courses;v_application public.applications;v_id uuid;v_previous uuid;v_added boolean:=false;
begin
  if auth.uid() is null then raise exception '请先登录家长账号';end if;
  select * into v_student from public.students where id=p_student_id and deleted_at is null for update;
  if not found or not public.can_edit_student(p_student_id) then raise exception '当前权限不允许为此孩子申请课程';end if;
  select * into v_course from public.courses where id=p_course_id for share;
  if not found or v_course.deleted_at is not null or v_course.status<>'open' then raise exception '课程已关闭或删除，无法申请';end if;
  perform 1 from public.terms where id=v_course.term_id and status='active' and application_open for share;
  if not found then raise exception '学期已切换或报名已关闭，请刷新后重试';end if;
  if cardinality(v_course.eligible_grades)>0 and not (v_student.grade=any(v_course.eligible_grades)) then
    raise exception '这个孩子的年级不在课程适用范围内';end if;
  perform public.assert_student_term_reviewed(p_student_id,v_course.term_id);
  select * into v_application from public.applications where student_id=p_student_id and term_id=v_course.term_id and course_id=p_course_id and superseded_at is null for update;
  if found then
    if v_application.status='withdrawn' then
      v_previous:=v_application.id;
      update public.applications set superseded_at=clock_timestamp() where id=v_previous;
    elsif v_application.status='submitted' then
      v_id:=v_application.id;
    else
      raise exception '这个孩子本学期的申请已进入审核流程，请联系学校调整课程';
    end if;
  end if;
  if v_id is null then
    insert into public.applications(parent_id,student_id,term_id,course_id,parent_notes,replaces_application_id)
      values(v_student.parent_id,p_student_id,v_course.term_id,p_course_id,coalesce(p_parent_note,''),v_previous) returning id into v_id;
  end if;
  if not exists(select 1 from public.application_course_choices where application_id=v_id and course_id=p_course_id) then
    insert into public.application_course_choices(application_id,course_id,include_book_fee)
      values(v_id,p_course_id,coalesce(p_include_book_fee,true));
    v_added:=true;
  end if;
  return jsonb_build_object('id',v_id,'status','submitted','added',v_added,'resubmitted',v_previous is not null);
end $$;
revoke all on function public.submit_parent_course_application(uuid,uuid,text,boolean) from public,anon;
grant execute on function public.submit_parent_course_application(uuid,uuid,text,boolean) to authenticated;
revoke insert on public.applications from authenticated;

create table if not exists public.parent_request_events (
  id bigint generated always as identity primary key,
  request_kind text not null check(request_kind in ('course','transport')),
  request_id uuid not null,
  student_id uuid not null references public.students(id),
  term_id uuid not null references public.terms(id),
  event_type text not null check(event_type in ('submitted','withdrawn','replaced','baseline')),
  occurred_at timestamptz not null,
  actor_id uuid references public.profiles(id),
  transaction_id bigint not null default txid_current(),
  snapshot jsonb not null,
  unique(request_kind,request_id,event_type,transaction_id)
);
create index if not exists request_history_student_page on public.parent_request_events(student_id,id desc);
alter table public.parent_request_events enable row level security;
revoke all on public.parent_request_events from public,anon,authenticated;
grant select on public.parent_request_events to authenticated;
drop policy if exists "families read request history" on public.parent_request_events;
create policy "families read request history" on public.parent_request_events for select to authenticated
  using(public.is_admin() or public.can_manage_student(student_id));

create or replace function public.request_history_snapshot(p_kind text,p_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_snapshot jsonb;
begin
  if p_kind='course' then
    select jsonb_build_object('student',s.full_name,'term',t.name,'status',a.status,'note',a.parent_notes,
      'courses',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'category',c.category,'include_book_fee',x.include_book_fee) order by x.created_at,x.id)
        from public.application_course_choices x join public.courses c on c.id=x.course_id where x.application_id=a.id),'[]'::jsonb))
      into v_snapshot from public.applications a join public.students s on s.id=a.student_id join public.terms t on t.id=a.term_id where a.id=p_id;
  else
    select jsonb_build_object('student',s.full_name,'term',t.name,'status',r.status,'note',r.schedule_note,
      'school',r.school_name,'seat',r.seat_requirement,'semester_fee_cents',r.semester_fee_cents,'monthly_fee_cents',r.monthly_fee_cents)
      into v_snapshot from public.transport_requests r join public.students s on s.id=r.student_id join public.terms t on t.id=r.term_id where r.id=p_id;
  end if;
  return v_snapshot;
end $$;
revoke all on function public.request_history_snapshot(text,uuid) from public,anon,authenticated;

create or replace function public.record_parent_request_event()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_kind text;v_id uuid;v_student uuid;v_term uuid;v_event text;v_time timestamptz;
begin
  if tg_table_name='application_course_choices' then
    v_kind:='course';v_id:=new.application_id;v_event:='submitted';v_time:=new.created_at;
    select student_id,term_id into v_student,v_term from public.applications where id=v_id and status='submitted' and superseded_at is null;
    if not found then return new;end if;
  else
    v_kind:=case when tg_table_name='applications' then 'course' else 'transport' end;
    v_id:=new.id;v_student:=new.student_id;v_term:=new.term_id;
    if tg_op='INSERT' then v_event:='submitted';v_time:=new.created_at;
    elsif new.status='withdrawn' and old.status is distinct from new.status then v_event:='withdrawn';v_time:=clock_timestamp();
    elsif old.superseded_at is null and new.superseded_at is not null then v_event:='replaced';v_time:=new.superseded_at;
    else return new;end if;
  end if;
  if v_term is null then return new;end if;
  insert into public.parent_request_events(request_kind,request_id,student_id,term_id,event_type,occurred_at,actor_id,snapshot)
    values(v_kind,v_id,v_student,v_term,v_event,v_time,auth.uid(),public.request_history_snapshot(v_kind,v_id))
    on conflict(request_kind,request_id,event_type,transaction_id) do update set snapshot=excluded.snapshot;
  return new;
end $$;
drop trigger if exists record_course_request_event on public.applications;
create trigger record_course_request_event after insert or update on public.applications for each row execute function public.record_parent_request_event();
drop trigger if exists record_course_choice_submission on public.application_course_choices;
create trigger record_course_choice_submission after insert on public.application_course_choices for each row execute function public.record_parent_request_event();
drop trigger if exists record_transport_request_event on public.transport_requests;
create trigger record_transport_request_event after insert or update on public.transport_requests for each row execute function public.record_parent_request_event();

-- Only the known, current snapshot is imported. Do not invent old action times.
insert into public.parent_request_events(request_kind,request_id,student_id,term_id,event_type,occurred_at,snapshot)
  select 'course',a.id,a.student_id,a.term_id,'baseline',a.created_at,public.request_history_snapshot('course',a.id)
  from public.applications a where not exists(select 1 from public.parent_request_events e where e.request_kind='course' and e.request_id=a.id);
insert into public.parent_request_events(request_kind,request_id,student_id,term_id,event_type,occurred_at,snapshot)
  select 'transport',r.id,r.student_id,r.term_id,'baseline',r.created_at,public.request_history_snapshot('transport',r.id)
  from public.transport_requests r where r.term_id is not null and not exists(select 1 from public.parent_request_events e where e.request_kind='transport' and e.request_id=r.id);
create or replace function public.submit_transport_request(
  p_student_id uuid,p_destination_id uuid,p_seat_requirement text,p_schedule_note text,
  p_semester_fee_cents integer,p_monthly_fee_cents integer default null,
  p_replace_id uuid default null,p_replace_updated_at timestamptz default null
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_owner uuid;v_destination public.transport_destinations;v_existing public.transport_requests;
  v_id uuid;v_replaced boolean:=false;
begin
  if auth.uid() is null then raise exception '请先登录家长账号';end if;
  -- Serialize all submissions for this child, including from different guardians/devices.
  select parent_id into v_owner from public.students where id=p_student_id and deleted_at is null for update;
  if not found or not (public.is_admin() or public.can_edit_student(p_student_id)) then
    raise exception '当前权限不允许提交此孩子的校车申请';end if;
  select * into v_destination from public.transport_destinations where id=p_destination_id for share;
  if not found then raise exception '请选择当前学期的校车学校';end if;
  perform 1 from public.terms where id=v_destination.term_id and status='active' for share;
  if not found then raise exception '该目的地不属于当前开放的学期';end if;
  perform public.assert_student_term_reviewed(p_student_id,v_destination.term_id);
  if p_seat_requirement is null or p_seat_requirement not in ('carseat','booster','no_need') then
    raise exception '请选择安全座椅类型';end if;
  if p_semester_fee_cents is distinct from v_destination.semester_fee_cents
    or p_monthly_fee_cents is distinct from v_destination.monthly_fee_cents then
    raise exception '校车价格已更新，请刷新页面确认最新价格后再申请';end if;
  select * into v_existing from public.transport_requests where student_id=p_student_id
    and term_id=v_destination.term_id and superseded_at is null for update;
  if found then
    if v_existing.status<>'withdrawn' and (p_replace_id is distinct from v_existing.id or p_replace_updated_at is distinct from v_existing.updated_at) then
      return jsonb_build_object('requires_confirmation',true,'existing',jsonb_build_object(
        'id',v_existing.id,'schoolName',v_existing.school_name,'seatRequirement',v_existing.seat_requirement,
        'status',v_existing.status,'updatedAt',v_existing.updated_at));
    end if;
    update public.transport_requests set superseded_at=clock_timestamp() where id=v_existing.id;
    v_replaced:=v_existing.status<>'withdrawn';
  elsif p_replace_id is not null then
    raise exception '原申请已发生变化，请刷新后重新提交';
  end if;
  insert into public.transport_requests(parent_id,student_id,term_id,destination_id,school_name,
    service_type,seat_requirement,schedule_note,semester_fee_cents,monthly_fee_cents,replaces_request_id)
    values(v_owner,p_student_id,v_destination.term_id,v_destination.id,v_destination.school_name,
      '放学校车',p_seat_requirement,coalesce(trim(p_schedule_note),''),
      p_semester_fee_cents,p_monthly_fee_cents,v_existing.id)
    returning id into v_id;
  return jsonb_build_object('id',v_id,'status','pending','replaced',v_replaced,'requires_confirmation',false);
end $$;

commit;

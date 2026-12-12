begin;
alter table public.courses add column allow_trial boolean not null default false;
alter table public.applications add column is_trial boolean not null default false,
  add column trial_confirmed_at timestamptz,add column trial_confirmed_by uuid references public.profiles(id);
alter table public.applications add constraint valid_trial_confirmation check(
 (trial_confirmed_at is null and trial_confirmed_by is null) or (is_trial and trial_confirmed_at is not null and trial_confirmed_by is not null));

drop function public.submit_parent_course_application(uuid,uuid,text,boolean,boolean,boolean);
create or replace function public.submit_parent_course_application(p_student_id uuid,p_course_id uuid,p_parent_note text default '',p_include_book_fee boolean default false,p_include_material_fee boolean default false,p_include_clothing_fee boolean default false,p_is_trial boolean default false)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_student public.students;v_course public.courses;v_application public.applications;v_id uuid;v_previous uuid;v_added boolean:=false;
begin
  if auth.uid() is null then raise exception '请先登录家长账号';end if;
  select * into v_student from public.students where id=p_student_id and deleted_at is null for update;
  if not found or not public.can_edit_student(p_student_id) then raise exception '当前权限不允许为此孩子申请课程';end if;
  select * into v_course from public.courses where id=p_course_id for share;
  if not found or v_course.deleted_at is not null or v_course.status<>'open' then raise exception '课程已关闭或删除，无法申请';end if;
  if coalesce(p_is_trial,false) and (not v_course.allow_trial or lower(btrim(v_course.category))='camp') then raise exception '这门课程未开放试课';end if;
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
      if v_application.is_trial is distinct from coalesce(p_is_trial,false) then raise exception '已提交的申请类型不同，请先撤回再重新申请';end if;
      v_id:=v_application.id;
    else
      raise exception '这个孩子本学期的申请已进入审核流程，请联系学校调整课程';
    end if;
  end if;
  if v_id is null then
    insert into public.applications(parent_id,student_id,term_id,course_id,parent_notes,replaces_application_id,is_trial)
      values(v_student.parent_id,p_student_id,v_course.term_id,p_course_id,coalesce(p_parent_note,''),v_previous,coalesce(p_is_trial,false)) returning id into v_id;
  end if;
  if not exists(select 1 from public.application_course_choices where application_id=v_id and course_id=p_course_id) then
    insert into public.application_course_choices(application_id,course_id,include_book_fee,include_material_fee,include_clothing_fee)
      values(v_id,p_course_id,coalesce(p_include_book_fee,false),coalesce(p_include_material_fee,false),coalesce(p_include_clothing_fee,false));
    v_added:=true;
  end if;
  return jsonb_build_object('id',v_id,'status','submitted','added',v_added,'resubmitted',v_previous is not null);
end $$;
revoke all on function public.submit_parent_course_application(uuid,uuid,text,boolean,boolean,boolean,boolean) from public,anon;
grant execute on function public.submit_parent_course_application(uuid,uuid,text,boolean,boolean,boolean,boolean) to authenticated;

create function public.assert_parent_trial_decision(p_application public.applications,p_decision text)
returns void language plpgsql security definer set search_path=public as $$
declare t public.terms;
begin
 if auth.uid() is null or not public.can_edit_student(p_application.student_id) then raise exception '当前权限不能确认注册或退出试课';end if;
 if not p_application.is_trial or p_application.trial_confirmed_at is not null or p_application.status<>'accepted' or p_application.superseded_at is not null or p_application.dropped_at is not null then raise exception '试课状态已变更，请刷新后重试';end if;
 if p_decision not in ('register','withdraw') or p_decision is null then raise exception '请选择确认注册或退课';end if;
 perform 1 from public.students where id=p_application.student_id and deleted_at is null;
 if not found then raise exception '学生档案已移除';end if;
 perform 1 from public.courses where id=p_application.course_id and deleted_at is null and status<>'deleted';
 if not found then raise exception '课程已删除，请联系学校';end if;
 if p_decision='register' then
   select * into t from public.terms where id=p_application.term_id for share;
   if t.status<>'active' or t.starts_on is null or (clock_timestamp() at time zone 'America/Chicago')::date<t.starts_on+14 then raise exception '学期开始满两周后可确认注册';end if;
   if t.ends_on is not null and (clock_timestamp() at time zone 'America/Chicago')::date>t.ends_on then raise exception '学期已结束，请联系学校';end if;
   perform public.assert_student_term_reviewed(p_application.student_id,p_application.term_id);
 end if;
 if exists(select 1 from public.invoices i where i.status<>'void' and (i.application_id=p_application.id or exists(select 1 from public.invoice_items x where x.invoice_id=i.id and x.application_id=p_application.id))) then raise exception '此申请已有账单，请联系学校处理';end if;
end $$;
revoke all on function public.assert_parent_trial_decision(public.applications,text) from public,anon,authenticated;

create function public.guard_course_trial_fields()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' then
   if new.is_trial and not exists(select 1 from public.courses c where c.id=new.course_id and c.allow_trial and lower(btrim(c.category))<>'camp') then raise exception '这门课程未开放试课';end if;
   if new.trial_confirmed_at is not null or new.trial_confirmed_by is not null then raise exception '新试课申请不能预先确认注册';end if;
   if new.is_trial and auth.uid() is not null and not public.is_admin() and (new.status<>'submitted' or new.decided_at is not null) then raise exception '试课申请须由学校审核';end if;
 else
   if new.is_trial is distinct from old.is_trial then raise exception '不能修改已提交申请的试课类型';end if;
   if new.trial_confirmed_at is distinct from old.trial_confirmed_at or new.trial_confirmed_by is distinct from old.trial_confirmed_by then
     if old.trial_confirmed_at is not null or new.trial_confirmed_at is null or new.trial_confirmed_by is distinct from auth.uid() or new.status<>'submitted' then raise exception '试课注册记录不能修改';end if;
     perform public.assert_parent_trial_decision(old,'register');
   end if;
 end if;
 return new;
end $$;
revoke all on function public.guard_course_trial_fields() from public,anon,authenticated;
create trigger guard_course_trial_fields before insert or update on public.applications for each row execute function public.guard_course_trial_fields();

create function public.resolve_parent_trial_application(p_application_id uuid,p_decision text,p_expected_updated_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.applications;v_now timestamptz:=clock_timestamp();
begin
 select * into a from public.applications where id=p_application_id for update;
 if not found or auth.uid() is null or not public.can_edit_student(a.student_id) then raise exception '当前权限不能处理此试课申请';end if;
 if a.is_trial and a.superseded_at is null and ((p_decision='register' and a.trial_confirmed_at is not null) or (p_decision='withdraw' and a.status='withdrawn' and a.trial_confirmed_at is null)) then return jsonb_build_object('id',a.id,'status',a.status,'already_processed',true);end if;
 if p_expected_updated_at is not null and a.updated_at is distinct from p_expected_updated_at then raise exception '申请已更新，请刷新后重试';end if;
 perform public.assert_parent_trial_decision(a,p_decision);
 if p_decision='register' then
   update public.applications set status='submitted',decided_at=null,trial_confirmed_at=v_now,trial_confirmed_by=auth.uid(),updated_at=v_now where id=a.id;
 else
   update public.applications set status='withdrawn',updated_at=v_now where id=a.id;
 end if;
 return jsonb_build_object('id',a.id,'status',case when p_decision='register' then 'submitted' else 'withdrawn' end,'already_processed',false);
end $$;
revoke all on function public.resolve_parent_trial_application(uuid,text,timestamptz) from public,anon;
grant execute on function public.resolve_parent_trial_application(uuid,text,timestamptz) to authenticated;

alter table public.parent_request_events drop constraint parent_request_events_event_type_check;
alter table public.parent_request_events add constraint parent_request_events_event_type_check check(event_type in ('submitted','withdrawn','replaced','baseline','seat_cancelled','course_dropped','trial_registered'));
alter function public.request_history_snapshot(text,uuid) rename to request_history_snapshot_before_trial;
revoke all on function public.request_history_snapshot_before_trial(text,uuid) from public,anon,authenticated;
create function public.request_history_snapshot(p_kind text,p_id uuid)
returns jsonb language sql stable security definer set search_path=public as $$
 select public.request_history_snapshot_before_trial(p_kind,p_id)||case when p_kind='course' then coalesce((select jsonb_build_object('is_trial',a.is_trial,'trial_confirmed_at',a.trial_confirmed_at) from public.applications a where a.id=p_id),'{}'::jsonb) else '{}'::jsonb end
$$;
revoke all on function public.request_history_snapshot(text,uuid) from public,anon,authenticated;
create function public.record_trial_registration()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if old.trial_confirmed_at is null and new.trial_confirmed_at is not null then
  insert into public.parent_request_events(request_kind,request_id,student_id,term_id,event_type,occurred_at,actor_id,snapshot)
  values('course',new.id,new.student_id,new.term_id,'trial_registered',new.trial_confirmed_at,auth.uid(),public.request_history_snapshot('course',new.id));
 end if;
 return new;
end $$;
revoke all on function public.record_trial_registration() from public,anon,authenticated;
create trigger record_trial_registration after update on public.applications for each row execute function public.record_trial_registration();

-- Both initial and recurring invoice previews must reject unconfirmed trials.
alter function public.preview_combined_invoice(uuid,uuid,uuid[],uuid[],text,text) rename to preview_combined_invoice_before_trial;
revoke all on function public.preview_combined_invoice_before_trial(uuid,uuid,uuid[],uuid[],text,text) from public,anon,authenticated;
create function public.preview_combined_invoice(p_student_id uuid,p_term_id uuid,p_application_ids uuid[],p_transport_ids uuid[],p_plan text default 'preferred',p_month text default null)
returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以预览合并账单';end if;
 if exists(select 1 from public.applications where id=any(p_application_ids) and is_trial and trial_confirmed_at is null) then raise exception '试课申请暂不开票，请等待家长确认注册并重新审核通过';end if;
 return public.preview_combined_invoice_before_trial(p_student_id,p_term_id,p_application_ids,p_transport_ids,p_plan,p_month);
end $$;
revoke all on function public.preview_combined_invoice(uuid,uuid,uuid[],uuid[],text,text) from public,anon;
grant execute on function public.preview_combined_invoice(uuid,uuid,uuid[],uuid[],text,text) to authenticated;

-- Guard legacy invoice paths and direct writes too, including all fee items.
create function public.guard_trial_invoice_source()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.application_id is not null and exists(select 1 from public.applications where id=new.application_id and is_trial and (trial_confirmed_at is null or status not in ('accepted','payment_open','invoiced','paid','enrolled'))) then raise exception '试课申请须由家长确认注册并重新审核通过后才能开票';end if;
 return new;
end $$;
revoke all on function public.guard_trial_invoice_source() from public,anon,authenticated;
create trigger guard_trial_invoice_source before insert or update of application_id on public.invoices for each row execute function public.guard_trial_invoice_source();
create trigger guard_trial_invoice_source before insert or update of application_id on public.invoice_items for each row execute function public.guard_trial_invoice_source();

create or replace function public.guard_parent_student_record()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_table_name='applications' and tg_op='UPDATE' and old.superseded_at is not null then
    raise exception '此申请已存档，请查看当前申请';end if;
  if tg_table_name='applications' and tg_op='UPDATE' and old.is_trial and old.trial_confirmed_at is null and old.status='accepted' then
    if new.status='submitted' and new.trial_confirmed_at is not null and new.trial_confirmed_by=auth.uid()
      and new.decided_at is null and (to_jsonb(new)-array['status','updated_at','decided_at','trial_confirmed_at','trial_confirmed_by'])=(to_jsonb(old)-array['status','updated_at','decided_at','trial_confirmed_at','trial_confirmed_by']) then
      perform public.assert_parent_trial_decision(old,'register');
      new.trial_confirmed_at:=clock_timestamp();new.updated_at:=new.trial_confirmed_at;return new;
    elsif new.status='withdrawn' and (to_jsonb(new)-array['status','updated_at'])=(to_jsonb(old)-array['status','updated_at']) then
      perform public.assert_parent_trial_decision(old,'withdraw');return new;
    end if;
  end if;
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


notify pgrst,'reload schema';
commit;

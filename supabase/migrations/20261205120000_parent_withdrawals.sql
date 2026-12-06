begin;
-- Retain the existing edit restrictions, allowing only a status-only withdrawal
-- before the school has made a decision. Parent RLS still routes this via RPC.
create or replace function public.guard_parent_student_record()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_admin() and auth.role() is distinct from 'service_role' then
    if not public.can_manage_student(new.student_id) then raise exception '无权管理此孩子';end if;
    if tg_op='INSERT' and new.parent_id is distinct from (select parent_id from public.students where id=new.student_id) then raise exception '孩子所属账号不匹配';end if;
    if tg_op='UPDATE' then
      if new.parent_id is distinct from old.parent_id or new.student_id is distinct from old.student_id then raise exception '不能更换报名关联的家长或孩子';end if;
      if tg_table_name='applications' then
        if new.status='withdrawn' and old.status in ('submitted','under_review') and old.decided_at is null
          and (to_jsonb(new)-array['status','updated_at'])=(to_jsonb(old)-array['status','updated_at']) then return new;end if;
        if old.status not in ('submitted','withdrawn') or new.status<>'submitted'
          or (to_jsonb(new)-array['status','parent_notes','requested_bus_service','updated_at']) is distinct from
             (to_jsonb(old)-array['status','parent_notes','requested_bus_service','updated_at']) then
          raise exception '申请已进入审核流程，请联系学校调整';end if;
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.withdraw_parent_application(p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_student uuid;v_request public.applications;
begin
  if auth.uid() is null then raise exception '请先登录家长账号';end if;
  select student_id into v_student from public.applications where id=p_request_id;
  perform 1 from public.students where id=v_student and deleted_at is null for update;
  if not found or not public.can_edit_student(v_student) then raise exception '只有有共同管理权限的家长可以撤回申请';end if;
  select * into v_request from public.applications where id=p_request_id and student_id=v_student for update;
  if not found then raise exception '找不到此申请，请刷新重试';end if;
  if v_request.status='withdrawn' then return jsonb_build_object('withdrawn',true);end if;
  if v_request.status not in ('submitted','under_review') or v_request.decided_at is not null then
    return jsonb_build_object('withdrawn',false,'contact_school',true,'message','学校已完成审核，请联系学校撤回申请。');
  end if;
  update public.applications set status='withdrawn',updated_at=clock_timestamp() where id=p_request_id;
  return jsonb_build_object('withdrawn',true);
end $$;

create or replace function public.withdraw_parent_transport_request(p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_student uuid;v_request public.transport_requests;
begin
  if auth.uid() is null then raise exception '请先登录家长账号';end if;
  select student_id into v_student from public.transport_requests where id=p_request_id;
  perform 1 from public.students where id=v_student and deleted_at is null for update;
  if not found or not public.can_edit_student(v_student) then raise exception '只有有共同管理权限的家长可以撤回申请';end if;
  select * into v_request from public.transport_requests where id=p_request_id and student_id=v_student for update;
  if not found then raise exception '找不到此申请，请刷新重试';end if;
  if v_request.superseded_at is not null then
    return jsonb_build_object('withdrawn',false,'contact_school',true,'message','此申请已被新申请替代，请刷新查看当前申请。');end if;
  if v_request.status='withdrawn' then return jsonb_build_object('withdrawn',true);end if;
  if v_request.status<>'pending' then
    return jsonb_build_object('withdrawn',false,'contact_school',true,'message','学校已完成审核，请联系学校撤回接送申请。');end if;
  update public.transport_requests set status='withdrawn',updated_at=clock_timestamp() where id=p_request_id;
  return jsonb_build_object('withdrawn',true);
end $$;
revoke all on function public.withdraw_parent_application(uuid),public.withdraw_parent_transport_request(uuid) from public,anon;
grant execute on function public.withdraw_parent_application(uuid),public.withdraw_parent_transport_request(uuid) to authenticated;
commit;

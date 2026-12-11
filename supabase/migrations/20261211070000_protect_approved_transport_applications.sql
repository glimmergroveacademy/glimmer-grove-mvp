begin;
-- Keep an approved/reserved seat intact; guardians must contact school to change it.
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
    if v_existing.status in ('approved','active') then
      raise exception '申请失败：该学生本学期已有通过的 % 校车申请。如需修改，请联系学校。',v_existing.school_name;
    end if;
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


notify pgrst,'reload schema';
commit;

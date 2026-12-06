begin;
alter table public.transport_requests add column if not exists term_id uuid references public.terms(id);
alter table public.transport_requests add column if not exists superseded_at timestamptz;
alter table public.transport_requests add column if not exists replaces_request_id uuid references public.transport_requests(id);

update public.transport_requests r set term_id=d.term_id from public.transport_destinations d
  where r.destination_id=d.id and r.term_id is null;
-- Only infer legacy semesters when the date identifies exactly one term.
update public.transport_requests r set term_id=(select t.id from public.terms t
  where (r.created_at at time zone 'America/Chicago')::date between t.starts_on and t.ends_on limit 1)
  where r.term_id is null and 1=(select count(*) from public.terms t
    where (r.created_at at time zone 'America/Chicago')::date between t.starts_on and t.ends_on);
-- Retain duplicate history. Prefer an established service over a repeated pending click.
with ranked as (
  select id,row_number() over(partition by student_id,term_id order by
    case status when 'active' then 0 when 'approved' then 1 when 'pending' then 2 else 3 end,
    created_at desc,id desc) as position
  from public.transport_requests where term_id is not null and superseded_at is null
)
update public.transport_requests r set superseded_at=clock_timestamp()
  from ranked x where x.id=r.id and x.position>1;
create unique index if not exists one_current_transport_per_student_term
  on public.transport_requests(student_id,term_id) where superseded_at is null and term_id is not null;

create or replace function public.set_transport_request_term()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_term uuid;
begin
  if tg_op='INSERT' then
    select term_id into v_term from public.transport_destinations where id=new.destination_id;
    if v_term is null then raise exception '请选择当前学期的接送学校';end if;
    if new.term_id is not null and new.term_id<>v_term then raise exception '接送学期与目的地不匹配';end if;
    new.term_id:=v_term;
  elsif new.term_id is distinct from old.term_id then
    raise exception '不能更换接送申请的学期';
  end if;
  return new;
end $$;
drop trigger if exists set_transport_request_term on public.transport_requests;
create trigger set_transport_request_term before insert or update of term_id on public.transport_requests
  for each row execute function public.set_transport_request_term();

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
    raise exception '当前权限不允许提交此孩子的接送申请';end if;
  select * into v_destination from public.transport_destinations where id=p_destination_id for share;
  if not found then raise exception '请选择当前学期的接送学校';end if;
  perform 1 from public.terms where id=v_destination.term_id and status='active' for share;
  if not found then raise exception '该目的地不属于当前开放的学期';end if;
  perform public.assert_student_term_reviewed(p_student_id,v_destination.term_id);
  if p_seat_requirement is null or p_seat_requirement not in ('carseat','booster','no_need') then
    raise exception '请选择安全座椅类型';end if;
  if p_semester_fee_cents is distinct from v_destination.semester_fee_cents
    or p_monthly_fee_cents is distinct from v_destination.monthly_fee_cents then
    raise exception '接送价格已更新，请刷新页面确认最新价格后再申请';end if;
  select * into v_existing from public.transport_requests where student_id=p_student_id
    and term_id=v_destination.term_id and superseded_at is null for update;
  if found then
    if p_replace_id is distinct from v_existing.id or p_replace_updated_at is distinct from v_existing.updated_at then
      return jsonb_build_object('requires_confirmation',true,'existing',jsonb_build_object(
        'id',v_existing.id,'schoolName',v_existing.school_name,'seatRequirement',v_existing.seat_requirement,
        'status',v_existing.status,'updatedAt',v_existing.updated_at));
    end if;
    update public.transport_requests set superseded_at=clock_timestamp() where id=v_existing.id;
    v_replaced:=true;
  elsif p_replace_id is not null then
    raise exception '原申请已发生变化，请刷新后重新提交';
  end if;
  insert into public.transport_requests(parent_id,student_id,term_id,destination_id,school_name,
    service_type,seat_requirement,schedule_note,semester_fee_cents,monthly_fee_cents,replaces_request_id)
    values(v_owner,p_student_id,v_destination.term_id,v_destination.id,v_destination.school_name,
      '放学接送',p_seat_requirement,coalesce(trim(p_schedule_note),''),
      p_semester_fee_cents,p_monthly_fee_cents,case when v_replaced then v_existing.id end)
    returning id into v_id;
  return jsonb_build_object('id',v_id,'status','pending','replaced',v_replaced,'requires_confirmation',false);
end $$;
revoke all on function public.submit_transport_request(uuid,uuid,text,text,integer,integer,uuid,timestamptz) from public,anon;
grant execute on function public.submit_transport_request(uuid,uuid,text,text,integer,integer,uuid,timestamptz) to authenticated;
-- All parent creates go through the locked, confirmation-aware operation.
revoke insert on public.transport_requests from authenticated;
commit;

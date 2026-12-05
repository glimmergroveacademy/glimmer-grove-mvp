begin;
create or replace function public.snapshot_transport_destination()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_destination public.transport_destinations;
begin
  if tg_op='INSERT' and (new.seat_requirement is null or new.seat_requirement not in ('carseat','booster','no_need')) then
    raise exception '请选择安全座椅类型：carseat、booster 或 no need';
  end if;
  if tg_op='UPDATE' and not public.is_admin() then
    if new.destination_id is distinct from old.destination_id or new.semester_fee_cents is distinct from old.semester_fee_cents
      or new.monthly_fee_cents is distinct from old.monthly_fee_cents then raise exception '只有管理员可以修改接送目的地和费用';end if;
  end if;
  if tg_op='INSERT' then
    if new.destination_id is null then raise exception '请选择当前学期的接送学校，未设置价格时请联系学校';end if;
    select * into v_destination from public.transport_destinations where id=new.destination_id for share;
    if not found then raise exception '该接送目的地不存在';end if;
    perform 1 from public.terms where id=v_destination.term_id and status='active' for share;
    if not found then raise exception '该目的地不属于当前开放的学期';end if;
    if new.semester_fee_cents is null or new.semester_fee_cents is distinct from v_destination.semester_fee_cents
      or new.monthly_fee_cents is distinct from v_destination.monthly_fee_cents then
      raise exception '接送价格已更新，请刷新页面确认最新价格后再申请';
    end if;
    new.school_name:=v_destination.school_name;
    new.semester_fee_cents:=v_destination.semester_fee_cents;
    new.monthly_fee_cents:=v_destination.monthly_fee_cents;
  end if;
  return new;
end $$;
drop trigger if exists snapshot_transport_destination on public.transport_requests;
create trigger snapshot_transport_destination before insert or update on public.transport_requests
  for each row execute function public.snapshot_transport_destination();
commit;

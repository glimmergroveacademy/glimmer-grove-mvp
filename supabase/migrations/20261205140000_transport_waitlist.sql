begin;
alter table public.transport_requests add column if not exists waitlisted_at timestamptz;
alter table public.transport_requests add column if not exists cancelled_at timestamptz;
alter table public.transport_requests add column if not exists cancelled_after_payment boolean;
alter table public.invoices add column if not exists transport_request_id uuid references public.transport_requests(id) on delete restrict;

-- Existing transport fees are line items on course invoices. Match only this
-- child's semester and school, never a prior replaced request's invoice.
create or replace function public.transport_payment_state(p_request_id uuid)
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'paid',coalesce(bool_or(i.status='paid' or i.total_cents>0 and i.paid_cents>=i.total_cents),false),
    'has_payment',coalesce(bool_or(i.paid_cents>0 or i.status='paid'),false))
  from public.transport_requests r join public.invoices i on i.student_id=r.student_id
    and coalesce(i.term_id,(select a.term_id from public.applications a where a.id=i.application_id))=r.term_id
    and i.status<>'void'
    and (i.transport_request_id=r.id or i.item_key='transport:'||r.id::text or (i.transport_request_id is null and r.replaces_request_id is null and i.created_at>=r.created_at and (
      (strpos(lower(i.label),lower(r.school_name))>0 and i.label ~* '接送|校车|transport')
      or exists(select 1 from public.invoice_items x where x.invoice_id=i.id
        and strpos(lower(x.description),lower(r.school_name))>0 and x.description ~* '接送|校车|transport'))))
  where r.id=p_request_id
$$;
revoke all on function public.transport_payment_state(uuid) from public,anon,authenticated;

create or replace function public.my_transport_payment_states()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_object_agg(r.id::text,public.transport_payment_state(r.id)),'{}'::jsonb)
  from public.transport_requests r where r.superseded_at is null and auth.uid() is not null
    and (public.is_admin() or public.student_access_for(r.student_id,auth.uid()))
$$;
revoke all on function public.my_transport_payment_states() from public,anon;
grant execute on function public.my_transport_payment_states() to authenticated;

create or replace function public.set_transport_waitlisted_at()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='waitlisted' then
    if tg_op='INSERT' or old.status is distinct from 'waitlisted' then
      if auth.uid() is not null and not public.is_admin() and auth.role() is distinct from 'service_role' then
        raise exception '只有管理员可以设置校车候补';
      end if;
      new.waitlisted_at:=clock_timestamp();
    else
      new.waitlisted_at:=old.waitlisted_at;
    end if;
  else
    new.waitlisted_at:=null;
  end if;
  if new.status='cancelled' then
    if tg_op='INSERT' or old.status is distinct from 'cancelled' then
      if auth.uid() is not null and not public.is_admin() and auth.role() is distinct from 'service_role' then
        raise exception '只有管理员可以取消校车座位';
      end if;
      new.cancelled_at:=clock_timestamp();
      new.cancelled_after_payment:=coalesce((public.transport_payment_state(new.id)->>'has_payment')::boolean,false);
    else new.cancelled_at:=old.cancelled_at;new.cancelled_after_payment:=old.cancelled_after_payment;
    end if;
  else new.cancelled_at:=null;new.cancelled_after_payment:=null;
  end if;
  return new;
end $$;
drop trigger if exists set_transport_waitlisted_at on public.transport_requests;
create trigger set_transport_waitlisted_at before insert or update on public.transport_requests
  for each row execute function public.set_transport_waitlisted_at();

-- Rank the full queue before filtering access, so families see an accurate position
-- without receiving another child's name, request ID, or contact information.
create or replace function public.my_transport_waitlist_positions()
returns jsonb language sql stable security definer set search_path=public as $$
  with ranked as (
    select r.id,r.student_id,row_number() over (
      partition by r.term_id,lower(trim(r.school_name)) order by r.waitlisted_at,r.id
    ) as position
    from public.transport_requests r join public.students s on s.id=r.student_id
    where r.status='waitlisted' and r.superseded_at is null and s.deleted_at is null
  )
  select coalesce(jsonb_object_agg(id::text,position),'{}'::jsonb) from ranked
    where auth.uid() is not null and (public.is_admin() or public.student_access_for(student_id,auth.uid()))
$$;
revoke all on function public.set_transport_waitlisted_at() from public,anon,authenticated;
revoke all on function public.my_transport_waitlist_positions() from public,anon;
grant execute on function public.my_transport_waitlist_positions() to authenticated;

alter table public.parent_request_events drop constraint if exists parent_request_events_event_type_check;
alter table public.parent_request_events add constraint parent_request_events_event_type_check
  check(event_type in ('submitted','withdrawn','replaced','baseline','seat_cancelled'));

create or replace function public.record_transport_seat_cancellation()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='cancelled' and old.status is distinct from 'cancelled' and new.term_id is not null then
    insert into public.parent_request_events(request_kind,request_id,student_id,term_id,event_type,occurred_at,actor_id,snapshot)
      values('transport',new.id,new.student_id,new.term_id,'seat_cancelled',new.cancelled_at,auth.uid(),public.request_history_snapshot('transport',new.id)||jsonb_build_object('cancelled_after_payment',new.cancelled_after_payment))
      on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists record_transport_seat_cancellation on public.transport_requests;
create trigger record_transport_seat_cancellation after update on public.transport_requests
  for each row execute function public.record_transport_seat_cancellation();
revoke all on function public.record_transport_seat_cancellation() from public,anon,authenticated;

create or replace function public.cancel_transport_seat(p_request_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_request public.transport_requests;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以取消校车座位';end if;
  select * into v_request from public.transport_requests where id=p_request_id for update;
  if not found or v_request.superseded_at is not null then raise exception '此申请已发生变化，请刷新后重试';end if;
  if v_request.status='cancelled' then return v_request.id;end if;
  if v_request.status not in ('approved','active') then raise exception '只有已通过的申请可以取消座位';end if;
  update public.transport_requests set status='cancelled',updated_at=clock_timestamp() where id=p_request_id;
  return p_request_id;
end $$;
revoke all on function public.cancel_transport_seat(uuid) from public,anon;
grant execute on function public.cancel_transport_seat(uuid) to authenticated;
commit;

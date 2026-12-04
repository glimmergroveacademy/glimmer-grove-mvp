begin;
-- One tier per invited parent, across every child this owner shares with them.
create table if not exists public.parent_sharing_permissions (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  recipient_email text not null,
  permission text not null default 'view' check(permission in ('view','pay','manage')),
  updated_at timestamptz not null default now(),
  primary key(owner_id,recipient_email)
);
alter table public.parent_sharing_permissions enable row level security;
revoke all on public.parent_sharing_permissions from anon,authenticated;
-- Existing shared access was full management; preserve it during migration.
insert into public.parent_sharing_permissions(owner_id,recipient_email,permission)
  select distinct g.granted_by,lower(trim(u.email)),'manage' from public.student_guardians g
    join auth.users u on u.id=g.parent_id join public.students s on s.id=g.student_id and s.parent_id=g.granted_by
  on conflict do nothing;
insert into public.parent_sharing_permissions(owner_id,recipient_email,permission)
  select distinct sender_id,recipient_email,'manage' from public.parent_invitations where sent_at is not null
  on conflict do nothing;
alter table public.parent_invitations add column if not exists permission text not null default 'manage' check(permission in ('view','pay','manage'));
alter table public.parent_invitations alter column permission set default 'view';

create or replace function public.student_permission_for(p_student uuid,p_parent uuid)
returns text language sql stable security definer set search_path=public as $$
  select case when s.parent_id=p_parent then 'manage' else coalesce((select p.permission
    from public.parent_sharing_permissions p join auth.users u on lower(trim(u.email))=p.recipient_email
    where p.owner_id=s.parent_id and u.id=p_parent),'view') end
  from public.students s where s.id=p_student and public.student_access_for(s.id,p_parent)
$$;
revoke all on function public.student_permission_for(uuid,uuid) from public,anon,authenticated;
grant execute on function public.student_permission_for(uuid,uuid) to service_role;
create or replace function public.can_edit_student(p_student uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(public.student_permission_for(p_student,auth.uid())='manage',false)
$$;
create or replace function public.my_student_permissions()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_object_agg(s.id::text,public.student_permission_for(s.id,auth.uid())),'{}'::jsonb)
    from public.students s where public.student_access_for(s.id,auth.uid())
$$;
revoke all on function public.can_edit_student(uuid),public.my_student_permissions() from public,anon;
grant execute on function public.can_edit_student(uuid),public.my_student_permissions() to authenticated;

create or replace function public.invoice_payment_access_for(p_invoice uuid,p_parent uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.invoices i where i.id=p_invoice
    and public.invoice_access_for(i.id,p_parent) and public.student_permission_for(i.student_id,p_parent) in ('pay','manage'))
$$;
revoke all on function public.invoice_payment_access_for(uuid,uuid) from public,anon,authenticated;
grant execute on function public.invoice_payment_access_for(uuid,uuid) to service_role;
create or replace function public.can_pay_invoice(p_invoice uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select public.invoice_payment_access_for(p_invoice,auth.uid())
$$;
revoke all on function public.can_pay_invoice(uuid) from public,anon;
grant execute on function public.can_pay_invoice(uuid) to authenticated;
create or replace function public.can_create_checkout(invoice_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.invoices i where i.id=invoice_id and public.can_pay_invoice(i.id)
    and i.status in ('unpaid','partial') and i.total_cents>i.paid_cents)
$$;

-- Wrappers retain the existing validation, rate limits and email privacy.
do $$begin
  if to_regprocedure('public.reserve_parent_invitation_base(text,uuid[])') is null then
    alter function public.reserve_parent_invitation(text,uuid[]) rename to reserve_parent_invitation_base;
  end if;
  if to_regprocedure('public.my_parent_sharing_accounts_base()') is null then
    alter function public.my_parent_sharing_accounts() rename to my_parent_sharing_accounts_base;
  end if;
  if to_regprocedure('public.my_parent_invitation_records_base()') is null then
    alter function public.my_parent_invitation_records() rename to my_parent_invitation_records_base;
  end if;
  if to_regprocedure('public.apply_family_credit_base(uuid,uuid)') is null then
    alter function public.apply_family_credit(uuid,uuid) rename to apply_family_credit_base;
  end if;
  if to_regprocedure('public.save_my_student_base(jsonb,text[])') is null then
    alter function public.save_my_student(jsonb,text[]) rename to save_my_student_base;
  end if;
end $$;
revoke all on function public.reserve_parent_invitation_base(text,uuid[]),public.my_parent_sharing_accounts_base(),
  public.my_parent_invitation_records_base(),public.apply_family_credit_base(uuid,uuid),public.save_my_student_base(jsonb,text[]) from public,anon,authenticated;

create or replace function public.reserve_parent_invitation(p_email text,p_student_ids uuid[],p_permission text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_current text; v_result jsonb;
begin
  if p_permission is null or p_permission not in ('view','pay','manage') then raise exception '请选择有效的家长权限'; end if;
  select permission into v_current from public.parent_sharing_permissions where owner_id=auth.uid() and recipient_email=lower(trim(p_email));
  if v_current is not null and v_current<>p_permission then raise exception '该家长已设置统一权限，请先在共享家长中调整'; end if;
  v_result:=public.reserve_parent_invitation_base(p_email,p_student_ids);
  insert into public.parent_sharing_permissions(owner_id,recipient_email,permission)
    values(auth.uid(),v_result->>'email',p_permission) on conflict do nothing;
  update public.parent_invitations set permission=p_permission where id=(v_result->>'id')::uuid;
  return v_result;
end $$;
create or replace function public.reserve_parent_invitation(p_email text,p_student_ids uuid[])
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  return public.reserve_parent_invitation(p_email,p_student_ids,coalesce((select permission from public.parent_sharing_permissions
    where owner_id=auth.uid() and recipient_email=lower(trim(p_email))),'view'));
end $$;

create or replace function public.set_parent_sharing_permission(p_email text,p_permission text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception '请先登录'; end if;
  if p_permission is null or p_permission not in ('view','pay','manage') then raise exception '请选择有效的家长权限'; end if;
  if not exists(select 1 from public.parent_invitations where sent_at is not null and (
    (sender_id=auth.uid() and recipient_email=lower(trim(p_email))) or
    (recipient_id=auth.uid() and accepted_at is not null and sender_email=lower(trim(p_email))))) then raise exception '无权调整此家长的共享权限'; end if;
  insert into public.parent_sharing_permissions(owner_id,recipient_email,permission)
    values(auth.uid(),lower(trim(p_email)),p_permission)
    on conflict(owner_id,recipient_email) do update set permission=excluded.permission,updated_at=now();
  update public.parent_invitations set permission=p_permission where sender_id=auth.uid()
    and recipient_email=lower(trim(p_email)) and accepted_at is null;
end $$;

create or replace function public.my_parent_sharing_accounts()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(x||jsonb_build_object('permission',coalesce((select permission from public.parent_sharing_permissions
    where owner_id=auth.uid() and recipient_email=x->>'email'),'view'),
    'received_permission',coalesce((select p.permission from public.parent_sharing_permissions p join auth.users u on u.id=p.owner_id
      where lower(trim(u.email))=x->>'email' and p.recipient_email=(select lower(trim(email)) from auth.users where id=auth.uid())),'view'))),'[]'::jsonb)
    from jsonb_array_elements(public.my_parent_sharing_accounts_base()) x
$$;
create or replace function public.my_parent_invitation_records()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(x||jsonb_build_object('permission',coalesce(p.permission,i.permission)) order by i.sent_at desc),'[]'::jsonb)
    from jsonb_array_elements(public.my_parent_invitation_records_base()) x
    join public.parent_invitations i on i.id=(x->>'id')::uuid
    left join public.parent_sharing_permissions p on p.owner_id=i.sender_id and p.recipient_email=i.recipient_email
$$;
create or replace function public.apply_family_credit(p_invoice_id uuid,p_request_id uuid)
returns integer language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() and not public.can_pay_invoice(p_invoice_id) then raise exception '当前权限仅可查看账单，无法缴费'; end if;
  return public.apply_family_credit_base(p_invoice_id,p_request_id);
end $$;

create or replace function public.save_my_student(p_student jsonb,p_shared_emails text[] default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_email text;
begin
  if auth.uid() is null then raise exception '请先登录'; end if;
  -- The accepted connection may have been initiated by the other parent. When
  -- sharing one's own new child back, create a distinct, default-view tier.
  if p_shared_emails is not null then
    for v_email in select distinct lower(trim(x)) from unnest(p_shared_emails) x loop
      insert into public.parent_sharing_permissions(owner_id,recipient_email,permission)
        values(auth.uid(),v_email,'view') on conflict do nothing;
    end loop;
  end if;
  return public.save_my_student_base(p_student,p_shared_emails);
end $$;

-- RLS covers direct REST writes; triggers also cover existing security-definer
-- child save RPCs, so hiding a button is never the authorization boundary.
create or replace function public.enforce_parent_edit_permission()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_student uuid;
begin
  if auth.uid() is not null and auth.role() is distinct from 'service_role' and not public.is_admin() then
    if tg_table_name='students' then v_student:=new.id; else v_student:=new.student_id; end if;
    if not public.can_edit_student(v_student) then raise exception '当前家长权限不允许修改此孩子的资料或报名'; end if;
  end if;
  return new;
end $$;
drop trigger if exists enforce_parent_edit_permission on public.students;
create trigger enforce_parent_edit_permission before update on public.students for each row execute function public.enforce_parent_edit_permission();
drop trigger if exists enforce_parent_edit_permission on public.applications;
create trigger enforce_parent_edit_permission before insert or update on public.applications for each row execute function public.enforce_parent_edit_permission();
drop trigger if exists enforce_parent_edit_permission on public.transport_requests;
create trigger enforce_parent_edit_permission before insert or update on public.transport_requests for each row execute function public.enforce_parent_edit_permission();
drop policy if exists "shared parent edit tier" on public.students;
create policy "shared parent edit tier" on public.students as restrictive for update to authenticated
  using(public.is_admin() or public.can_edit_student(id)) with check(public.is_admin() or public.can_edit_student(id));
drop policy if exists "shared parent application tier" on public.applications;
create policy "shared parent application tier" on public.applications as restrictive for all to authenticated
  using(true) with check(public.is_admin() or public.can_edit_student(student_id));
drop policy if exists "shared parent choices tier" on public.application_course_choices;
create policy "shared parent choices tier" on public.application_course_choices as restrictive for insert to authenticated
  with check(public.is_admin() or exists(select 1 from public.applications a where a.id=application_id and public.can_edit_student(a.student_id)));
drop policy if exists "shared parent transport tier" on public.transport_requests;
create policy "shared parent transport tier" on public.transport_requests as restrictive for all to authenticated
  using(true) with check(public.is_admin() or public.can_edit_student(student_id));

create or replace function public.parent_course_edit_access(p_course uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.applications a join public.application_course_choices c on c.application_id=a.id
    where c.course_id=p_course and public.can_edit_student(a.student_id) and a.status in ('accepted','payment_open','invoiced','paid','enrolled'))
  or exists(select 1 from public.enrollments e where e.course_id=p_course and e.status='active' and public.can_edit_student(e.student_id))
$$;
revoke all on function public.parent_course_edit_access(uuid) from public,anon;
grant execute on function public.parent_course_edit_access(uuid) to authenticated;
drop policy if exists "shared parent course message tier" on public.course_messages;
create policy "shared parent course message tier" on public.course_messages as restrictive for insert to authenticated
  with check(sender_role<>'parent' or public.is_admin() or public.parent_course_edit_access(course_id));

revoke all on function public.reserve_parent_invitation(text,uuid[],text),public.reserve_parent_invitation(text,uuid[]),
  public.set_parent_sharing_permission(text,text),public.my_parent_sharing_accounts(),public.my_parent_invitation_records(),public.apply_family_credit(uuid,uuid),public.save_my_student(jsonb,text[]) from public,anon;
grant execute on function public.reserve_parent_invitation(text,uuid[],text),public.reserve_parent_invitation(text,uuid[]),
  public.set_parent_sharing_permission(text,text),public.my_parent_sharing_accounts(),public.my_parent_invitation_records(),public.apply_family_credit(uuid,uuid),public.save_my_student(jsonb,text[]) to authenticated;
commit;

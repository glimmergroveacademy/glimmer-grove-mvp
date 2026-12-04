begin;
alter table public.parent_invitations add column if not exists accepted_at timestamptz;
alter table public.parent_invitations add column if not exists recipient_id uuid references auth.users(id) on delete set null;
create table if not exists public.parent_invitation_students (
  invitation_id uuid not null references public.parent_invitations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  primary key(invitation_id,student_id)
);
create table if not exists public.student_guardians (
  student_id uuid not null references public.students(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  granted_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(student_id,parent_id)
);
create index if not exists student_guardians_parent_idx on public.student_guardians(parent_id,student_id);
alter table public.parent_invitation_students enable row level security;
alter table public.student_guardians enable row level security;
revoke all on public.parent_invitation_students,public.student_guardians from anon,authenticated;

-- The explicit-user helpers are server-only. Public policies use the wrappers
-- bound to auth.uid(), so callers cannot inspect another account's permissions.
create or replace function public.student_access_for(p_student uuid,p_parent uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select p_parent is not null and exists(select 1 from public.students s where s.id=p_student and
    (s.parent_id=p_parent or exists(select 1 from public.student_guardians g
      where g.student_id=s.id and g.parent_id=p_parent and g.granted_by=s.parent_id)))
$$;
revoke all on function public.student_access_for(uuid,uuid) from public,anon,authenticated;
grant execute on function public.student_access_for(uuid,uuid) to service_role;
create or replace function public.can_manage_student(p_student uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select public.student_access_for(p_student,auth.uid())
$$;
revoke all on function public.can_manage_student(uuid) from public,anon;
grant execute on function public.can_manage_student(uuid) to authenticated;
create or replace function public.my_accessible_student_ids()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(s.id),'[]'::jsonb) from public.students s where public.student_access_for(s.id,auth.uid())
$$;
revoke all on function public.my_accessible_student_ids() from public,anon;
grant execute on function public.my_accessible_student_ids() to authenticated;

create or replace function public.invoice_access_for(p_invoice uuid,p_parent uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.invoices i where i.id=p_invoice
    and public.student_access_for(i.student_id,p_parent)
    and (i.application_id is null or exists(select 1 from public.applications a where a.id=i.application_id
      and a.student_id=i.student_id and a.status in ('payment_open','invoiced','paid','enrolled')))
    and (i.enrollment_id is null or exists(select 1 from public.enrollments e where e.id=i.enrollment_id and e.student_id=i.student_id)))
$$;
revoke all on function public.invoice_access_for(uuid,uuid) from public,anon,authenticated;
grant execute on function public.invoice_access_for(uuid,uuid) to service_role;
create or replace function public.can_manage_invoice(p_invoice uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select public.invoice_access_for(p_invoice,auth.uid())
$$;
revoke all on function public.can_manage_invoice(uuid) from public,anon;
grant execute on function public.can_manage_invoice(uuid) to authenticated;

-- Keep old clients from creating an invitation without a deliberate selection.
create or replace function public.reserve_parent_invitation(p_email text)
returns jsonb language plpgsql security definer set search_path=public as $$
begin raise exception '请刷新页面，并选择要共享的孩子'; end $$;
create or replace function public.reserve_parent_invitation(p_email text,p_student_ids uuid[])
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_email text; v_target text:=lower(trim(p_email)); v_record public.parent_invitations;
begin
  if auth.uid() is null then raise exception '请先登录家长账号'; end if;
  select lower(trim(email)) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null for update;
  if v_email is null then raise exception '请先完成邮箱验证'; end if;
  if not exists(select 1 from public.profiles where id=auth.uid() and nullif(trim(full_name),'') is not null
    and nullif(trim(phone),'') is not null and parent_profile_completed_at is not null) then raise exception '请先保存完整的本人资料'; end if;
  if v_target is null or length(v_target)>254 or v_target !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception '请填写有效的家长邮箱'; end if;
  if v_target=v_email then raise exception '不能邀请自己的登录邮箱'; end if;
  if coalesce(cardinality(p_student_ids),0)=0 then raise exception '请至少选择一个要共享的孩子'; end if;
  if exists(select 1 from unnest(p_student_ids) x where x is null or not exists(
    select 1 from public.students s where s.id=x and s.parent_id=auth.uid())) then raise exception '只能邀请家长共同管理自己建立的孩子档案'; end if;
  if exists(select 1 from public.parent_invitations where sender_id=auth.uid() and requested_at>now()-interval '60 seconds') then raise exception '请等待一分钟后再发送邀请'; end if;
  if (select count(*) from public.parent_invitations where sender_id=auth.uid() and requested_at>now()-interval '24 hours')>=5 then raise exception '今天发送的邀请已达上限，请明天再试'; end if;
  insert into public.parent_invitations(sender_id,sender_email,recipient_email) values(auth.uid(),v_email,v_target) returning * into v_record;
  insert into public.parent_invitation_students select v_record.id,x from unnest(p_student_ids) x on conflict do nothing;
  return jsonb_build_object('id',v_record.id,'email',v_target);
end $$;

create or replace function public.accept_parent_invitation(p_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_email text; v_inv public.parent_invitations;
begin
  select lower(trim(email)) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception '请先验证收件邮箱并登录'; end if;
  if not exists(select 1 from public.profiles where id=auth.uid() and nullif(trim(full_name),'') is not null
    and nullif(trim(phone),'') is not null and parent_profile_completed_at is not null) then raise exception '请先保存完整的本人资料'; end if;
  select * into v_inv from public.parent_invitations where id=p_id for update;
  if not found or v_inv.sent_at is null or v_inv.recipient_email<>v_email or v_inv.sender_id=auth.uid()
    or (v_inv.recipient_id is not null and v_inv.recipient_id<>auth.uid()) then raise exception '邀请无效或与当前登录邮箱不符'; end if;
  -- Reopening an accepted invitation must not restore subsequently removed access.
  if v_inv.accepted_at is not null then return; end if;
  if not exists(select 1 from public.parent_invitation_students where invitation_id=p_id) then raise exception '此邀请未选择孩子，请对方重新发送'; end if;
  insert into public.student_guardians(student_id,parent_id,granted_by)
    select s.id,auth.uid(),s.parent_id from public.parent_invitation_students x join public.students s on s.id=x.student_id
    where x.invitation_id=p_id and s.parent_id=v_inv.sender_id on conflict(student_id,parent_id) do nothing;
  update public.parent_invitations set accepted_at=now(),recipient_id=auth.uid() where id=p_id;
end $$;

create or replace function public.my_parent_invitation_records()
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_email text;
begin
  select lower(trim(email)) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception '请先登录并验证邮箱'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',i.id,
    'direction',case when i.sender_id=auth.uid() then 'sent' else 'received' end,
    'email',case when i.sender_id=auth.uid() then i.recipient_email else i.sender_email end,
    'sent_at',i.sent_at,'accepted_at',i.accepted_at,
    'students',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.full_name) order by s.full_name)
      from public.parent_invitation_students x join public.students s on s.id=x.student_id where x.invitation_id=i.id
      and (i.accepted_at is null or exists(select 1 from public.student_guardians g
        where g.student_id=s.id and g.parent_id=i.recipient_id and g.granted_by=i.sender_id))),'[]'::jsonb))
    order by i.sent_at desc) from public.parent_invitations i where i.sent_at is not null
    and (i.sender_id=auth.uid() or (i.recipient_email=v_email and (i.recipient_id is null or i.recipient_id=auth.uid())))),'[]'::jsonb);
end $$;

create or replace function public.my_parent_sharing_accounts()
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_email text;
begin
  select lower(trim(email)) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception '请先登录并验证邮箱'; end if;
  return coalesce((with contacts as (
    select recipient_email as email,recipient_id as other_id from public.parent_invitations
      where sender_id=auth.uid() and sent_at is not null
    union select sender_email,sender_id from public.parent_invitations
      where recipient_id=auth.uid() and accepted_at is not null
  ), grouped as (select email,(array_agg(other_id) filter(where other_id is not null))[1] as other_id from contacts group by email)
  select jsonb_agg(jsonb_build_object('email',c.email,'accepted',c.other_id is not null,
    'received_student_ids',coalesce((select jsonb_agg(g.student_id) from public.student_guardians g
      where g.parent_id=auth.uid() and g.granted_by=c.other_id),'[]'::jsonb),
    'student_ids',coalesce((select jsonb_agg(s.id) from public.students s where s.parent_id=auth.uid() and (
      exists(select 1 from public.student_guardians g where g.student_id=s.id and g.parent_id=c.other_id and g.granted_by=auth.uid())
      or exists(select 1 from public.parent_invitation_students x join public.parent_invitations i on i.id=x.invitation_id
        where x.student_id=s.id and i.sender_id=auth.uid() and i.recipient_email=c.email and i.sent_at is not null and i.accepted_at is null))),'[]'::jsonb)) order by c.email) from grouped c),'[]'::jsonb);
end $$;

-- Atomic profile + sharing saves: a failed email/permission check rolls back the
-- child edit as well. A shared guardian can edit the child but cannot re-share it.
create or replace function public.save_my_student(p_student jsonb,p_shared_emails text[] default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_id uuid:=nullif(p_student->>'id','')::uuid; v_student public.students; v_owner uuid;
  v_email text; v_other uuid; v_inv uuid;
begin
  if auth.uid() is null then raise exception '请先登录家长账号'; end if;
  if nullif(trim(p_student->>'full_name'),'') is null or nullif(trim(p_student->>'grade'),'') is null then raise exception '请填写孩子姓名和年级'; end if;
  if v_id is null then
    insert into public.students(parent_id,full_name,grade) values(auth.uid(),trim(p_student->>'full_name'),p_student->>'grade') returning id into v_id;
  else
    perform 1 from public.students where id=v_id for update;
    if not public.can_manage_student(v_id) then raise exception '无权修改此孩子资料'; end if;
  end if;
  select parent_id into v_owner from public.students where id=v_id;
  if p_shared_emails is not null and v_owner<>auth.uid() then raise exception '只有档案建立者可以调整共享家长'; end if;
  update public.students set full_name=trim(p_student->>'full_name'),grade=p_student->>'grade',
    birthdate=nullif(p_student->>'birthdate','')::date,elementary_school=coalesce(p_student->>'elementary_school',''),
    allergies=coalesce(p_student->>'allergies',''),emergency_contact_name=coalesce(p_student->>'emergency_contact_name',''),
    emergency_contact_relationship=coalesce(p_student->>'emergency_contact_relationship',''),emergency_contact_phone=coalesce(p_student->>'emergency_contact_phone',''),
    pediatrician_name=coalesce(p_student->>'pediatrician_name',''),pediatrician_phone=coalesce(p_student->>'pediatrician_phone',''),
    notes=coalesce(p_student->>'notes',''),updated_at=now() where id=v_id returning * into v_student;
  if p_shared_emails is not null then
    -- Selected contacts must be prior sent invitations or accepted connections.
    for v_email in select distinct lower(trim(x)) from unnest(p_shared_emails) x loop
      v_other:=null; v_inv:=null;
      select case when sender_id=auth.uid() then recipient_id else sender_id end into v_other
        from public.parent_invitations where accepted_at is not null and (
          (sender_id=auth.uid() and recipient_email=v_email) or (recipient_id=auth.uid() and sender_email=v_email)) limit 1;
      if v_other is not null then
        insert into public.student_guardians(student_id,parent_id,granted_by) values(v_id,v_other,auth.uid()) on conflict do nothing;
      else
        select id into v_inv from public.parent_invitations where sender_id=auth.uid() and recipient_email=v_email
          and sent_at is not null and accepted_at is null order by sent_at desc limit 1;
        if v_inv is null then raise exception '只能分享给已邀请的家长，请先发送邀请'; end if;
        insert into public.parent_invitation_students values(v_inv,v_id) on conflict do nothing;
      end if;
    end loop;
    delete from public.student_guardians g where g.student_id=v_id and g.granted_by=auth.uid()
      and not exists(select 1 from auth.users u where u.id=g.parent_id and lower(trim(u.email))=any(array(select lower(trim(x)) from unnest(p_shared_emails) x)));
    delete from public.parent_invitation_students x using public.parent_invitations i where x.invitation_id=i.id
      and x.student_id=v_id and i.sender_id=auth.uid() and i.accepted_at is null
      and not (i.recipient_email=any(array(select lower(trim(y)) from unnest(p_shared_emails) y)));
  end if;
  return to_jsonb(v_student);
end $$;

-- Do not allow direct REST updates to move an accessible child to a different
-- owner, or insert an application/transport record with an unrelated student.
create or replace function public.guard_student_ownership()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.parent_id is distinct from old.parent_id then raise exception '不能更改孩子档案所属账号'; end if;
  return new;
end $$;
drop trigger if exists guard_student_ownership on public.students;
create trigger guard_student_ownership before update of parent_id on public.students for each row execute function public.guard_student_ownership();
create or replace function public.guard_parent_student_record()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_admin() and auth.role() is distinct from 'service_role' then
    if not public.can_manage_student(new.student_id) then raise exception '无权管理此孩子'; end if;
    if tg_op='INSERT' and new.parent_id is distinct from (select parent_id from public.students where id=new.student_id) then raise exception '孩子所属账号不匹配'; end if;
    if tg_op='UPDATE' then
      if new.parent_id is distinct from old.parent_id or new.student_id is distinct from old.student_id then raise exception '不能更换报名关联的家长或孩子'; end if;
      if tg_table_name='applications' and (old.status not in ('submitted','withdrawn') or new.status<>'submitted'
        or (to_jsonb(new)-array['status','parent_notes','requested_bus_service','updated_at']) is distinct from
           (to_jsonb(old)-array['status','parent_notes','requested_bus_service','updated_at'])) then raise exception '申请已进入审核流程，请联系学校调整'; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_parent_student_record on public.applications;
create trigger guard_parent_student_record before insert or update on public.applications for each row execute function public.guard_parent_student_record();
drop trigger if exists guard_parent_student_record on public.transport_requests;
create trigger guard_parent_student_record before insert on public.transport_requests for each row execute function public.guard_parent_student_record();

drop policy if exists "students shared read" on public.students;
create policy "students shared read" on public.students for select to authenticated using(public.can_manage_student(id));
drop policy if exists "students shared edit" on public.students;
create policy "students shared edit" on public.students for update to authenticated using(public.can_manage_student(id)) with check(public.can_manage_student(id));
drop policy if exists "applications shared read" on public.applications;
create policy "applications shared read" on public.applications for select to authenticated using(public.can_manage_student(student_id));
drop policy if exists "applications shared submit" on public.applications;
create policy "applications shared submit" on public.applications for insert to authenticated with check(public.can_manage_student(student_id) and status='submitted');
drop policy if exists "applications shared edit submitted" on public.applications;
create policy "applications shared edit submitted" on public.applications for update to authenticated using(public.can_manage_student(student_id) and status in ('submitted','withdrawn')) with check(public.can_manage_student(student_id) and status='submitted');
drop policy if exists "choices shared read" on public.application_course_choices;
create policy "choices shared read" on public.application_course_choices for select to authenticated using(exists(select 1 from public.applications a where a.id=application_id and public.can_manage_student(a.student_id)));
drop policy if exists "choices shared submit" on public.application_course_choices;
create policy "choices shared submit" on public.application_course_choices for insert to authenticated with check(exists(select 1 from public.applications a where a.id=application_id and public.can_manage_student(a.student_id) and a.status='submitted'));
drop policy if exists "transport shared read" on public.transport_requests;
create policy "transport shared read" on public.transport_requests for select to authenticated using(public.can_manage_student(student_id));
drop policy if exists "transport shared submit" on public.transport_requests;
create policy "transport shared submit" on public.transport_requests for insert to authenticated with check(public.can_manage_student(student_id));
drop policy if exists "enrollments shared read" on public.enrollments;
create policy "enrollments shared read" on public.enrollments for select to authenticated using(public.can_manage_student(student_id));

-- Every invoice in this schema belongs to one student. Mismatched application
-- or enrollment references are denied instead of exposing another child's data.
drop policy if exists "invoices shared read" on public.invoices;
create policy "invoices shared read" on public.invoices for select to authenticated using(public.can_manage_invoice(id));
drop policy if exists "invoice child boundary" on public.invoices;
create policy "invoice child boundary" on public.invoices as restrictive for select to authenticated using(public.is_admin() or public.can_manage_invoice(id));
drop policy if exists "invoice items shared read" on public.invoice_items;
create policy "invoice items shared read" on public.invoice_items for select to authenticated using(public.can_manage_invoice(invoice_id));
drop policy if exists "payments shared read" on public.payments;
create policy "payments shared read" on public.payments for select to authenticated using(public.can_manage_invoice(invoice_id));

create or replace function public.can_create_checkout(invoice_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.invoices i where i.id=invoice_id and public.can_manage_invoice(i.id)
    and i.status in ('unpaid','partial') and i.total_cents>i.paid_cents)
$$;

create or replace function public.apply_family_credit(p_invoice_id uuid,p_request_id uuid)
returns integer language plpgsql security definer set search_path=public as $$
declare v_invoice public.invoices; v_balance bigint; v_amount integer; v_wallet uuid;
begin
  if auth.uid() is null or p_request_id is null then raise exception 'Sign in required'; end if;
  select * into v_invoice from public.invoices where id=p_invoice_id for update;
  if not found or (not public.can_manage_invoice(p_invoice_id) and not public.is_admin()) then raise exception 'Invoice unavailable'; end if;
  -- Sharing a child's invoice never grants access to the other parent's wallet.
  v_wallet:=case when public.is_admin() then v_invoice.parent_id else auth.uid() end;
  perform pg_advisory_xact_lock(hashtextextended(v_wallet::text,0));
  if exists(select 1 from public.family_credit_ledger where request_id=p_request_id) then return 0; end if;
  if v_invoice.status not in ('unpaid','partial') or v_invoice.stripe_checkout_session_id is not null then raise exception 'Invoice is paid, void or has an active card checkout'; end if;
  if v_invoice.application_id is not null and not exists(select 1 from public.applications where id=v_invoice.application_id and status in ('payment_open','invoiced','paid','enrolled')) then raise exception 'Payment is not open'; end if;
  select coalesce(sum(amount_cents),0) into v_balance from public.family_credit_ledger where parent_id=v_wallet;
  v_amount:=least(v_balance,v_invoice.total_cents-v_invoice.paid_cents);
  if v_amount<=0 then raise exception 'No credit or balance available'; end if;
  insert into public.family_credit_ledger(parent_id,invoice_id,amount_cents,reason,created_by,request_id)
    values(v_wallet,p_invoice_id,-v_amount,'Invoice credit',auth.uid(),p_request_id);
  update public.invoices set credit_cents=credit_cents+v_amount,total_cents=total_cents-v_amount,
    status=case when total_cents-v_amount<=paid_cents then 'paid'::public.invoice_status else status end,updated_at=now() where id=p_invoice_id;
  return v_amount;
end $$;

create or replace function public.parent_course_access(p_course uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.application_course_choices c join public.applications a on a.id=c.application_id
    where c.course_id=p_course and public.can_manage_student(a.student_id) and a.status in ('accepted','payment_open','invoiced','paid','enrolled'))
  or exists(select 1 from public.enrollments e where e.course_id=p_course and e.status='active' and public.can_manage_student(e.student_id))
$$;
revoke all on function public.parent_course_access(uuid) from public,anon;
grant execute on function public.parent_course_access(uuid) to authenticated;
drop policy if exists "shared families read course messages" on public.course_messages;
create policy "shared families read course messages" on public.course_messages for select to authenticated using(public.parent_course_access(course_id));
drop policy if exists "shared families send course messages" on public.course_messages;
create policy "shared families send course messages" on public.course_messages for insert to authenticated with check(sender_id=auth.uid() and sender_role='parent' and public.parent_course_access(course_id));

revoke all on function public.reserve_parent_invitation(text,uuid[]),public.accept_parent_invitation(uuid),public.my_parent_sharing_accounts(),public.save_my_student(jsonb,text[]) from public,anon;
grant execute on function public.reserve_parent_invitation(text,uuid[]),public.accept_parent_invitation(uuid),public.my_parent_sharing_accounts(),public.save_my_student(jsonb,text[]) to authenticated;
commit;

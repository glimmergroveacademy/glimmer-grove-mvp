begin;
-- Parent connections do not require a child. Empty selections grant no child
-- access; later child saves still require an explicit sharing checkbox.
create or replace function public.reserve_parent_invitation_base(p_email text,p_student_ids uuid[])
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_email text; v_target text:=lower(trim(p_email)); v_record public.parent_invitations;
begin
  if auth.uid() is null then raise exception '请先登录家长账号'; end if;
  select lower(trim(email)) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null for update;
  if v_email is null then raise exception '请先完成邮箱验证'; end if;
  if not exists(select 1 from public.profiles where id=auth.uid() and nullif(trim(full_name),'') is not null
    and nullif(trim(phone),'') is not null) then raise exception '请先保存完整的本人资料'; end if;
  if v_target is null or length(v_target)>254 or v_target !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception '请填写有效的家长邮箱'; end if;
  if v_target=v_email then raise exception '不能邀请自己的登录邮箱'; end if;
  if coalesce(cardinality(p_student_ids),0)>100 then raise exception '选择的孩子过多'; end if;
  if exists(select 1 from unnest(p_student_ids) x where x is null or not exists(
    select 1 from public.students s where s.id=x and s.parent_id=auth.uid())) then raise exception '只能分享自己建立的孩子档案'; end if;
  if exists(select 1 from public.parent_invitations where sender_id=auth.uid() and requested_at>now()-interval '60 seconds') then raise exception '请等待一分钟后再发送邀请'; end if;
  if (select count(*) from public.parent_invitations where sender_id=auth.uid() and requested_at>now()-interval '24 hours')>=5 then raise exception '今天发送的邀请已达上限，请明天再试'; end if;
  insert into public.parent_invitations(sender_id,sender_email,recipient_email) values(auth.uid(),v_email,v_target) returning * into v_record;
  insert into public.parent_invitation_students select v_record.id,x from unnest(p_student_ids) x on conflict do nothing;
  return jsonb_build_object('id',v_record.id,'email',v_target);
end $$;
create or replace function public.reserve_parent_invitation(p_email text)
returns jsonb language plpgsql security definer set search_path=public as $$
begin return public.reserve_parent_invitation(p_email,'{}'::uuid[]); end $$;

create or replace function public.accept_parent_invitation_base(p_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_email text; v_inv public.parent_invitations;
begin
  select lower(trim(email)) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception '请先验证收件邮箱并登录'; end if;
  if not exists(select 1 from public.profiles where id=auth.uid() and nullif(trim(full_name),'') is not null
    and nullif(trim(phone),'') is not null) then raise exception '请先保存完整的本人资料'; end if;
  select * into v_inv from public.parent_invitations where id=p_id for update;
  if not found or v_inv.revoked_at is not null or v_inv.sent_at is null or v_inv.recipient_email<>v_email or v_inv.sender_id=auth.uid()
    or (v_inv.recipient_id is not null and v_inv.recipient_id<>auth.uid()) then raise exception '邀请无效、已移除或与当前登录邮箱不符'; end if;
  if v_inv.accepted_at is not null then return; end if;
  insert into public.student_guardians(student_id,parent_id,granted_by)
    select s.id,auth.uid(),s.parent_id from public.parent_invitation_students x join public.students s on s.id=x.student_id
    where x.invitation_id=p_id and s.parent_id=v_inv.sender_id on conflict(student_id,parent_id) do nothing;
  update public.parent_invitations set accepted_at=now(),recipient_id=auth.uid() where id=p_id;
end $$;
revoke all on function public.reserve_parent_invitation_base(text,uuid[]),public.accept_parent_invitation_base(uuid) from public,anon,authenticated;
revoke all on function public.reserve_parent_invitation(text) from public,anon;
grant execute on function public.reserve_parent_invitation(text) to authenticated;
commit;

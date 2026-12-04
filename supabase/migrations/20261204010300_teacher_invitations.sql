begin;
alter table public.teachers add column if not exists invitation_id uuid;
alter table public.teachers add column if not exists invitation_requested_at timestamptz;
alter table public.teachers add column if not exists invitation_sent_at timestamptz;
alter table public.teachers add column if not exists invitation_accepted_at timestamptz;

create or replace function public.reserve_teacher_invitation(p_teacher_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_teacher public.teachers;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以发送老师邀请'; end if;
  select * into v_teacher from public.teachers where id=p_teacher_id for update;
  if not found or not v_teacher.active then raise exception '老师不存在或已停用'; end if;
  if trim(v_teacher.email)='' or nullif(trim(v_teacher.phone),'') is null then raise exception '请先补齐老师邮箱和电话'; end if;
  if v_teacher.invitation_requested_at > now()-interval '60 seconds' then raise exception '请等待一分钟后再发送邀请'; end if;
  update public.teachers set invitation_id=gen_random_uuid(),invitation_requested_at=now(),invitation_sent_at=null
    where id=p_teacher_id returning * into v_teacher;
  return jsonb_build_object('id',v_teacher.id,'email',v_teacher.email,'invitationId',v_teacher.invitation_id);
end $$;

create or replace function public.finish_teacher_invitation(p_teacher_id uuid,p_invitation_id uuid,p_sent boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以发送老师邀请'; end if;
  update public.teachers set invitation_sent_at=case when p_sent then now() else null end
    where id=p_teacher_id and invitation_id=p_invitation_id;
  if not found then raise exception '老师资料已变化，请刷新后重新发送'; end if;
end $$;

create or replace function public.accept_teacher_invitation(p_teacher_id uuid,p_invitation_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_teacher public.teachers; v_email text; v_confirmed timestamptz; v_name text;
begin
  if auth.uid() is null then raise exception '请先通过邮箱中的邀请链接登录'; end if;
  select email,email_confirmed_at,raw_user_meta_data->>'full_name'
    into v_email,v_confirmed,v_name from auth.users where id=auth.uid();
  if v_confirmed is null then raise exception '请先确认登录邮箱'; end if;
  select * into v_teacher from public.teachers where id=p_teacher_id for update;
  if not found or not v_teacher.active or v_teacher.invitation_id is distinct from p_invitation_id
    or v_teacher.invitation_sent_at is null or lower(trim(v_teacher.email)) is distinct from lower(trim(v_email)) then
    raise exception '邀请无效、已更新或与当前登录邮箱不符，请联系管理员重新发送';
  end if;
  if exists(select 1 from public.teachers where id<>p_teacher_id and profile_id=auth.uid()) then
    raise exception '当前账号已绑定其他老师资料，请联系管理员';
  end if;
  -- Keep an existing parent's profile and every child, application and invoice.
  insert into public.profiles(id,role,full_name,email,phone) values(auth.uid(),'parent',coalesce(nullif(v_name,''),v_teacher.full_name),v_email,v_teacher.phone)
    on conflict(id) do nothing;
  update public.teachers set profile_id=auth.uid(),invitation_accepted_at=now() where id=p_teacher_id;
end $$;

create or replace function public.teacher_invitation_context(p_teacher_id uuid,p_invitation_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_email text; v_confirmed timestamptz;
begin
  select email,email_confirmed_at into v_email,v_confirmed from auth.users where id=auth.uid();
  if auth.uid() is null or v_confirmed is null then raise exception '请先通过邮箱中的邀请链接登录'; end if;
  if not exists(select 1 from public.teachers where id=p_teacher_id and invitation_id=p_invitation_id
    and active and invitation_sent_at is not null and lower(trim(email))=lower(trim(v_email))) then
    raise exception '邀请无效、已更新或与当前登录邮箱不符，请联系管理员重新发送';
  end if;
  return jsonb_build_object('email',v_email,'canKeepLogin',exists(select 1 from public.profiles where id=auth.uid()));
end $$;

create or replace function public.is_teacher_or_admin()
returns boolean language sql security definer set search_path=public as $$
  select public.is_admin() or exists(
    select 1 from public.teachers where profile_id=auth.uid() and active
  )
$$;

create or replace function public.portal_access()
returns jsonb language sql security definer set search_path=public as $$
  select case when auth.uid() is null then jsonb_build_object('roles','[]'::jsonb,'defaultRole',null)
    when public.is_admin() then jsonb_build_object('roles',jsonb_build_array('admin'),'defaultRole','admin')
    when public.is_teacher_or_admin() then jsonb_build_object('roles',jsonb_build_array('teacher','parent'),'defaultRole','teacher')
    else jsonb_build_object('roles',jsonb_build_array('parent'),'defaultRole','parent') end
$$;

-- A verified account can claim only the current invitation, not any matching
-- email typed into a public profile. Changing an email revokes the old binding.
create or replace function public.reset_teacher_invitation_on_email_change()
returns trigger language plpgsql set search_path=public as $$
begin
  if lower(trim(new.email)) is distinct from lower(trim(old.email)) then
    new.profile_id:=null; new.invitation_id:=null; new.invitation_requested_at:=null;
    new.invitation_sent_at:=null; new.invitation_accepted_at:=null;
  elsif not new.active then
    new.profile_id:=null; new.invitation_id:=null; new.invitation_requested_at:=null;
    new.invitation_sent_at:=null; new.invitation_accepted_at:=null;
  end if;
  return new;
end $$;
drop trigger if exists reset_teacher_invitation_on_email_change on public.teachers;
create trigger reset_teacher_invitation_on_email_change before update of email,active on public.teachers
  for each row execute function public.reset_teacher_invitation_on_email_change();

-- A client may update their own contact details, but cannot grant themselves an
-- admin role (the old profiles policy alone did not restrict individual columns).
create or replace function public.protect_profile_role()
returns trigger language plpgsql set search_path=public as $$
begin
  if auth.uid() is not null and auth.role() is distinct from 'service_role' then
    if (tg_op='INSERT' and new.role<>'parent') or (tg_op='UPDATE' and new.role is distinct from old.role) then
      raise exception '账号身份只能由管理员后台授权';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role before insert or update of role on public.profiles
  for each row execute function public.protect_profile_role();

revoke all on function public.reserve_teacher_invitation(uuid) from public,anon;
revoke all on function public.finish_teacher_invitation(uuid,uuid,boolean) from public,anon;
revoke all on function public.accept_teacher_invitation(uuid,uuid) from public,anon;
revoke all on function public.portal_access() from public,anon;
revoke all on function public.teacher_invitation_context(uuid,uuid) from public,anon;
grant execute on function public.reserve_teacher_invitation(uuid),public.finish_teacher_invitation(uuid,uuid,boolean),
  public.accept_teacher_invitation(uuid,uuid),public.portal_access() to authenticated;
grant execute on function public.teacher_invitation_context(uuid,uuid) to authenticated;
commit;

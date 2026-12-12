begin;
-- School registration invitations never grant guardian/student sharing rights.
create table public.school_parent_registration_invitations (
 id uuid primary key default gen_random_uuid(),
 email text not null unique check(email=lower(btrim(email)) and length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 full_name text not null default '',phone text not null default '',source text not null default 'manual',
 created_by uuid references public.profiles(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 reservation_id uuid,requested_at timestamptz,pending_token uuid,
 delivery_token uuid,sent_at timestamptz,expires_at timestamptz,send_count integer not null default 0,
 last_error text not null default '',accepted_at timestamptz,accepted_user_id uuid references auth.users(id)
);
alter table public.school_parent_registration_invitations enable row level security;
revoke all on public.school_parent_registration_invitations from public,anon,authenticated;
grant usage on schema public to supabase_auth_admin;
grant select on public.school_parent_registration_invitations to supabase_auth_admin;
create policy "auth hook reads school invitations" on public.school_parent_registration_invitations for select to supabase_auth_admin using(true);

create or replace function public.admin_school_parent_invitations()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以查看注册邀请';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'full_name',coalesce(nullif(i.full_name,''),p.full_name,''),'phone',coalesce(nullif(i.phone,''),p.phone,''),'source',i.source,'created_at',i.created_at,'sent_at',i.sent_at,'expires_at',i.expires_at,'accepted_at',i.accepted_at,'send_count',i.send_count,'last_error',i.last_error,
  'state',case when i.accepted_at is not null then 'activated' when i.sent_at is not null and i.expires_at<=now() then 'expired' when i.sent_at is not null then 'sent' when i.last_error<>'' then 'failed' else 'pending' end) order by i.created_at desc,i.email),'[]'::jsonb)
 from public.school_parent_registration_invitations i left join public.profiles p on lower(btrim(p.email))=i.email);
end $$;
create or replace function public.admin_add_school_parent_invitation(p_email text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_email text:=lower(btrim(p_email));v_id uuid;
begin
 if auth.uid() is null or not public.is_admin() or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception '只有已验证邮箱的管理员可以添加注册邀请';end if;
 if v_email is null or length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception '请填写有效的家长邮箱';end if;
 insert into public.school_parent_registration_invitations(email,created_by) values(v_email,auth.uid()) on conflict(email) do nothing returning id into v_id;
 if v_id is null then select id into v_id from public.school_parent_registration_invitations where email=v_email;end if;
 return v_id;
end $$;
create or replace function public.reserve_school_parent_registration_invitation(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.school_parent_registration_invitations;v_reservation uuid:=gen_random_uuid();v_token uuid:=gen_random_uuid();
begin
 if auth.uid() is null or not public.is_admin() or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception '只有已验证邮箱的管理员可以发送注册邀请';end if;
 select * into i from public.school_parent_registration_invitations where id=p_id for update;
 if not found then raise exception '注册邀请不存在，请刷新重试';end if;
 if i.accepted_at is not null then raise exception '此家长已完成激活，请使用原有登录方式';end if;
 if i.requested_at>now()-interval '1 minute' or i.sent_at>now()-interval '1 minute' then raise exception '操作过于频繁，请一分钟后重试';end if;
 update public.school_parent_registration_invitations set reservation_id=v_reservation,pending_token=v_token,requested_at=clock_timestamp(),last_error='',updated_at=clock_timestamp() where id=p_id;
 return jsonb_build_object('id',i.id,'email',i.email,'full_name',i.full_name,'phone',i.phone,'reservation_id',v_reservation,'token',v_token);
end $$;
create or replace function public.finish_school_parent_registration_invitation(p_id uuid,p_reservation_id uuid,p_sent boolean,p_error text default '')
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以更新注册邀请';end if;
 update public.school_parent_registration_invitations set
  delivery_token=case when p_sent then pending_token else delivery_token end,
  sent_at=case when p_sent then clock_timestamp() else sent_at end,
  expires_at=case when p_sent then clock_timestamp()+interval '7 days' else expires_at end,
  send_count=send_count+case when p_sent then 1 else 0 end,
  last_error=case when p_sent then '' else left(coalesce(nullif(p_error,''),'邀请邮件发送失败'),300) end,
  reservation_id=null,pending_token=null,requested_at=null,updated_at=clock_timestamp()
 where id=p_id and reservation_id=p_reservation_id and accepted_at is null;
 if not found then raise exception '邀请状态已变化，请刷新后检查';end if;
end $$;

create or replace function public.school_registration_invitation_valid(p_email text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.school_parent_registration_invitations i where i.email=lower(btrim(p_email)) and i.accepted_at is null
  and ((i.sent_at is not null and i.expires_at>now()) or (i.reservation_id is not null and i.requested_at>now()-interval '2 minutes')))
$$;
-- Preserve the existing registration policy and all its teacher/shared-parent
-- invitation exceptions. A draft/pending school entry alone is not an exception.
alter function public.hook_registration_policy(jsonb) rename to hook_registration_policy_before_school_invites;
create function public.hook_registration_policy(event jsonb)
returns jsonb language plpgsql set search_path='' as $$
begin
 if event->'user'->'app_metadata'->>'provider' in ('email','google') and public.school_registration_invitation_valid(event->'user'->>'email') then return '{}'::jsonb;end if;
 return public.hook_registration_policy_before_school_invites(event);
end $$;

create or replace function public.school_parent_invitation_context(p_id uuid,p_token uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare i public.school_parent_registration_invitations;v_email text;
begin
 select lower(btrim(email)) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if v_email is null then raise exception '请从邀请邮件验证邮箱后进入';end if;
 select * into i from public.school_parent_registration_invitations where id=p_id and email=v_email and delivery_token=p_token and sent_at is not null and expires_at>now();
 if not found then raise exception '邀请链接无效或已过期，请联系学校重新发送';end if;
 return jsonb_build_object('email',i.email,'accepted',i.accepted_at is not null,'password_required',public.registration_password_required());
end $$;
create or replace function public.accept_school_parent_registration_invitation(p_id uuid,p_token uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_context jsonb;i public.school_parent_registration_invitations;
begin
 select * into i from public.school_parent_registration_invitations where id=p_id for update;
 v_context:=public.school_parent_invitation_context(p_id,p_token);
 if (v_context->>'password_required')::boolean then raise exception '请先设置并确认登录密码';end if;
 -- Reuse the verified identity and preserve existing parent/teacher/admin roles,
 -- student links, application records and passwords. Profile completion follows
 -- the normal mandatory profile screen on first login.
 insert into public.profiles(id,role,full_name,email,phone)
 select u.id,'parent',coalesce(nullif(i.full_name,''),nullif(u.raw_user_meta_data->>'full_name',''),''),u.email,coalesce(nullif(i.phone,''),u.raw_user_meta_data->>'phone','') from auth.users u where u.id=auth.uid()
 on conflict(id) do nothing;
 update public.school_parent_registration_invitations set accepted_at=coalesce(accepted_at,clock_timestamp()),accepted_user_id=auth.uid(),updated_at=clock_timestamp() where id=p_id;
end $$;

revoke all on function public.admin_school_parent_invitations(),public.admin_add_school_parent_invitation(text),public.reserve_school_parent_registration_invitation(uuid),public.finish_school_parent_registration_invitation(uuid,uuid,boolean,text),public.school_parent_invitation_context(uuid,uuid),public.accept_school_parent_registration_invitation(uuid,uuid) from public,anon;
grant execute on function public.admin_school_parent_invitations(),public.admin_add_school_parent_invitation(text),public.reserve_school_parent_registration_invitation(uuid),public.finish_school_parent_registration_invitation(uuid,uuid,boolean,text),public.school_parent_invitation_context(uuid,uuid),public.accept_school_parent_registration_invitation(uuid,uuid) to authenticated;
revoke all on function public.school_registration_invitation_valid(text),public.hook_registration_policy(jsonb) from public,anon,authenticated;
grant execute on function public.school_registration_invitation_valid(text),public.hook_registration_policy(jsonb) to supabase_auth_admin;
-- On the later approved production rollout, queue the 24 parents from that
-- database's own completed import. QA has no production import batch: no real
-- parent details are copied between environments and no email is sent here.
do $$begin
 if to_regclass('school_deployments.data_imports') is not null then
  execute $seed$insert into public.school_parent_registration_invitations(email,full_name,phone,source,created_by)
   select lower(btrim(p->>'email')),coalesce(p->>'name',''),coalesce(p->>'phone',''),'报名表导入',i.imported_by
   from school_deployments.data_imports i cross join lateral jsonb_array_elements(i.source_data->'parents') p
   where i.batch='spring-2027-responses-20261211' on conflict(email) do nothing$seed$;
 end if;
end $$;
notify pgrst,'reload schema';
commit;

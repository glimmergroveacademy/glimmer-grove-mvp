begin;
alter table public.parent_invitations add column if not exists revoked_at timestamptz;
create table if not exists public.removed_parent_shares (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  recipient_email text not null,
  removed_at timestamptz not null default now(),
  primary key(owner_id,recipient_email)
);
alter table public.removed_parent_shares enable row level security;
revoke all on public.removed_parent_shares from anon,authenticated;

create or replace function public.student_access_for(p_student uuid,p_parent uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select p_parent is not null and exists(select 1 from public.students s where s.id=p_student and
    (s.parent_id=p_parent or exists(select 1 from public.student_guardians g join auth.users u on u.id=g.parent_id
      where g.student_id=s.id and g.parent_id=p_parent and g.granted_by=s.parent_id
      and not exists(select 1 from public.removed_parent_shares r where r.owner_id=s.parent_id and r.recipient_email=lower(trim(u.email))))))
$$;

create or replace function public.remove_shared_parent(p_email text)
returns void language plpgsql security definer set search_path=public as $$
declare v_email text:=lower(trim(p_email));
begin
  if auth.uid() is null then raise exception '请先登录'; end if;
  if nullif(v_email,'') is null then raise exception '请提供要移除的家长邮箱'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||v_email,0));
  if not exists(select 1 from jsonb_array_elements(public.my_parent_sharing_accounts_base()) x where x->>'email'=v_email)
    and not exists(select 1 from public.removed_parent_shares where owner_id=auth.uid() and recipient_email=v_email) then
    raise exception '此家长不在您的共享家长列表中';
  end if;
  insert into public.removed_parent_shares(owner_id,recipient_email) values(auth.uid(),v_email)
    on conflict(owner_id,recipient_email) do update set removed_at=now();
  -- Revoke every outgoing invitation, including reservations whose mail send
  -- is still in flight. Neither old accepted nor pending links can restore access.
  update public.parent_invitations set revoked_at=coalesce(revoked_at,now())
    where sender_id=auth.uid() and recipient_email=v_email;
  delete from public.student_guardians g using auth.users u
    where g.granted_by=auth.uid() and g.parent_id=u.id and lower(trim(u.email))=v_email;
  delete from public.parent_sharing_permissions where owner_id=auth.uid() and recipient_email=v_email;
end $$;

create or replace function public.finish_parent_invitation(p_id uuid,p_sent boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.parent_invitations set sent_at=case when p_sent then now() else null end
    where id=p_id and sender_id=auth.uid() and sent_at is null and revoked_at is null;
  if not found then raise exception '邀请已失效或已移除，请刷新后检查'; end if;
end $$;

do $$begin
  if to_regprocedure('public.accept_parent_invitation_base(uuid)') is null then
    alter function public.accept_parent_invitation(uuid) rename to accept_parent_invitation_base;
  end if;
  if to_regprocedure('public.set_parent_sharing_permission_base(text,text)') is null then
    alter function public.set_parent_sharing_permission(text,text) rename to set_parent_sharing_permission_base;
  end if;
  if to_regprocedure('public.reserve_parent_invitation_tier_base(text,uuid[],text)') is null then
    alter function public.reserve_parent_invitation(text,uuid[],text) rename to reserve_parent_invitation_tier_base;
  end if;
end $$;
revoke all on function public.accept_parent_invitation_base(uuid),public.set_parent_sharing_permission_base(text,text),public.reserve_parent_invitation_tier_base(text,uuid[],text) from public,anon,authenticated;

create or replace function public.reserve_parent_invitation(p_email text,p_student_ids uuid[],p_permission text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_email text:=lower(trim(p_email));
begin
  if auth.uid() is null then raise exception '请先登录'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||v_email,0));
  if exists(select 1 from public.removed_parent_shares where owner_id=auth.uid() and recipient_email=v_email) then
    -- A fresh invitation can choose a new tier while access remains blocked.
    delete from public.parent_sharing_permissions where owner_id=auth.uid() and recipient_email=v_email;
  end if;
  return public.reserve_parent_invitation_tier_base(p_email,p_student_ids,p_permission);
end $$;

create or replace function public.accept_parent_invitation(p_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_inv public.parent_invitations;
begin
  select * into v_inv from public.parent_invitations where id=p_id;
  if not found then raise exception '邀请无效或已被移除'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_inv.sender_id::text||':'||v_inv.recipient_email,0));
  -- Re-read after the contact lock in case removal committed while waiting.
  select * into v_inv from public.parent_invitations where id=p_id for update;
  if v_inv.revoked_at is not null then raise exception '此邀请已被移除，请对方重新发送邀请'; end if;
  perform public.accept_parent_invitation_base(p_id);
  -- The base function verifies the recipient and complete profile first. Only
  -- explicit acceptance of a fresh invitation removes the outgoing block.
  delete from public.removed_parent_shares where owner_id=v_inv.sender_id and recipient_email=v_inv.recipient_email;
end $$;

create or replace function public.set_parent_sharing_permission(p_email text,p_permission text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception '请先登录'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||lower(trim(p_email)),0));
  if exists(select 1 from public.removed_parent_shares where owner_id=auth.uid() and recipient_email=lower(trim(p_email))) then
    raise exception '该家长已移除，请重新邀请并等待对方接受';
  end if;
  perform public.set_parent_sharing_permission_base(p_email,p_permission);
end $$;

create or replace function public.save_my_student(p_student jsonb,p_shared_emails text[] default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_email text;
begin
  if auth.uid() is null then raise exception '请先登录'; end if;
  if p_shared_emails is not null then
    for v_email in select distinct lower(trim(x)) from unnest(p_shared_emails) x order by 1 loop
      perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||v_email,0));
      if exists(select 1 from public.removed_parent_shares where owner_id=auth.uid() and recipient_email=v_email) then
        raise exception '该家长已移除，请重新邀请并等待对方接受';
      end if;
      insert into public.parent_sharing_permissions(owner_id,recipient_email,permission)
        values(auth.uid(),v_email,'view') on conflict do nothing;
    end loop;
  end if;
  return public.save_my_student_base(p_student,p_shared_emails);
end $$;

create or replace function public.my_parent_sharing_accounts()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(x||jsonb_build_object('permission',coalesce((select permission from public.parent_sharing_permissions
    where owner_id=auth.uid() and recipient_email=x->>'email'),'view'),
    'received_permission',coalesce((select p.permission from public.parent_sharing_permissions p join auth.users u on u.id=p.owner_id
      where lower(trim(u.email))=x->>'email' and p.recipient_email=(select lower(trim(email)) from auth.users where id=auth.uid())),'view'))),'[]'::jsonb)
    from jsonb_array_elements(public.my_parent_sharing_accounts_base()) x
    where not exists(select 1 from public.removed_parent_shares r where r.owner_id=auth.uid() and r.recipient_email=x->>'email')
$$;
create or replace function public.my_parent_invitation_records()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(x||jsonb_build_object('permission',coalesce(p.permission,i.permission)) order by i.sent_at desc),'[]'::jsonb)
    from jsonb_array_elements(public.my_parent_invitation_records_base()) x
    join public.parent_invitations i on i.id=(x->>'id')::uuid
    left join public.parent_sharing_permissions p on p.owner_id=i.sender_id and p.recipient_email=i.recipient_email
    where i.revoked_at is null
$$;

revoke all on function public.remove_shared_parent(text),public.accept_parent_invitation(uuid),public.set_parent_sharing_permission(text,text),public.reserve_parent_invitation(text,uuid[],text) from public,anon;
grant execute on function public.remove_shared_parent(text),public.accept_parent_invitation(uuid),public.set_parent_sharing_permission(text,text),public.reserve_parent_invitation(text,uuid[],text) to authenticated;
commit;

begin;
-- Email history only: invitations grant no access to another parent's records.
create table if not exists public.parent_invitations (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_email text not null,
  recipient_email text not null,
  requested_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists parent_invitations_sender_idx on public.parent_invitations(sender_id,requested_at);
create index if not exists parent_invitations_recipient_idx on public.parent_invitations(recipient_email);
alter table public.parent_invitations enable row level security;
revoke all on public.parent_invitations from anon,authenticated;

create or replace function public.reserve_parent_invitation(p_email text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_email text; v_target text:=lower(trim(p_email)); v_record public.parent_invitations;
begin
  if auth.uid() is null then raise exception '请先登录家长账号'; end if;
  -- Serialize per sender so concurrent requests cannot bypass the mail limits.
  select lower(trim(email)) into v_email from auth.users
    where id=auth.uid() and email_confirmed_at is not null for update;
  if v_email is null then raise exception '请先完成邮箱验证'; end if;
  if not exists(select 1 from public.profiles where id=auth.uid()
    and nullif(trim(full_name),'') is not null and nullif(trim(phone),'') is not null
    and parent_profile_completed_at is not null) then raise exception '请先保存完整的本人资料'; end if;
  if v_target is null or length(v_target)>254 or v_target !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception '请填写有效的家长邮箱'; end if;
  if v_target=v_email then raise exception '不能邀请自己的登录邮箱'; end if;
  if exists(select 1 from public.parent_invitations where sender_id=auth.uid() and requested_at>now()-interval '60 seconds') then raise exception '请等待一分钟后再发送邀请'; end if;
  if (select count(*) from public.parent_invitations where sender_id=auth.uid() and requested_at>now()-interval '24 hours')>=5 then raise exception '今天发送的邀请已达上限，请明天再试'; end if;
  insert into public.parent_invitations(sender_id,sender_email,recipient_email)
    values(auth.uid(),v_email,v_target) returning * into v_record;
  return jsonb_build_object('id',v_record.id,'email',v_target);
end $$;

create or replace function public.finish_parent_invitation(p_id uuid,p_sent boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.parent_invitations set sent_at=case when p_sent then now() else null end
    where id=p_id and sender_id=auth.uid() and sent_at is null;
  if not found then raise exception '邀请记录无效，请刷新后检查'; end if;
end $$;

create or replace function public.my_parent_invitation_records()
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_email text;
begin
  select lower(trim(email)) into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception '请先登录并验证邮箱'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,
    'direction',case when sender_id=auth.uid() then 'sent' else 'received' end,
    'email',case when sender_id=auth.uid() then recipient_email else sender_email end,
    'sent_at',sent_at) order by sent_at desc)
    from public.parent_invitations where sent_at is not null and (sender_id=auth.uid() or recipient_email=v_email)),'[]'::jsonb);
end $$;
revoke all on function public.reserve_parent_invitation(text),public.finish_parent_invitation(uuid,boolean),public.my_parent_invitation_records() from public,anon;
grant execute on function public.reserve_parent_invitation(text),public.finish_parent_invitation(uuid,boolean),public.my_parent_invitation_records() to authenticated;
commit;

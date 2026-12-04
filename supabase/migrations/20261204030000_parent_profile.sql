begin;
alter table public.profiles add column if not exists avatar_path text not null default '';
alter table public.profiles add column if not exists parent_profile_completed_at timestamptz;

create or replace function public.update_my_parent_profile(p_full_name text,p_phone text,p_avatar_path text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_profile public.profiles; v_email text;
begin
  if auth.uid() is null then raise exception '请先登录家长账号'; end if;
  if nullif(trim(p_full_name),'') is null then raise exception '请填写家长姓名'; end if;
  if nullif(trim(p_phone),'') is null then raise exception '请填写家长电话'; end if;
  if length(trim(p_full_name))>200 or length(trim(p_phone))>60 then raise exception '姓名或电话过长'; end if;
  select email into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception '请先完成邮箱验证'; end if;
  if p_avatar_path is not null and p_avatar_path<>'' then
    if p_avatar_path !~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}\.jpg$')
      or not exists(select 1 from storage.objects where bucket_id='parent-avatars' and name=p_avatar_path) then
      raise exception '头像无效，请重新上传本人头像';
    end if;
  end if;
  insert into public.profiles(id,role,full_name,email,phone,avatar_path,parent_profile_completed_at)
    values(auth.uid(),'parent',trim(p_full_name),v_email,trim(p_phone),coalesce(p_avatar_path,''),now())
  on conflict(id) do update set full_name=excluded.full_name,phone=excluded.phone,email=excluded.email,
    avatar_path=coalesce(p_avatar_path,profiles.avatar_path),parent_profile_completed_at=now(),updated_at=now()
  returning * into v_profile;
  return to_jsonb(v_profile);
end $$;
revoke all on function public.update_my_parent_profile(text,text,text) from public,anon;
grant execute on function public.update_my_parent_profile(text,text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('parent-avatars','parent-avatars',false,2097152,array['image/jpeg','image/png','image/webp'])
  on conflict(id) do update set public=false,file_size_limit=2097152,allowed_mime_types=excluded.allowed_mime_types;
-- Other buckets may already have broad permissive policies. Keep this bucket
-- owner-only even when another policy would otherwise allow general access.
drop policy if exists "parent avatar owner boundary" on storage.objects;
create policy "parent avatar owner boundary" on storage.objects as restrictive for all to anon,authenticated
  using(bucket_id<>'parent-avatars' or (storage.foldername(name))[1]=auth.uid()::text)
  with check(bucket_id<>'parent-avatars' or (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "parents read own avatars" on storage.objects;
create policy "parents read own avatars" on storage.objects for select to authenticated
  using(bucket_id='parent-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "parents upload own avatars" on storage.objects;
create policy "parents upload own avatars" on storage.objects for insert to authenticated
  with check(bucket_id='parent-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "parents delete own avatars" on storage.objects;
create policy "parents delete own avatars" on storage.objects for delete to authenticated
  using(bucket_id='parent-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
commit;

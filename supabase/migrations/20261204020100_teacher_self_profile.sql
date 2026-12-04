begin;
-- Teachers can edit only these three fields on their own active, linked record.
-- Direct table writes remain admin-only; no teacher ID or identity fields are
-- accepted from the client.
create or replace function public.update_my_teacher_profile(p_phone text,p_wechat text default '',p_preferred_name text default '')
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_teacher public.teachers;
begin
  if auth.uid() is null then raise exception '请先登录教师账号'; end if;
  if nullif(trim(p_phone),'') is null then raise exception '请填写老师电话'; end if;
  update public.teachers set phone=trim(p_phone),wechat=trim(coalesce(p_wechat,'')),
    preferred_name=trim(coalesce(p_preferred_name,'')),updated_at=now()
    where profile_id=auth.uid() and active returning * into v_teacher;
  if not found then raise exception '未找到已启用的本人老师资料，请联系管理员'; end if;
  return to_jsonb(v_teacher);
end $$;
revoke all on function public.update_my_teacher_profile(text,text,text) from public,anon;
grant execute on function public.update_my_teacher_profile(text,text,text) to authenticated;
commit;

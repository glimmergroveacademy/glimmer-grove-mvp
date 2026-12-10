begin;
alter table public.profiles add column if not exists parent_profile_viewed_at timestamptz;

create or replace function public.mark_my_parent_profile_viewed()
returns timestamptz language plpgsql security definer set search_path='' as $$
declare v_time timestamptz;
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then
  raise exception '请先验证邮箱并登录';
 end if;
 update public.profiles set parent_profile_viewed_at=coalesce(parent_profile_viewed_at,clock_timestamp())
  where id=auth.uid() returning parent_profile_viewed_at into v_time;
 if not found then raise exception '请先建立本人资料';end if;
 return v_time;
end $$;
revoke all on function public.mark_my_parent_profile_viewed() from public,anon;
grant execute on function public.mark_my_parent_profile_viewed() to authenticated;

-- Family defaults are optional and may be removed, while each student's own
-- emergency contacts still require at least one complete contact.
create or replace function public.save_my_emergency_contacts(p_contacts jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_contacts jsonb;
begin
 if auth.uid() is null then raise exception '请先登录家长账号';end if;
 v_contacts:=case when p_contacts='[]'::jsonb then '[]'::jsonb else public.validate_emergency_contacts(p_contacts) end;
 update public.profiles set emergency_contacts=v_contacts,updated_at=now() where id=auth.uid();
 if not found then raise exception '请先保存基本资料';end if;
 return v_contacts;
end $$;
create or replace function public.guard_emergency_contacts_update()
returns trigger language plpgsql set search_path=public as $$
begin
 if new.emergency_contacts is distinct from old.emergency_contacts then
  if tg_table_name='profiles' and new.emergency_contacts='[]'::jsonb then return new;end if;
  new.emergency_contacts:=public.validate_emergency_contacts(new.emergency_contacts);
  if tg_table_name='students' then
   new.emergency_contact_name:=new.emergency_contacts->0->>'name';
   new.emergency_contact_phone:=new.emergency_contacts->0->>'phone';
   new.emergency_contact_relationship:=new.emergency_contacts->0->>'relationship';
  end if;
 end if;
 return new;
end $$;

-- Save the child and selected manual contacts atomically, merging against the
-- latest locked family defaults rather than overwriting another tab's edits.
create or replace function public.save_my_student_with_profile_contacts(p_student jsonb,p_shared_emails text[] default null,p_profile_contacts jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_result jsonb;v_contacts jsonb;v_additions jsonb;v_child_contacts jsonb;v_contact jsonb;
begin
 if auth.uid() is null then raise exception '请先登录家长账号';end if;
 select emergency_contacts into v_contacts from public.profiles where id=auth.uid() for update;
 if not found then raise exception '请先保存基本资料';end if;
 v_contacts:=coalesce(v_contacts,'[]'::jsonb);
 if p_profile_contacts is null or jsonb_typeof(p_profile_contacts)<>'array' then raise exception '联系人选择无效';end if;
 if jsonb_array_length(p_profile_contacts)>0 then
  v_additions:=public.validate_emergency_contacts(p_profile_contacts);
  v_child_contacts:=public.validate_emergency_contacts(p_student->'emergency_contacts');
  for v_contact in select * from jsonb_array_elements(v_additions) loop
   if not v_child_contacts @> jsonb_build_array(v_contact) then raise exception '只能保存本次学生档案中的联系人';end if;
   if not v_contacts @> jsonb_build_array(v_contact) then v_contacts:=v_contacts||jsonb_build_array(v_contact);end if;
  end loop;
  if jsonb_array_length(v_contacts)>3 then raise exception '我的资料最多保存三位紧急联系人，请先移除不需要的联系人或取消勾选';end if;
 end if;
 v_result:=public.save_my_student(p_student,p_shared_emails);
 if jsonb_array_length(p_profile_contacts)>0 then perform public.save_my_emergency_contacts(v_contacts);end if;
 return v_result;
end $$;
revoke all on function public.save_my_student_with_profile_contacts(jsonb,text[],jsonb) from public,anon;
grant execute on function public.save_my_student_with_profile_contacts(jsonb,text[],jsonb) to authenticated;
commit;

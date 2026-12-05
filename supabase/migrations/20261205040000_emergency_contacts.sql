begin;
alter table public.profiles add column if not exists emergency_contacts jsonb not null default '[]'::jsonb;
alter table public.students add column if not exists emergency_contacts jsonb not null default '[]'::jsonb;

create or replace function public.validate_emergency_contacts(p_contacts jsonb)
returns jsonb language plpgsql immutable set search_path=public as $$
declare v_contact jsonb; v_result jsonb:='[]'::jsonb; v_name text; v_phone text; v_relation text;
begin
  if p_contacts is null or jsonb_typeof(p_contacts)<>'array' then raise exception '请填写至少一位紧急联系人'; end if;
  if jsonb_array_length(p_contacts)<1 then raise exception '请填写至少一位紧急联系人'; end if;
  if jsonb_array_length(p_contacts)>3 then raise exception '最多填写三位紧急联系人'; end if;
  for v_contact in select * from jsonb_array_elements(p_contacts) loop
    v_name:=trim(v_contact->>'name');v_phone:=trim(v_contact->>'phone');v_relation:=trim(v_contact->>'relationship');
    if nullif(v_name,'') is null or nullif(v_phone,'') is null or nullif(v_relation,'') is null then raise exception '请填写紧急联系人的姓名、电话和关系'; end if;
    if length(v_name)>200 or length(v_phone)>60 or length(v_relation)>100 then raise exception '紧急联系人资料过长'; end if;
    v_result:=v_result||jsonb_build_array(jsonb_build_object('name',v_name,'phone',v_phone,'relationship',v_relation));
  end loop;
  return v_result;
end $$;

create or replace function public.save_my_emergency_contacts(p_contacts jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_contacts jsonb;
begin
  if auth.uid() is null then raise exception '请先登录家长账号'; end if;
  v_contacts:=public.validate_emergency_contacts(p_contacts);
  -- Independent from name/phone/email completion. Never update existing children.
  update public.profiles set emergency_contacts=v_contacts,updated_at=now() where id=auth.uid();
  if not found then raise exception '请先保存基本资料'; end if;
  return v_contacts;
end $$;

do $$begin
  if to_regprocedure('public.save_my_student_sharing_base(jsonb,text[])') is null then
    alter function public.save_my_student(jsonb,text[]) rename to save_my_student_sharing_base;
  end if;
end $$;
revoke all on function public.save_my_student_sharing_base(jsonb,text[]) from public,anon,authenticated;

create or replace function public.save_my_student(p_student jsonb,p_shared_emails text[] default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_id uuid:=nullif(p_student->>'id','')::uuid; v_contacts jsonb; v_payload jsonb; v_result jsonb; v_existing public.students;
begin
  if auth.uid() is null then raise exception '请先登录家长账号'; end if;
  if v_id is not null and not public.can_edit_student(v_id) then raise exception '当前权限不允许修改此孩子资料'; end if;
  if p_student ? 'emergency_contacts' then
    v_contacts:=public.validate_emergency_contacts(p_student->'emergency_contacts');
  elsif coalesce(p_student->>'emergency_contact_name','')<>'' or coalesce(p_student->>'emergency_contact_phone','')<>'' or coalesce(p_student->>'emergency_contact_relationship','')<>'' then
    v_contacts:=public.validate_emergency_contacts(jsonb_build_array(jsonb_build_object('name',p_student->>'emergency_contact_name','phone',p_student->>'emergency_contact_phone','relationship',p_student->>'emergency_contact_relationship')));
  elsif v_id is not null then
    select * into v_existing from public.students where id=v_id;
    if jsonb_array_length(v_existing.emergency_contacts)>0 then v_contacts:=public.validate_emergency_contacts(v_existing.emergency_contacts);
    else v_contacts:=public.validate_emergency_contacts(jsonb_build_array(jsonb_build_object('name',v_existing.emergency_contact_name,'phone',v_existing.emergency_contact_phone,'relationship',v_existing.emergency_contact_relationship))); end if;
  else
    select emergency_contacts into v_contacts from public.profiles where id=auth.uid();
    v_contacts:=public.validate_emergency_contacts(v_contacts);
  end if;
  v_payload:=p_student||jsonb_build_object('emergency_contact_name',v_contacts->0->>'name','emergency_contact_phone',v_contacts->0->>'phone','emergency_contact_relationship',v_contacts->0->>'relationship');
  v_result:=public.save_my_student_sharing_base(v_payload,p_shared_emails);
  update public.students set emergency_contacts=v_contacts where id=(v_result->>'id')::uuid returning to_jsonb(students) into v_result;
  return v_result;
end $$;

-- A direct contact-field update must also keep 1–3 complete rows. Legacy empty
-- values remain unchanged until their owner explicitly saves contact information.
create or replace function public.guard_emergency_contacts_update()
returns trigger language plpgsql set search_path=public as $$
begin
  if new.emergency_contacts is distinct from old.emergency_contacts then
    new.emergency_contacts:=public.validate_emergency_contacts(new.emergency_contacts);
    if tg_table_name='students' then
      new.emergency_contact_name:=new.emergency_contacts->0->>'name';
      new.emergency_contact_phone:=new.emergency_contacts->0->>'phone';
      new.emergency_contact_relationship:=new.emergency_contacts->0->>'relationship';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_emergency_contacts_update on public.profiles;
create trigger guard_emergency_contacts_update before update of emergency_contacts on public.profiles for each row execute function public.guard_emergency_contacts_update();
drop trigger if exists guard_emergency_contacts_update on public.students;
create trigger guard_emergency_contacts_update before update of emergency_contacts on public.students for each row execute function public.guard_emergency_contacts_update();

revoke all on function public.save_my_emergency_contacts(jsonb),public.save_my_student(jsonb,text[]) from public,anon;
grant execute on function public.save_my_emergency_contacts(jsonb),public.save_my_student(jsonb,text[]) to authenticated;
commit;

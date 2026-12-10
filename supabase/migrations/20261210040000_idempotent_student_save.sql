begin;
create table if not exists public.student_save_requests (
 owner_id uuid not null references public.profiles(id) on delete cascade,
 request_id uuid not null,
 student_id uuid not null references public.students(id) on delete cascade,
 request_payload jsonb not null,
 result jsonb not null,
 created_at timestamptz not null default now(),
 primary key(owner_id,request_id)
);
alter table public.student_save_requests enable row level security;
revoke all on public.student_save_requests from public,anon,authenticated;

create or replace function public.save_my_student_request(p_request_id uuid,p_student jsonb,p_shared_emails text[] default null,p_profile_contacts jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_payload jsonb;v_existing public.student_save_requests;v_result jsonb;v_student_id uuid;
begin
 if auth.uid() is null then raise exception '请先登录家长账号';end if;
 if p_request_id is null then raise exception '保存请求无效，请重新打开学生档案';end if;
 v_payload:=jsonb_build_object('student',p_student,'sharing',p_shared_emails,'profile_contacts',p_profile_contacts);
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':student-save:'||p_request_id::text,0));
 select * into v_existing from public.student_save_requests where owner_id=auth.uid() and request_id=p_request_id;
 if found then
  if v_existing.request_payload is distinct from v_payload then raise exception '这次学生资料已经保存，请刷新页面后再编辑';end if;
  if not public.can_edit_student(v_existing.student_id) then raise exception '当前权限不允许修改此学生资料';end if;
  return v_existing.result;
 end if;
 v_result:=public.save_my_student_with_profile_contacts(p_student,p_shared_emails,p_profile_contacts);
 v_student_id:=(v_result->>'id')::uuid;
 if v_student_id is null then raise exception '保存结果不完整，请刷新重试';end if;
 insert into public.student_save_requests(owner_id,request_id,student_id,request_payload,result)
  values(auth.uid(),p_request_id,v_student_id,v_payload,v_result);
 return v_result;
end $$;
revoke all on function public.save_my_student_request(uuid,jsonb,text[],jsonb) from public,anon;
grant execute on function public.save_my_student_request(uuid,jsonb,text[],jsonb) to authenticated;
commit;

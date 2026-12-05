begin;
create table if not exists public.student_term_reviews (
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.terms(id) on delete cascade,
  reviewed_by uuid not null references public.profiles(id),
  reviewed_at timestamptz not null default now(),
  profile_snapshot jsonb not null,
  primary key(student_id,term_id)
);
alter table public.student_term_reviews enable row level security;
revoke all on public.student_term_reviews from public,anon,authenticated;
grant select on public.student_term_reviews to authenticated;
drop policy if exists "family review history" on public.student_term_reviews;
create policy "family review history" on public.student_term_reviews for select to authenticated
  using(public.is_admin() or public.can_manage_student(student_id));

create or replace function public.student_review_snapshot(p_student uuid)
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('full_name',full_name,'grade',grade,'school',elementary_school,
    'allergies',allergies,'pediatrician',pediatrician_name,'pediatrician_phone',pediatrician_phone,
    'emergency_contacts',emergency_contacts,'emergency_name',emergency_contact_name,
    'emergency_phone',emergency_contact_phone,'emergency_relationship',emergency_contact_relationship,'notes',notes)
  from public.students where id=p_student;
$$;
create or replace function public.student_review_valid_for_term(p_student uuid,p_term uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.student_term_reviews r join public.students s on s.id=r.student_id
    where r.student_id=p_student and r.term_id=p_term and s.deleted_at is null
    and r.profile_snapshot=public.student_review_snapshot(p_student));
$$;
revoke all on function public.student_review_snapshot(uuid),public.student_review_valid_for_term(uuid,uuid) from public,anon,authenticated;

create or replace function public.my_student_term_review_status(p_term_id uuid)
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_object_agg(s.id::text||':'||p_term_id::text,public.student_review_valid_for_term(s.id,p_term_id)),'{}'::jsonb)
  from public.students s where auth.uid() is not null and p_term_id is not null and public.can_manage_student(s.id);
$$;
revoke all on function public.my_student_term_review_status(uuid) from public,anon;
grant execute on function public.my_student_term_review_status(uuid) to authenticated;

create or replace function public.confirm_student_term_review(p_student_id uuid,p_term_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_student public.students;v_contacts jsonb;
begin
  if auth.uid() is null or not public.can_edit_student(p_student_id) then raise exception '当前权限不允许确认此孩子资料';end if;
  select * into v_student from public.students where id=p_student_id for no key update;
  if not public.can_edit_student(p_student_id) then raise exception '当前权限不允许确认此孩子资料';end if;
  if v_student.deleted_at is not null then raise exception '孩子档案已删除';end if;
  perform 1 from public.terms where id=p_term_id and status='active' for share;
  if not found then raise exception '学期已切换，请刷新页面后重新确认';end if;
  if nullif(trim(v_student.full_name),'') is null or nullif(trim(v_student.grade),'') is null or nullif(trim(v_student.elementary_school),'') is null then
    raise exception '请补全孩子姓名、年级和学校';
  end if;
  perform public.validate_student_health(v_student.pediatrician_name,v_student.pediatrician_phone,v_student.allergies);
  v_contacts:=case when jsonb_array_length(v_student.emergency_contacts)>0 then v_student.emergency_contacts else
    jsonb_build_array(jsonb_build_object('name',v_student.emergency_contact_name,'phone',v_student.emergency_contact_phone,'relationship',v_student.emergency_contact_relationship)) end;
  perform public.validate_emergency_contacts(v_contacts);
  insert into public.student_term_reviews(student_id,term_id,reviewed_by,profile_snapshot)
    values(p_student_id,p_term_id,auth.uid(),public.student_review_snapshot(p_student_id))
    on conflict(student_id,term_id) do update set reviewed_by=excluded.reviewed_by,reviewed_at=now(),profile_snapshot=excluded.profile_snapshot;
end $$;
revoke all on function public.confirm_student_term_review(uuid,uuid) from public,anon;
grant execute on function public.confirm_student_term_review(uuid,uuid) to authenticated;

-- Save and review are atomic, including a newly created child. An old semester
-- form must not leave behind a half-created child when the term has changed.
create or replace function public.save_my_student(p_student jsonb,p_shared_emails text[] default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_id uuid:=nullif(p_student->>'id','')::uuid;v_result jsonb;
begin
  if auth.uid() is null then raise exception '请先登录家长账号';end if;
  if v_id is not null and not public.can_edit_student(v_id) then raise exception '当前权限不允许修改此孩子资料';end if;
  perform public.validate_student_health(p_student->>'pediatrician_name',p_student->>'pediatrician_phone',p_student->>'allergies');
  v_result:=public.save_my_student_grade_base(p_student,p_shared_emails);
  if coalesce((p_student->>'confirm_term_review')::boolean,false) then
    perform public.confirm_student_term_review((v_result->>'id')::uuid,(p_student->>'review_term_id')::uuid);
  end if;
  return v_result;
end $$;

create or replace function public.assert_student_term_reviewed(p_student uuid,p_term uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  perform 1 from public.students where id=p_student and deleted_at is null for share;
  if not found or not public.student_review_valid_for_term(p_student,p_term) then
    raise exception '请先核对并保存孩子的本学期资料，再报名';
  end if;
end $$;
revoke all on function public.assert_student_term_reviewed(uuid,uuid) from public,anon,authenticated;
create or replace function public.guard_student_term_registration()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_term uuid;v_student uuid;
begin
  if tg_table_name='applications' then
    if tg_op='UPDATE' then
      if new.student_id=old.student_id and new.term_id=old.term_id and not (old.status='withdrawn' and new.status='submitted') then return new;end if;
    end if;
    v_term:=new.term_id;v_student:=new.student_id;
  elsif tg_table_name='application_course_choices' then
    select student_id,term_id into v_student,v_term from public.applications where id=new.application_id;
  elsif tg_table_name='enrollments' then
    if tg_op='UPDATE' then
      if new.student_id=old.student_id and new.course_id=old.course_id and new.term_id=old.term_id and not(old.status<>'active' and new.status='active') then return new;end if;
    end if;
    v_term:=new.term_id;v_student:=new.student_id;
  else
    v_student:=new.student_id;
    if new.destination_id is not null then select term_id into v_term from public.transport_destinations where id=new.destination_id;
    else select id into v_term from public.terms where status='active' order by starts_on desc limit 1;end if;
  end if;
  perform public.assert_student_term_reviewed(v_student,v_term);
  return new;
end $$;
drop trigger if exists guard_student_term_registration on public.applications;
create trigger guard_student_term_registration before insert or update of student_id,term_id,status on public.applications
  for each row execute function public.guard_student_term_registration();
drop trigger if exists guard_student_term_registration on public.application_course_choices;
create trigger guard_student_term_registration before insert or update of application_id,course_id on public.application_course_choices
  for each row execute function public.guard_student_term_registration();
drop trigger if exists guard_student_term_registration on public.enrollments;
create trigger guard_student_term_registration before insert or update of student_id,course_id,term_id,status on public.enrollments
  for each row execute function public.guard_student_term_registration();
drop trigger if exists guard_student_term_registration on public.transport_requests;
create trigger guard_student_term_registration before insert or update of student_id,destination_id on public.transport_requests
  for each row execute function public.guard_student_term_registration();
commit;

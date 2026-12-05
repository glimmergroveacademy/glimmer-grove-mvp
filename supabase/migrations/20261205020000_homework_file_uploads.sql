begin;
alter table public.teacher_weekly_updates add column if not exists title text not null default '本周作业';
alter table public.teacher_weekly_updates add column if not exists due_on date;

create or replace function public.can_teach_homework_course(p_course uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from public.courses c join public.teachers t on t.id=c.teacher_id
    where c.id=p_course and c.deleted_at is null and c.status<>'deleted' and t.active and t.profile_id=auth.uid())
$$;
create or replace function public.homework_update_readable(p_update uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and (public.is_admin() or exists(select 1 from public.teacher_weekly_updates u
    join public.courses c on c.id=u.course_id where u.id=p_update and u.deleted_at is null and c.deleted_at is null and c.status<>'deleted'
    and (public.can_teach_homework_course(c.id) or (u.status='published' and exists(select 1 from public.enrollments e
      where e.course_id=c.id and e.status='active' and public.student_access_for(e.student_id,auth.uid()))))))
$$;
revoke all on function public.can_teach_homework_course(uuid),public.homework_update_readable(uuid) from public,anon;
grant execute on function public.can_teach_homework_course(uuid),public.homework_update_readable(uuid) to authenticated;

create or replace function public.can_upload_homework_object(p_path text)
returns boolean language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null or p_path !~ ('^'||auth.uid()::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|doc|docx|ppt|pptx|xls|xlsx|jpg|jpeg|png|webp|txt|mp3|mp4)$') then return false; end if;
  return public.can_teach_homework_course(split_part(p_path,'/',2)::uuid);
end $$;
create or replace function public.can_read_homework_object(p_path text)
returns boolean language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null then return false; end if;
  if public.is_admin() then return true; end if;
  if exists(select 1 from public.teacher_homework_files where storage_path=p_path) then
    return exists(select 1 from public.teacher_homework_files f where f.storage_path=p_path and f.status='current' and public.homework_update_readable(f.update_id));
  end if;
  return public.can_upload_homework_object(p_path);
end $$;
create or replace function public.can_clean_homework_object(p_path text)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and split_part(p_path,'/',1)=auth.uid()::text
    and not exists(select 1 from public.teacher_homework_files where storage_path=p_path)
$$;
revoke all on function public.can_upload_homework_object(text),public.can_read_homework_object(text),public.can_clean_homework_object(text) from public;
grant execute on function public.can_upload_homework_object(text),public.can_read_homework_object(text),public.can_clean_homework_object(text) to anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('teacher-homework','teacher-homework',false,20971520,array['application/pdf','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','image/jpeg','image/png','image/webp','text/plain','audio/mpeg','video/mp4'])
  on conflict(id) do update set public=false,file_size_limit=20971520,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "homework object read boundary" on storage.objects;
create policy "homework object read boundary" on storage.objects as restrictive for select to anon,authenticated
  using(bucket_id<>'teacher-homework' or public.can_read_homework_object(name));
drop policy if exists "homework object upload boundary" on storage.objects;
create policy "homework object upload boundary" on storage.objects as restrictive for insert to anon,authenticated
  with check(bucket_id<>'teacher-homework' or public.can_upload_homework_object(name));
drop policy if exists "homework object update boundary" on storage.objects;
create policy "homework object update boundary" on storage.objects as restrictive for update to anon,authenticated
  using(bucket_id<>'teacher-homework') with check(bucket_id<>'teacher-homework');
drop policy if exists "homework object cleanup boundary" on storage.objects;
create policy "homework object cleanup boundary" on storage.objects as restrictive for delete to anon,authenticated
  using(bucket_id<>'teacher-homework' or public.can_clean_homework_object(name));
drop policy if exists "homework object read" on storage.objects;
create policy "homework object read" on storage.objects for select to authenticated using(bucket_id='teacher-homework' and public.can_read_homework_object(name));
drop policy if exists "homework object upload" on storage.objects;
create policy "homework object upload" on storage.objects for insert to authenticated with check(bucket_id='teacher-homework' and public.can_upload_homework_object(name));
drop policy if exists "homework object cleanup" on storage.objects;
create policy "homework object cleanup" on storage.objects for delete to authenticated using(bucket_id='teacher-homework' and public.can_clean_homework_object(name));

drop policy if exists "homework update read boundary" on public.teacher_weekly_updates;
create policy "homework update read boundary" on public.teacher_weekly_updates as restrictive for select to authenticated using(public.homework_update_readable(id));
drop policy if exists "homework file read boundary" on public.teacher_homework_files;
create policy "homework file read boundary" on public.teacher_homework_files as restrictive for select to authenticated
  using(public.is_admin() or (status='current' and public.homework_update_readable(update_id)));
drop policy if exists "assigned teachers read homework" on public.teacher_weekly_updates;
create policy "assigned teachers read homework" on public.teacher_weekly_updates for select to authenticated using(public.homework_update_readable(id));
drop policy if exists "families read homework files" on public.teacher_homework_files;
create policy "families read homework files" on public.teacher_homework_files for select to authenticated
  using(status='current' and public.homework_update_readable(update_id));
-- All teacher writes go through the atomic publisher, which validates ownership
-- and each uploaded file. Existing broad staff policies cannot bypass it.
do $$declare v_table text;begin
  foreach v_table in array array['teacher_weekly_updates','teacher_homework_files'] loop
    execute format('drop policy if exists "homework insert boundary" on public.%I',v_table);
    execute format('create policy "homework insert boundary" on public.%I as restrictive for insert to authenticated with check(public.is_admin())',v_table);
    execute format('drop policy if exists "homework edit boundary" on public.%I',v_table);
    execute format('create policy "homework edit boundary" on public.%I as restrictive for update to authenticated using(public.is_admin()) with check(public.is_admin())',v_table);
    execute format('drop policy if exists "homework delete boundary" on public.%I',v_table);
    execute format('create policy "homework delete boundary" on public.%I as restrictive for delete to authenticated using(public.is_admin())',v_table);
  end loop;
end $$;

create or replace function public.publish_teacher_homework(p_course_id uuid,p_title text,p_due_on date,p_files jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_teacher uuid; v_update uuid; v_week text; v_file jsonb; v_path text; v_meta jsonb;
begin
  if auth.uid() is null then raise exception '请先登录老师账号'; end if;
  perform public.assert_courses_operable(array[p_course_id]);
  select t.id into v_teacher from public.courses c join public.teachers t on t.id=c.teacher_id
    where c.id=p_course_id and t.active and t.profile_id=auth.uid() for share of c,t;
  if v_teacher is null then raise exception '只能发布自己负责课程的作业'; end if;
  perform pg_advisory_xact_lock(hashtextextended('homework:'||p_course_id::text,0));
  if nullif(trim(p_title),'') is null or length(trim(p_title))>200 then raise exception '请填写作业标题，最多 200 字'; end if;
  if p_due_on is null then raise exception '请选择完成日期'; end if;
  if p_files is null or jsonb_typeof(p_files)<>'array' then raise exception '请上传作业文件'; end if;
  if jsonb_array_length(p_files)<1 or jsonb_array_length(p_files)>5 then raise exception '请上传 1 至 5 个作业文件'; end if;
  if (select count(distinct f->>'storage_path') from jsonb_array_elements(p_files) f)<>jsonb_array_length(p_files) then raise exception '文件重复或无效'; end if;
  for v_file in select * from jsonb_array_elements(p_files) loop
    v_path:=v_file->>'storage_path';
    if v_path is null or not public.can_upload_homework_object(v_path) or split_part(v_path,'/',2)::uuid<>p_course_id then raise exception '作业文件不属于当前老师或课程'; end if;
    if nullif(v_file->>'file_name','') is null or length(v_file->>'file_name')>255 then raise exception '作业文件名无效'; end if;
    if (v_file->>'size_bytes')::bigint is null or (v_file->>'size_bytes')::bigint not between 1 and 20971520 then raise exception '每个作业文件需大于 0 且不超过 20 MB'; end if;
    if not exists(select 1 from storage.buckets b where b.id='teacher-homework' and (v_file->>'mime_type')=any(b.allowed_mime_types)) then raise exception '作业文件格式无效'; end if;
    select o.metadata into v_meta from storage.objects o where o.bucket_id='teacher-homework' and o.name=v_path;
    if not found then raise exception '文件未上传成功，请重新上传'; end if;
    if v_meta->>'size' is not null and (v_meta->>'size')::bigint<>(v_file->>'size_bytes')::bigint then raise exception '文件大小不匹配，请重新上传'; end if;
    if exists(select 1 from public.teacher_homework_files where storage_path=v_path) then raise exception '请重新选择并上传作业文件'; end if;
  end loop;
  v_week:=to_char(date_trunc('week',now() at time zone 'America/Chicago'),'YYYY-MM-DD');
  insert into public.teacher_weekly_updates(course_id,teacher_id,week_key,title,due_on,homework,status,published_at)
    values(p_course_id,v_teacher,v_week,trim(p_title),p_due_on,'','published',now())
    on conflict(course_id,week_key) do update set teacher_id=excluded.teacher_id,title=excluded.title,due_on=excluded.due_on,
      homework='',homework_visible_until=null,status='published',published_at=now(),updated_at=now()
    returning id into v_update;
  update public.teacher_homework_files set status='archived',updated_at=now() where update_id=v_update and status='current';
  for v_file in select * from jsonb_array_elements(p_files) loop
    insert into public.teacher_homework_files(update_id,storage_path,file_name,mime_type,size_bytes)
      values(v_update,v_file->>'storage_path',v_file->>'file_name',v_file->>'mime_type',(v_file->>'size_bytes')::integer);
  end loop;
  return v_update;
end $$;
revoke all on function public.publish_teacher_homework(uuid,text,date,jsonb) from public,anon;
grant execute on function public.publish_teacher_homework(uuid,text,date,jsonb) to authenticated;
commit;

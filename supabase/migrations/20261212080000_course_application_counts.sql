begin;
-- A parent's normal application/student queries remain family-scoped. Only
-- anonymous counts per visible course cross that boundary, never student IDs,
-- names, contact details, application IDs, or notes.
create function public.parent_course_application_counts()
returns table(course_id uuid,registration_count bigint,trial_count bigint)
language plpgsql stable security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception '请先登录后查看课程申请人数';end if;
 return query
 with applicants as (
   select x.course_id,a.student_id,bool_or(not a.is_trial or a.trial_confirmed_at is not null) as registering
   from public.application_course_choices x
   join public.applications a on a.id=x.application_id
   join public.courses c on c.id=x.course_id and c.term_id=a.term_id
   join public.students s on s.id=a.student_id and s.deleted_at is null
   where a.superseded_at is null and a.dropped_at is null and a.status not in ('declined','withdrawn')
   group by x.course_id,a.student_id
 )
 select c.id,count(*) filter(where a.registering),count(*) filter(where not a.registering)
 from public.courses c left join applicants a on a.course_id=c.id
 where c.deleted_at is null and c.status<>'deleted' and lower(btrim(c.category))<>'camp'
 group by c.id;
end $$;
revoke all on function public.parent_course_application_counts() from public,anon;
grant execute on function public.parent_course_application_counts() to authenticated;
notify pgrst,'reload schema';
commit;

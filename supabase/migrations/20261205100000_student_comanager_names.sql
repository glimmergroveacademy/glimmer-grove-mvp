begin;
-- Only actual managing relationships disclose a counterpart's display name.
-- Owners see their managing guardians; guardians see the owner, not each other.
create or replace function public.my_student_comanager_names()
returns jsonb language sql stable security definer set search_path=public as $$
  with counterparts as (
    select s.id as student_id,
      case when s.parent_id=auth.uid() then g.parent_id else s.parent_id end as other_id
    from public.students s join public.student_guardians g
      on g.student_id=s.id and g.granted_by=s.parent_id
    where s.deleted_at is null
      and (s.parent_id=auth.uid() or g.parent_id=auth.uid())
      and g.parent_id<>s.parent_id
      and public.student_permission_for(s.id,g.parent_id)='manage'
  ), names as (
    select c.student_id,jsonb_agg(coalesce(nullif(trim(p.full_name),''),'另一位家长') order by p.full_name,p.id) as names
    from counterparts c join public.profiles p on p.id=c.other_id
    group by c.student_id
  )
  select coalesce(jsonb_object_agg(student_id::text,names),'{}'::jsonb) from names
$$;
revoke all on function public.my_student_comanager_names() from public,anon;
grant execute on function public.my_student_comanager_names() to authenticated;
commit;

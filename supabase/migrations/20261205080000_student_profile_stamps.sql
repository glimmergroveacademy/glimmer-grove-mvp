begin;
create table if not exists public.student_profile_stamps (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.students(id),
  term_id uuid references public.terms(id),
  event_type text not null check(event_type in ('profile_created','profile_updated','profile_deleted','term_reviewed','baseline','review_imported')),
  actor_id uuid,
  actor_name text not null,
  actor_email text not null default '',
  occurred_at timestamptz not null default now(),
  transaction_id bigint not null default txid_current(),
  changed_fields text[] not null default '{}',
  before_snapshot jsonb,
  after_snapshot jsonb not null
);
create index if not exists student_profile_stamp_history on public.student_profile_stamps(student_id,id desc);
create unique index if not exists student_profile_stamp_one_save on public.student_profile_stamps(student_id,transaction_id)
  where event_type in ('profile_created','profile_updated','profile_deleted');
create unique index if not exists student_profile_stamp_baseline on public.student_profile_stamps(student_id) where event_type='baseline';
alter table public.student_profile_stamps enable row level security;
revoke all on public.student_profile_stamps from public,anon,authenticated;
grant select on public.student_profile_stamps to authenticated;
drop policy if exists "admin stamp history" on public.student_profile_stamps;
create policy "admin stamp history" on public.student_profile_stamps for select to authenticated using(public.is_admin());

create or replace function public.student_stamp_values(p_student jsonb)
returns jsonb language sql immutable set search_path=public as $$
  select p_student - array['id','created_at','updated_at','grade_school_year'];
$$;
create or replace function public.guard_student_stamp_immutable()
returns trigger language plpgsql set search_path=public as $$begin
  raise exception '资料操作记录不可修改或删除';
end $$;
drop trigger if exists guard_student_stamp_immutable on public.student_profile_stamps;
create trigger guard_student_stamp_immutable before update or delete on public.student_profile_stamps
  for each row execute function public.guard_student_stamp_immutable();

create or replace function public.record_student_profile_stamp()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_before jsonb;v_after jsonb;v_student public.students;v_actor uuid:=auth.uid();v_name text;v_email text;v_kind text;v_fields text[];
begin
  select * into v_student from public.students where id=new.id;
  if not found then return null;end if;
  v_after:=public.student_stamp_values(to_jsonb(v_student));
  if tg_op='INSERT' then v_kind:='profile_created';
  else
    v_before:=public.student_stamp_values(to_jsonb(old));
    if v_before=v_after then return null;end if;
    v_kind:=case when v_student.deleted_at is not null and old.deleted_at is null then 'profile_deleted' else 'profile_updated' end;
  end if;
  select full_name,email into v_name,v_email from public.profiles where id=v_actor;
  select coalesce(array_agg(key order by key),'{}') into v_fields from jsonb_object_keys(v_after) key where v_before->key is distinct from v_after->key;
  insert into public.student_profile_stamps(student_id,event_type,actor_id,actor_name,actor_email,changed_fields,before_snapshot,after_snapshot)
    values(new.id,v_kind,v_actor,coalesce(nullif(trim(v_name),''),case when v_actor is null then '系统／后台任务' else '未命名账号' end),coalesce(v_email,''),v_fields,v_before,v_after)
    on conflict do nothing;
  return null;
end $$;
-- Defer until the atomic save has populated all fields. Multiple internal
-- updates in one save become one stamp containing the final complete profile.
drop trigger if exists record_student_profile_stamp on public.students;
create constraint trigger record_student_profile_stamp after insert or update on public.students
  deferrable initially deferred for each row execute function public.record_student_profile_stamp();

create or replace function public.record_student_review_stamp()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_name text;v_email text;
begin
  select full_name,email into v_name,v_email from public.profiles where id=new.reviewed_by;
  insert into public.student_profile_stamps(student_id,term_id,event_type,actor_id,actor_name,actor_email,occurred_at,before_snapshot,after_snapshot)
    values(new.student_id,new.term_id,'term_reviewed',new.reviewed_by,coalesce(nullif(trim(v_name),''),'未命名家长'),coalesce(v_email,''),new.reviewed_at,
      case when tg_op='UPDATE' then old.profile_snapshot else null end,new.profile_snapshot);
  return null;
end $$;
drop trigger if exists record_student_review_stamp on public.student_term_reviews;
create trigger record_student_review_stamp after insert or update on public.student_term_reviews
  for each row execute function public.record_student_review_stamp();

-- Establish an explicit baseline; do not invent actors for earlier profile edits.
insert into public.student_profile_stamps(student_id,event_type,actor_name,after_snapshot)
  select s.id,'baseline','系统（启用记录时建立基线）',public.student_stamp_values(to_jsonb(s)) from public.students s
  where not exists(select 1 from public.student_profile_stamps x where x.student_id=s.id)
  on conflict do nothing;
insert into public.student_profile_stamps(student_id,term_id,event_type,actor_id,actor_name,actor_email,occurred_at,after_snapshot)
  select r.student_id,r.term_id,'review_imported',r.reviewed_by,coalesce(nullif(trim(p.full_name),''),'未命名家长'),coalesce(p.email,''),r.reviewed_at,r.profile_snapshot
  from public.student_term_reviews r left join public.profiles p on p.id=r.reviewed_by
  where not exists(select 1 from public.student_profile_stamps x where x.student_id=r.student_id and x.term_id=r.term_id
    and x.event_type in ('term_reviewed','review_imported') and x.occurred_at=r.reviewed_at and x.actor_id=r.reviewed_by);

create or replace function public.admin_student_review_overview()
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_reviews jsonb;v_updates jsonb;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以查看资料确认和操作记录';end if;
  select coalesce(jsonb_agg(jsonb_build_object('student_id',r.student_id,'term_id',r.term_id,'reviewed_at',r.reviewed_at,
    'reviewed_by',r.reviewed_by,'reviewer_name',coalesce(x.actor_name,nullif(trim(p.full_name),''),'未命名家长'),
    'reviewer_email',coalesce(x.actor_email,p.email,''),'is_current',public.student_review_valid_for_term(r.student_id,r.term_id),
    'is_imported',x.event_type='review_imported')),'[]') into v_reviews
  from public.student_term_reviews r left join public.profiles p on p.id=r.reviewed_by left join lateral (
    select a.actor_name,a.actor_email,a.event_type from public.student_profile_stamps a where a.student_id=r.student_id and a.term_id=r.term_id
      and a.event_type in ('term_reviewed','review_imported') and a.occurred_at=r.reviewed_at and a.actor_id=r.reviewed_by order by a.id desc limit 1
  ) x on true;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into v_updates from public.students s join lateral (
    select a.student_id,a.actor_name,a.actor_email,a.occurred_at,a.event_type,a.changed_fields from public.student_profile_stamps a
    where a.student_id=s.id and a.event_type in ('profile_created','profile_updated','profile_deleted') order by a.id desc limit 1
  ) x on true;
  return jsonb_build_object('reviews',v_reviews,'latest_updates',v_updates);
end $$;
revoke all on function public.admin_student_review_overview() from public,anon;
grant execute on function public.admin_student_review_overview() to authenticated;
commit;

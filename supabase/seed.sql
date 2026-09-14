-- Glimmer Grove MVP seed data.
-- Run this after supabase/schema.sql in the Supabase SQL editor.

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles create own'
  ) then
    create policy "profiles create own" on public.profiles
    for insert with check (id = auth.uid());
  end if;
end $$;

insert into public.terms (
  name,
  year,
  season,
  status,
  starts_on,
  ends_on,
  application_open,
  payment_open
)
values (
  '2026 Fall',
  2026,
  'fall',
  'active',
  '2026-09-01',
  '2026-12-20',
  true,
  false
)
on conflict (year, season) do update set
  status = excluded.status,
  application_open = excluded.application_open,
  updated_at = now();

do $$
declare
  fall_term_id uuid;
begin
  select id into fall_term_id
  from public.terms
  where year = 2026 and season = 'fall';

  insert into public.courses (
    term_id,
    title,
    category,
    teacher_name,
    weekday,
    starts_at,
    ends_at,
    location,
    description,
    tuition_cents,
    book_fee_cents,
    billing_type,
    capacity,
    status
  )
  select fall_term_id, '马立平中文 · 一年级', '中文', '申老师', '周一、周三', '16:00', '17:00', 'Glimmer Grove Campus', '识字、阅读、故事表达与文化活动。', 42000, 8000, 'semester', 12, 'open'
  where not exists (select 1 from public.courses where term_id = fall_term_id and title = '马立平中文 · 一年级');

  insert into public.courses (
    term_id,
    title,
    category,
    teacher_name,
    weekday,
    starts_at,
    ends_at,
    location,
    description,
    tuition_cents,
    book_fee_cents,
    billing_type,
    capacity,
    status
  )
  select fall_term_id, '新加坡数学 · 二年级', '数学', '杨老师', '周二', '16:15', '17:15', 'Glimmer Grove Campus', '条形建模、逻辑推理与趣味数学挑战。', 36000, 6000, 'semester', 12, 'open'
  where not exists (select 1 from public.courses where term_id = fall_term_id and title = '新加坡数学 · 二年级');

  insert into public.courses (
    term_id,
    title,
    category,
    teacher_name,
    weekday,
    starts_at,
    ends_at,
    location,
    description,
    tuition_cents,
    book_fee_cents,
    billing_type,
    capacity,
    status
  )
  select fall_term_id, '全周课后班', '课后班', '拾光教师团队', '周一至周五', '15:00', '18:00', 'Partner Elementary Schools', '学校接送、点心、作业辅导和拓展活动。', 78000, 0, 'monthly', 24, 'open'
  where not exists (select 1 from public.courses where term_id = fall_term_id and title = '全周课后班');

  insert into public.courses (
    term_id,
    title,
    category,
    teacher_name,
    weekday,
    starts_at,
    ends_at,
    location,
    description,
    tuition_cents,
    book_fee_cents,
    billing_type,
    capacity,
    status
  )
  select fall_term_id, '中秋 Day Camp', 'Camp', '肖老师', '9月21日', '08:00', '17:00', 'Glimmer Grove Campus', '做月饼、创意手工、户外活动和桌游。', 12000, 0, 'one_time', 18, 'open'
  where not exists (select 1 from public.courses where term_id = fall_term_id and title = '中秋 Day Camp');
end $$;

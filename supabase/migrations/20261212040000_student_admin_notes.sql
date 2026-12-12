begin;

-- Keep private school notes outside students: that table is readable by families
-- and teachers, including through embedded student records and profile RPCs.
create table public.student_admin_notes (
  student_id uuid primary key references public.students(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.student_admin_notes enable row level security;
revoke all on public.student_admin_notes from public,anon,authenticated;
grant select,insert,update on public.student_admin_notes to authenticated;
grant all on public.student_admin_notes to service_role;
create policy "administrators manage private student notes"
  on public.student_admin_notes for all to authenticated
  using(public.is_admin()) with check(public.is_admin());

-- Move only the exact sentence produced by the 2027 spreadsheet importer.
-- Any additional parent text, including text after that sentence, is retained.
do $$
declare s record; v_import text;
begin
  for s in select id,notes from public.students
    where notes ~ '2027春季报名表导入（Excel 第[0-9]+行）。儿医、紧急联系人关系等缺失信息待家长补全；尚未确认本学期资料。'
    for update
  loop
    v_import:=substring(s.notes from '2027春季报名表导入（Excel 第[0-9]+行）。儿医、紧急联系人关系等缺失信息待家长补全；尚未确认本学期资料。');
    insert into public.student_admin_notes(student_id,notes) values(s.id,v_import);
    update public.students set notes=btrim(replace(s.notes,v_import,''),E' \t\r\n') where id=s.id;
  end loop;
end $$;

notify pgrst,'reload schema';
commit;

-- Restore the admin management policy missing from the hosted teachers table.
begin;
drop policy if exists "admins manage teachers" on public.teachers;
create policy "admins manage teachers" on public.teachers
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.teachers to authenticated;
commit;

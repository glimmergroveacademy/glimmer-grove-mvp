begin;
-- Remove only obsolete invoice documents and their document history. Catalog,
-- application, enrollment, source-charge claims and payment rows are untouched.
create or replace function public.purge_invoice_version_data(p_version_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v public.invoice_versions;
begin
  select * into v from public.invoice_versions where id=p_version_id;
  if not found then return;end if;
  -- An edit stores both before and after snapshots. Delete either side's
  -- history row so the removed revision cannot survive inside a later edit.
  delete from public.invoice_edit_history h where h.invoice_id=v.invoice_id and (
    coalesce(h.before_snapshot->'invoice'->>'revision','1')=coalesce(v.document->>'revision','1') or
    coalesce(h.after_snapshot->'invoice'->>'revision','1')=coalesce(v.document->>'revision','1'));
  delete from public.invoice_publication_events where version_id=v.id;
  delete from public.invoice_versions where id=v.id;
end $$;
revoke all on function public.purge_invoice_version_data(uuid) from public,anon,authenticated,service_role;

create or replace function public.delete_invalid_invoice_version(p_version_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v public.invoice_versions;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以删除无效账单版本';end if;
  perform 1 from public.invoices i join public.invoice_versions z on z.invoice_id=i.id where z.id=p_version_id for update of i;
  select * into v from public.invoice_versions where id=p_version_id for update;
  if not found then return;end if;
  if v.is_published then raise exception '请先取消公开，再删除无效版本';end if;
  if not exists(select 1 from public.invoice_versions where invoice_id=v.invoice_id and version_number>v.version_number and deleted_at is null) then raise exception '当前最新版本不能删除，请先修改账单生成新版本';end if;
  perform public.purge_invoice_version_data(v.id);
end $$;
revoke all on function public.delete_invalid_invoice_version(uuid) from public,anon;
grant execute on function public.delete_invalid_invoice_version(uuid) to authenticated;

-- Complete any older soft deletion without creating a replacement audit row.
do $$declare v public.invoice_versions;begin
  for v in select * from public.invoice_versions where deleted_at is not null order by invoice_id,version_number loop
    perform 1 from public.invoices where id=v.invoice_id for update;
    if not v.is_published and exists(select 1 from public.invoice_versions where invoice_id=v.invoice_id and version_number>v.version_number and deleted_at is null) then
      perform public.purge_invoice_version_data(v.id);
    end if;
  end loop;
end $$;
notify pgrst,'reload schema';
commit;

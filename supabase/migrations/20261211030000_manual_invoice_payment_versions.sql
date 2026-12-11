begin;
alter table public.invoices add column if not exists payment_version_id uuid references public.invoice_versions(id) on delete set null;
-- Publication is independent of the one version explicitly approved for payment.
-- Edits require a fresh manual choice; receiving money alone does not clear it.
create or replace function public.invalidate_invoice_payment_version()
returns trigger language plpgsql set search_path=public as $$begin
 if new.revision is distinct from old.revision or new.total_cents is distinct from old.total_cents or new.credit_cents is distinct from old.credit_cents
   or new.billing_snapshot is distinct from old.billing_snapshot or new.status in ('void','draft') then new.payment_version_id:=null;end if;
 return new;
end $$;
revoke all on function public.invalidate_invoice_payment_version() from public,anon,authenticated;
create trigger invalidate_invoice_payment_version before update on public.invoices for each row execute function public.invalidate_invoice_payment_version();

create or replace function public.set_invoice_payment_version(p_version_id uuid,p_enabled boolean default true)
returns jsonb language plpgsql security definer set search_path=public as $$
declare i public.invoices;v public.invoice_versions;
begin
 if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以指定付款版本';end if;
 select x.* into i from public.invoices x join public.invoice_versions z on z.invoice_id=x.id where z.id=p_version_id for update of x;
 select * into v from public.invoice_versions where id=p_version_id for update;
 if not found or v.deleted_at is not null then raise exception '找不到账单版本';end if;
 if p_enabled is null then raise exception '请选择是否用于付款';end if;
 if p_enabled then
  if not v.is_published or i.status in ('draft','void') then raise exception '请先公开有效的账单版本，再设为付款版本';end if;
  if (v.document-'paid'-'status') is distinct from (public.invoice_version_document(i.id)-'paid'-'status') then
   raise exception '此版本与当前保存的收费内容不一致；请先按所需金额编辑保存账单，再指定对应新版本用于付款';
  end if;
  update public.invoices set payment_version_id=v.id where id=i.id;
 else
  update public.invoices set payment_version_id=null where id=i.id and payment_version_id=v.id;
 end if;
 return jsonb_build_object('invoiceId',i.id,'paymentVersionId',case when p_enabled then v.id else null end);
end $$;
revoke all on function public.set_invoice_payment_version(uuid,boolean) from public,anon;
grant execute on function public.set_invoice_payment_version(uuid,boolean) to authenticated;

create or replace function public.invoice_has_current_publication(p_invoice uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.invoices i join public.invoice_versions v on v.id=i.payment_version_id and v.invoice_id=i.id
  where i.id=p_invoice and v.is_published and v.deleted_at is null
   and (v.document-'paid'-'status')=(public.invoice_version_document(i.id)-'paid'-'status'))
$$;
create or replace function public.set_invoice_version_visibility(p_version_id uuid,p_visible boolean,p_month text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v public.invoice_versions;i public.invoices;m date;camp boolean;conflict_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以设置账单版本公开状态';end if;
  if p_visible is null then raise exception '请选择是否向家长公开';end if;
  -- Same parent-first lock order as editing and snapshot capture.
  select x.* into i from public.invoices x join public.invoice_versions z on z.invoice_id=x.id where z.id=p_version_id for update of x;
  select * into v from public.invoice_versions where id=p_version_id for update;
  if not found or v.deleted_at is not null then raise exception '找不到这个账单版本，或版本已删除';end if;
  if p_visible then
    if i.status in ('void','draft') or v.document->>'status' in ('void','draft') then raise exception '已作废或草稿账单不能公开';end if;
    if i.student_id is null then raise exception '请先为账单指定学生';end if;
    if p_month is not null and p_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then raise exception '请选择有效的账单月份';end if;
    m:=case when p_month is null then v.billing_month else (p_month||'-01')::date end;
    if m is null then raise exception '公开前请选择账单月份';end if;
    if i.invoice_number ~ '^GGA-[0-9]{6,}-[0-9]{6}(-C[0-9]+)?$'
      and split_part(i.invoice_number,'-',3)<>to_char(m,'YYYYMM') then
      raise exception '账单月份须与编号中的月份一致；其他月份请另建账单';
    end if;
    if v.first_published_at is not null and v.billing_month is distinct from m then raise exception '已公开过的版本不能更改月份，请编辑账单后公开新版本';end if;
    camp:=case when v.first_published_at is null then public.invoice_is_camp(i.id) else v.is_camp end;
    perform pg_advisory_xact_lock(hashtextextended(i.student_id::text||':'||m::text,0));
    if not camp then
      select id into conflict_id from public.invoice_versions where student_id=i.student_id and billing_month=m and is_published and not is_camp and deleted_at is null and invoice_id<>v.invoice_id limit 1;
      if found then raise exception '此学生在 % 已有另一份有效账单；同一账单可同时公开多个版本',to_char(m,'YYYY-MM');end if;
    end if;
    update public.invoice_versions set billing_month=m,student_id=i.student_id,is_camp=camp,first_published_at=coalesce(first_published_at,clock_timestamp()) where id=v.id;
  end if;
  if v.is_published is distinct from p_visible then
    update public.invoice_versions set is_published=p_visible,published_at=case when p_visible then clock_timestamp() else null end,published_by=auth.uid() where id=v.id;
    insert into public.invoice_publication_events(version_id,is_published,changed_by,billing_month,action) values(v.id,p_visible,auth.uid(),coalesce(m,v.billing_month),'visibility');
  end if;
  if not p_visible then update public.invoices set payment_version_id=null where id=i.id and payment_version_id=v.id;end if;
  return jsonb_build_object('id',v.id,'isPublished',p_visible,'billingMonth',coalesce(m,v.billing_month));
end $$;
create or replace function public.my_invoice_versions()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'invoiceId',v.invoice_id,'versionNumber',v.version_number,'document',v.document,
    'billingMonth',v.billing_month,'isCamp',v.is_camp,'firstPublishedAt',v.first_published_at,'isPublished',true,'createdAt',v.created_at,'publishedAt',v.published_at,
    'isPaymentVersion',i.payment_version_id=v.id,
    'payable',i.payment_version_id=v.id and i.status in ('unpaid','partial') and public.invoice_payment_access_for(i.id,auth.uid()),
    'currentBalance',case when i.payment_version_id=v.id then greatest(0,i.total_cents-i.paid_cents)/100.0 else null end)
    order by v.billing_month desc nulls last,v.created_at desc,v.version_number desc),'[]')
  from public.invoice_versions v join public.invoices i on i.id=v.invoice_id
  where auth.uid() is not null and v.is_published and v.deleted_at is null and public.invoice_access_for(i.id,auth.uid())
$$;
notify pgrst,'reload schema';
commit;

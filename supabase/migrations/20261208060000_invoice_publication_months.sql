begin;
alter table public.invoice_versions add column if not exists billing_month date;
alter table public.invoice_versions add column if not exists student_id uuid references public.students(id);
alter table public.invoice_versions add column if not exists is_camp boolean not null default false;
alter table public.invoice_versions add column if not exists first_published_at timestamptz;
alter table public.invoice_versions add column if not exists deleted_at timestamptz;
alter table public.invoice_versions add column if not exists deleted_by uuid references auth.users(id);
alter table public.invoice_publication_events add column if not exists billing_month date;
alter table public.invoice_publication_events add column if not exists action text not null default 'visibility';

-- Only Camp-only invoices are exempt; mixed course/bus invoices are regular.
create or replace function public.invoice_is_camp(p_invoice uuid)
returns boolean language sql stable security definer set search_path=public as $$
  with linked as (
    select application_id id from public.invoices where id=p_invoice
    union select application_id from public.invoice_items where invoice_id=p_invoice
  ), classes as (
    select c.category from linked l join public.application_course_choices a on a.application_id=l.id join public.courses c on c.id=a.course_id
  )
  select exists(select 1 from classes) and not exists(select 1 from classes where lower(trim(category))<>'camp')
    and not exists(select 1 from public.invoices where id=p_invoice and transport_request_id is not null)
    and not exists(select 1 from public.invoice_items where invoice_id=p_invoice and transport_request_id is not null)
$$;
revoke all on function public.invoice_is_camp(uuid) from public,anon,authenticated;

update public.invoice_versions v set student_id=i.student_id,is_camp=case when v.first_published_at is not null then v.is_camp else public.invoice_is_camp(i.id) end,
  billing_month=coalesce(v.billing_month,case when i.period_key ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then (i.period_key||'-01')::date end,date_trunc('month',coalesce(i.issued_on,i.created_at::date))::date),
  first_published_at=coalesce(v.first_published_at,v.published_at,(select min(changed_at) from public.invoice_publication_events e where e.version_id=v.id and e.is_published))
from public.invoices i where i.id=v.invoice_id;

-- Preserve old documents and audit when reconciling publications predating months.
with ranked as (
  select id,row_number() over(partition by student_id,billing_month order by published_at desc nulls last,created_at desc,version_number desc,id) n
  from public.invoice_versions where is_published and not is_camp and deleted_at is null
), hidden as (
  update public.invoice_versions v set is_published=false,published_at=null from ranked r where v.id=r.id and r.n>1 returning v.*
)
insert into public.invoice_publication_events(version_id,is_published,changed_by,billing_month,action)
select h.id,false,coalesce(h.published_by,(select id from public.profiles where role='admin' order by id limit 1)),h.billing_month,'monthly_deduplication' from hidden h;

create unique index if not exists one_published_regular_invoice_per_student_month on public.invoice_versions(student_id,billing_month)
  where is_published and not is_camp and deleted_at is null;
alter table public.invoice_versions drop constraint if exists invoice_version_publication_month_required;
alter table public.invoice_versions add constraint invoice_version_publication_month_required check(not is_published or (billing_month is not null and student_id is not null and billing_month=date_trunc('month',billing_month)::date and deleted_at is null));

create or replace function public.can_view_invoice_version(p_version uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from public.invoice_versions v where v.id=p_version and v.deleted_at is null
    and (public.is_admin() or (v.is_published and public.invoice_access_for(v.invoice_id,auth.uid()))))
$$;

drop function if exists public.set_invoice_version_visibility(uuid,boolean);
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
    if v.first_published_at is not null and v.billing_month is distinct from m then raise exception '已公开过的版本不能更改月份，请编辑账单后公开新版本';end if;
    camp:=case when v.first_published_at is null then public.invoice_is_camp(i.id) else v.is_camp end;
    perform pg_advisory_xact_lock(hashtextextended(i.student_id::text||':'||m::text,0));
    if not camp then
      select id into conflict_id from public.invoice_versions where student_id=i.student_id and billing_month=m and is_published and not is_camp and deleted_at is null and id<>v.id limit 1;
      if found then raise exception '此学生在 % 已有有效账单，请先取消原账单的公开状态，再公开这一版',to_char(m,'YYYY-MM');end if;
    end if;
    update public.invoice_versions set billing_month=m,student_id=i.student_id,is_camp=camp,first_published_at=coalesce(first_published_at,clock_timestamp()) where id=v.id;
  end if;
  if v.is_published is distinct from p_visible then
    update public.invoice_versions set is_published=p_visible,published_at=case when p_visible then clock_timestamp() else null end,published_by=auth.uid() where id=v.id;
    insert into public.invoice_publication_events(version_id,is_published,changed_by,billing_month,action) values(v.id,p_visible,auth.uid(),coalesce(m,v.billing_month),'visibility');
  end if;
  return jsonb_build_object('id',v.id,'isPublished',p_visible,'billingMonth',coalesce(m,v.billing_month));
end $$;
revoke all on function public.set_invoice_version_visibility(uuid,boolean,text) from public,anon;
grant execute on function public.set_invoice_version_visibility(uuid,boolean,text) to authenticated;

create or replace function public.delete_invalid_invoice_version(p_version_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v public.invoice_versions;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以删除无效账单版本';end if;
  perform 1 from public.invoices i join public.invoice_versions z on z.invoice_id=i.id where z.id=p_version_id for update of i;
  select * into v from public.invoice_versions where id=p_version_id for update;
  if not found then raise exception '找不到这个账单版本';end if;
  if v.deleted_at is not null then return;end if;
  if v.is_published then raise exception '请先取消公开，再删除无效版本';end if;
  if not exists(select 1 from public.invoice_versions where invoice_id=v.invoice_id and version_number>v.version_number and deleted_at is null) then raise exception '当前最新版本不能删除，请先修改账单生成新版本';end if;
  update public.invoice_versions set deleted_at=clock_timestamp(),deleted_by=auth.uid() where id=v.id;
  insert into public.invoice_publication_events(version_id,is_published,changed_by,billing_month,action) values(v.id,false,auth.uid(),v.billing_month,'delete_invalid_version');
end $$;
revoke all on function public.delete_invalid_invoice_version(uuid) from public,anon;
grant execute on function public.delete_invalid_invoice_version(uuid) to authenticated;

create or replace function public.my_invoice_versions()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'invoiceId',v.invoice_id,'versionNumber',v.version_number,'document',v.document,
    'billingMonth',v.billing_month,'isCamp',v.is_camp,'firstPublishedAt',v.first_published_at,'isPublished',true,'createdAt',v.created_at,'publishedAt',v.published_at,
    'payable',i.status in ('unpaid','partial') and public.invoice_payment_access_for(i.id,auth.uid()) and (v.document-'paid'-'status'-'credit'-'total')=(public.invoice_version_document(i.id)-'paid'-'status'-'credit'-'total'),
    'currentBalance',case when (v.document-'paid'-'status'-'credit'-'total')=(public.invoice_version_document(i.id)-'paid'-'status'-'credit'-'total') then greatest(0,i.total_cents-i.paid_cents)/100.0 else null end)
    order by v.billing_month desc nulls last,v.created_at desc,v.version_number desc),'[]')
  from public.invoice_versions v join public.invoices i on i.id=v.invoice_id
  where auth.uid() is not null and v.is_published and v.deleted_at is null and public.invoice_access_for(i.id,auth.uid())
$$;
notify pgrst,'reload schema';
commit;

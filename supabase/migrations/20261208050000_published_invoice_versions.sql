begin;
create table if not exists public.invoice_versions(
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id),
  version_number integer not null,
  fingerprint text not null,
  document jsonb not null,
  total_cents integer not null,
  payment_status text not null,
  is_published boolean not null default false,
  published_at timestamptz,
  published_by uuid references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  unique(invoice_id,version_number),unique(invoice_id,fingerprint)
);
create table if not exists public.invoice_publication_events(
  id uuid primary key default gen_random_uuid(),version_id uuid not null references public.invoice_versions(id),
  is_published boolean not null,changed_by uuid not null references auth.users(id),changed_at timestamptz not null default clock_timestamp()
);
alter table public.invoice_versions enable row level security;
alter table public.invoice_publication_events enable row level security;
revoke all on public.invoice_versions,public.invoice_publication_events from public,anon,authenticated;
grant select on public.invoice_versions,public.invoice_publication_events to authenticated;
grant all on public.invoice_versions,public.invoice_publication_events to service_role;

-- Only document fields are frozen. OAuth data, Stripe sessions, original fee
-- audits and unpublished changes never enter a parent's version document.
create or replace function public.invoice_version_document(p_invoice uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare i public.invoices;s public.students;p public.profiles;v_student jsonb;v_parent jsonb;v_school jsonb;v_items jsonb;v_apps jsonb;v_buses jsonb;
begin
  select * into i from public.invoices where id=p_invoice;
  if not found then return null;end if;
  select * into s from public.students where id=i.student_id;
  select * into p from public.profiles where id=i.parent_id;
  v_student:=coalesce(i.billing_snapshot->'student',jsonb_build_object('id',s.id,'name',s.full_name,'grade',s.grade));
  v_parent:=coalesce(i.billing_snapshot->'parent',jsonb_build_object('id',p.id,'name',p.full_name,'email',p.email,'phone',p.phone));
  v_school:=coalesce(i.billing_snapshot->'school',jsonb_build_object('name','Glimmer Grove Academy','phone','512-200-5002','zelle','glimmergroveacademy@gmail.com'));
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'description',x.description,'billingPeriod',x.billing_period,'amount',x.amount_cents/100.0,
    'applicationId',x.application_id,'transportRequestId',x.transport_request_id,'source',jsonb_build_object('excluded',coalesce((x.source_snapshot->>'excluded')::boolean,false),
      'component',x.source_snapshot->>'component','period_key',x.source_snapshot->>'period_key')) order by coalesce((select n from jsonb_array_elements(coalesce(i.billing_snapshot->'lines','[]')) with ordinality as source_line(value,n) where value->>'key'=x.source_snapshot->>'key' limit 1),999999),x.created_at,x.id),'[]') into v_items
    from public.invoice_items x where x.invoice_id=i.id;
  select coalesce(jsonb_agg(distinct a),'[]') into v_apps from(select i.application_id a union select application_id from public.invoice_items where invoice_id=i.id) q where a is not null;
  select coalesce(jsonb_agg(distinct a),'[]') into v_buses from(select i.transport_request_id a union select transport_request_id from public.invoice_items where invoice_id=i.id) q where a is not null;
  return jsonb_build_object('id',i.id,'number',coalesce(i.invoice_number,i.id::text),'issuedOn',coalesce(i.issued_on,i.created_at::date),'due',i.due_on,
    'termId',i.term_id,'studentId',i.student_id,'parentId',i.parent_id,'parent',v_parent->>'name','parentEmail',v_parent->>'email','parentPhone',v_parent->>'phone',
    'student',v_student->>'name','studentGrade',v_student->>'grade','item',i.label,'total',i.total_cents/100.0,'paid',i.paid_cents/100.0,'credit',i.credit_cents/100.0,
    'status',i.status,'revision',i.revision,'invoiceType',i.invoice_type,'periodKey',i.period_key,'applicationId',i.application_id,'applicationIds',v_apps,
    'transportRequestIds',v_buses,'items',v_items,'billingNotes',i.billing_notes,'templateVersion','school-watermark-v1',
    'snapshot',jsonb_build_object('student',v_student,'parent',v_parent,'school',v_school,'term',i.billing_snapshot->'term','show_ein',coalesce((i.billing_snapshot->>'show_ein')::boolean,false)));
end $$;
revoke all on function public.invoice_version_document(uuid) from public,anon,authenticated;

create or replace function public.capture_invoice_version(p_invoice uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare doc jsonb;v_hash text;v_id uuid;v_number integer;
begin
  perform 1 from public.invoices where id=p_invoice for update;
  if not found then return null;end if;
  doc:=public.invoice_version_document(p_invoice);v_hash:=md5(doc::text);
  select id into v_id from public.invoice_versions where invoice_id=p_invoice and fingerprint=v_hash;
  if found then return v_id;end if;
  select coalesce(max(version_number),0)+1 into v_number from public.invoice_versions where invoice_id=p_invoice;
  insert into public.invoice_versions(invoice_id,version_number,fingerprint,document,total_cents,payment_status) values(p_invoice,v_number,v_hash,doc,round((doc->>'total')::numeric*100)::integer,doc->>'status') returning id into v_id;
  return v_id;
end $$;
revoke all on function public.capture_invoice_version(uuid) from public,anon,authenticated;

create or replace function public.capture_invoice_version_trigger()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_table_name='invoices' then perform public.capture_invoice_version(new.id);
  elsif tg_op='DELETE' then perform public.capture_invoice_version(old.invoice_id);
  else perform public.capture_invoice_version(new.invoice_id);end if;
  return null;
end $$;
revoke all on function public.capture_invoice_version_trigger() from public,anon,authenticated;
drop trigger if exists capture_invoice_version_header on public.invoices;
create constraint trigger capture_invoice_version_header after insert or update on public.invoices deferrable initially deferred for each row execute function public.capture_invoice_version_trigger();
drop trigger if exists capture_invoice_version_items on public.invoice_items;
create constraint trigger capture_invoice_version_items after insert or update or delete on public.invoice_items deferrable initially deferred for each row execute function public.capture_invoice_version_trigger();
do $$declare v_id uuid;begin for v_id in select id from public.invoices order by id loop perform public.capture_invoice_version(v_id);end loop;end $$;

create or replace function public.can_view_invoice_version(p_version uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from public.invoice_versions v where v.id=p_version
    and (public.is_admin() or (v.is_published and public.invoice_access_for(v.invoice_id,auth.uid()))))
$$;
revoke all on function public.can_view_invoice_version(uuid) from public,anon;
grant execute on function public.can_view_invoice_version(uuid) to authenticated,service_role;
drop policy if exists "published invoice versions" on public.invoice_versions;
create policy "published invoice versions" on public.invoice_versions for select to authenticated using(public.can_view_invoice_version(id));
drop policy if exists "admin invoice publication history" on public.invoice_publication_events;
create policy "admin invoice publication history" on public.invoice_publication_events for select to authenticated using(public.is_admin());

-- Prevent every older permissive policy and old open tab from reading the
-- current mutable header/items after only an earlier version was published.
drop policy if exists "raw invoices admin only" on public.invoices;
create policy "raw invoices admin only" on public.invoices as restrictive for select to authenticated using(public.is_admin());
drop policy if exists "raw invoice items admin only" on public.invoice_items;
create policy "raw invoice items admin only" on public.invoice_items as restrictive for select to authenticated using(public.is_admin());

create or replace function public.invoice_has_current_publication(p_invoice uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.invoice_versions v where v.invoice_id=p_invoice and v.is_published
    and (v.document-'paid'-'status'-'credit'-'total')=(public.invoice_version_document(p_invoice)-'paid'-'status'-'credit'-'total'))
$$;
revoke all on function public.invoice_has_current_publication(uuid) from public,anon,authenticated;
do $$begin
  if to_regprocedure('public.invoice_payment_access_before_publication(uuid,uuid)') is null then
    alter function public.invoice_payment_access_for(uuid,uuid) rename to invoice_payment_access_before_publication;
  end if;
end $$;
revoke all on function public.invoice_payment_access_before_publication(uuid,uuid) from public,anon,authenticated,service_role;
create or replace function public.invoice_payment_access_for(p_invoice uuid,p_parent uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select public.invoice_payment_access_before_publication(p_invoice,p_parent) and public.invoice_has_current_publication(p_invoice)
$$;
revoke all on function public.invoice_payment_access_for(uuid,uuid) from public,anon,authenticated;
grant execute on function public.invoice_payment_access_for(uuid,uuid) to service_role;

create or replace function public.my_invoice_versions()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'invoiceId',v.invoice_id,'versionNumber',v.version_number,'document',v.document,
    'isPublished',true,'createdAt',v.created_at,'publishedAt',v.published_at,
    'payable',i.status in ('unpaid','partial') and public.invoice_payment_access_for(i.id,auth.uid()) and (v.document-'paid'-'status'-'credit'-'total')=(public.invoice_version_document(i.id)-'paid'-'status'-'credit'-'total'),
    'currentBalance',case when (v.document-'paid'-'status'-'credit'-'total')=(public.invoice_version_document(i.id)-'paid'-'status'-'credit'-'total') then greatest(0,i.total_cents-i.paid_cents)/100.0 else null end)
    order by v.created_at desc,v.version_number desc),'[]')
  from public.invoice_versions v join public.invoices i on i.id=v.invoice_id
  where auth.uid() is not null and v.is_published and public.invoice_access_for(i.id,auth.uid())
$$;
revoke all on function public.my_invoice_versions() from public,anon;
grant execute on function public.my_invoice_versions() to authenticated;

create or replace function public.set_invoice_version_visibility(p_version_id uuid,p_visible boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v public.invoice_versions;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以设置账单版本公开状态';end if;
  if p_visible is null then raise exception '请选择是否向家长公开';end if;
  select * into v from public.invoice_versions where id=p_version_id for update;
  if not found then raise exception '找不到这个账单版本';end if;
  if v.is_published is distinct from p_visible then
    update public.invoice_versions set is_published=p_visible,published_at=case when p_visible then clock_timestamp() else null end,published_by=auth.uid() where id=v.id returning * into v;
    insert into public.invoice_publication_events(version_id,is_published,changed_by) values(v.id,p_visible,auth.uid());
  end if;
  return jsonb_build_object('id',v.id,'isPublished',v.is_published,'publishedAt',v.published_at);
end $$;
revoke all on function public.set_invoice_version_visibility(uuid,boolean) from public,anon;
grant execute on function public.set_invoice_version_visibility(uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;

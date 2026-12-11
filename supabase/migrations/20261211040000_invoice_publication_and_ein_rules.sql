begin;
-- Document identity is separate from the mutable receipt ledger. Restoring a
-- payment document must not create another invoice or rewrite a frozen PDF.
alter table public.invoices add column current_version_id uuid references public.invoice_versions(id) on delete set null;
alter table public.invoices add column version_state_hash text;
alter table public.invoices add column version_state_revision integer;
alter table public.invoice_edit_history add column source_version_id uuid references public.invoice_versions(id) on delete cascade;

create or replace function public.invoice_commercial_document(doc jsonb)
returns jsonb language sql immutable set search_path=public as $$
 select (doc-'revision'-'paid'-'status') || jsonb_build_object('items',coalesce((select jsonb_agg(x order by n)
 from jsonb_array_elements(doc->'items') with ordinality a(x,n) where not coalesce((x->'source'->>'excluded')::boolean,false)),'[]'))
$$;
revoke all on function public.invoice_commercial_document(jsonb) from public,anon,authenticated;

-- Internal only. Use the same validation and source-item preservation as the
-- invoice editor. Courses, applications, charge claims and receipts are untouched.
create or replace function public.restore_invoice_document(p_version uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v public.invoice_versions;i public.invoices;rows jsonb;r jsonb;result jsonb;request uuid:=gen_random_uuid();
begin
 select x.* into i from public.invoices x join public.invoice_versions z on z.invoice_id=x.id where z.id=p_version for update of x;
 select * into v from public.invoice_versions where id=p_version;
 if not found or v.deleted_at is not null then raise exception '找不到账单版本';end if;
 if i.stripe_checkout_session_id is not null then raise exception '请先取消进行中的银行卡结账，再切换付款版本';end if;
 if round((v.document->>'credit')::numeric*100)::integer<>i.credit_cents then raise exception '此版本的抵扣金额已变更，请先核对抵扣记录';end if;
 if v.total_cents<i.paid_cents then raise exception '所选账单金额不能低于已收款；请先处理退款';end if;
 if public.invoice_commercial_document(v.document) is distinct from public.invoice_commercial_document(public.invoice_version_document(i.id)) then
   select jsonb_agg(jsonb_build_object('id',x->>'id','description',x->>'description','billing_period',x->>'billingPeriod',
     'amount_cents',round((x->>'amount')::numeric*100)::integer,'excluded',coalesce((x->'source'->>'excluded')::boolean,false)) order by n)
     into rows from jsonb_array_elements(v.document->'items') with ordinality a(x,n);
   for r in select jsonb_build_object('id',x.id,'description',x.description,'billing_period',x.billing_period,'amount_cents',0,'excluded',true)
     from public.invoice_items x where x.invoice_id=i.id and not exists(select 1 from jsonb_array_elements(rows) a where (a->>'id')::uuid=x.id)
   loop rows:=rows||jsonb_build_array(r);end loop;
   result:=public.revise_school_invoice(i.id,i.revision,rows,v.document->>'item',(v.document->>'due')::date,
     v.document->>'billingNotes',coalesce((v.document->'snapshot'->>'show_ein')::boolean,false),request);
   update public.invoice_edit_history set source_version_id=v.id where request_id=request;
   update public.invoices set billing_snapshot=billing_snapshot||(v.document->'snapshot') where id=i.id;
 end if;
 update public.invoices set current_version_id=v.id,version_state_hash=md5(public.invoice_version_document(i.id)::text),version_state_revision=revision where id=i.id;
end $$;
revoke all on function public.restore_invoice_document(uuid) from public,anon,authenticated,service_role;

create or replace function public.invalidate_invoice_payment_version()
returns trigger language plpgsql set search_path=public as $$begin
 -- The deferred snapshot trigger atomically decides ordinary replacement vs
 -- EIN reference copy. Keep the previous choice until that decision is made.
 if new.status in ('void','draft') then new.payment_version_id:=null;end if;
 return new;
end $$;

create or replace function public.invoice_has_current_publication(p_invoice uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.invoices i join public.invoice_versions v on v.id=i.payment_version_id and v.invoice_id=i.id
 where i.id=p_invoice and v.is_published and v.deleted_at is null
 and public.invoice_commercial_document(v.document)=public.invoice_commercial_document(public.invoice_version_document(i.id)))
$$;

create or replace function public.set_invoice_payment_version(p_version_id uuid,p_enabled boolean default true)
returns jsonb language plpgsql security definer set search_path=public as $$
declare i public.invoices;v public.invoice_versions;
begin
 if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以指定付款版本';end if;
 select x.* into i from public.invoices x join public.invoice_versions z on z.invoice_id=x.id where z.id=p_version_id for update of x;
 select * into v from public.invoice_versions where id=p_version_id for update;
 if not found or v.deleted_at is not null then raise exception '找不到账单版本';end if;
 if p_enabled is null then raise exception '请选择是否用于付款';end if;
 if i.stripe_checkout_session_id is not null then raise exception '请先取消进行中的银行卡结账，再切换付款版本';end if;
 if p_enabled then
   if not v.is_published or i.status in ('draft','void') then raise exception '请先公开有效的账单版本，再设为付款版本';end if;
   perform public.restore_invoice_document(v.id);
   update public.invoices set payment_version_id=v.id where id=i.id;
 else update public.invoices set payment_version_id=null where id=i.id and payment_version_id=v.id;
 end if;
 return jsonb_build_object('invoiceId',i.id,'paymentVersionId',case when p_enabled then v.id else null end);
end $$;

create or replace function public.capture_invoice_version(p_invoice uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare i public.invoices;doc jsonb;h text;vid uuid;num integer;m date;camp boolean;actor uuid;oldv public.invoice_versions;edit boolean;other public.invoice_versions;
begin
 select * into i from public.invoices where id=p_invoice for update;
 if not found then return null;end if;
 doc:=public.invoice_version_document(i.id);h:=md5(doc::text);
 if i.version_state_hash=h and i.current_version_id is not null then return i.current_version_id;end if;
 select * into oldv from public.invoice_versions where id=i.current_version_id;
 edit:=i.current_version_id is null or i.version_state_revision is distinct from i.revision;
 select id into vid from public.invoice_versions where invoice_id=i.id and fingerprint=h;
 if found then
   update public.invoices set current_version_id=vid,version_state_hash=h,version_state_revision=revision where id=i.id;
   return vid;
 end if;
 select coalesce(max(version_number),0)+1 into num from public.invoice_versions where invoice_id=i.id;
 m:=coalesce(oldv.billing_month,case when i.invoice_number ~ '^GGA-[0-9]{6,}-[0-9]{6}(-C[0-9]+)?$' then to_date(split_part(i.invoice_number,'-',3)||'01','YYYYMMDD') end,
   case when i.period_key ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then (i.period_key||'-01')::date end);
 camp:=public.invoice_is_camp(i.id);
 insert into public.invoice_versions(invoice_id,version_number,fingerprint,document,total_cents,payment_status,student_id,billing_month,is_camp)
 values(i.id,num,h,doc,i.total_cents,i.status,i.student_id,m,camp) returning id into vid;
 update public.invoices set current_version_id=vid,version_state_hash=h,version_state_revision=revision where id=i.id;
 if edit and current_setting('glimmer.invoice_migration',true) is distinct from '1' and i.status not in ('void','draft') and m is not null and i.student_id is not null then
   actor:=coalesce(auth.uid(),(select id from public.profiles where role='admin' order by id limit 1));
   perform pg_advisory_xact_lock(hashtextextended(i.student_id::text||':'||m::text,0));
   if not camp and exists(select 1 from public.invoice_versions where student_id=i.student_id and billing_month=m and is_published and not is_camp and deleted_at is null and invoice_id<>i.id) then
     raise exception '此学生本月已有另一份有效账单，请先取消公开';
   end if;
   -- A modified EIN document is an additional reference copy. Preserve the
   -- previous live charge and payment/publication selections exactly.
   if oldv.id is not null and coalesce((doc->'snapshot'->>'show_ein')::boolean,false) then
     perform public.restore_invoice_document(oldv.id);
     update public.invoices set payment_version_id=i.payment_version_id where id=i.id;
   else
     for other in select * from public.invoice_versions where invoice_id=i.id and is_published and id<>vid loop
       update public.invoice_versions set is_published=false,published_at=null,published_by=actor where id=other.id;
       insert into public.invoice_publication_events(version_id,is_published,changed_by,billing_month,action) values(other.id,false,actor,other.billing_month,'automatic_replacement');
     end loop;
     update public.invoices set payment_version_id=vid where id=i.id;
   end if;
   update public.invoice_versions set is_published=true,published_at=clock_timestamp(),published_by=actor,first_published_at=clock_timestamp() where id=vid;
   insert into public.invoice_publication_events(version_id,is_published,changed_by,billing_month,action) values(vid,true,actor,m,'automatic_publication');
 end if;
 return vid;
end $$;

-- Initialize pointers only: deployment never changes existing selections,
-- publication flags, amounts, historical PDFs, or receipts.
select set_config('glimmer.invoice_migration','1',true);
do $$declare i public.invoices;v uuid;h text;begin
 for i in select * from public.invoices order by id for update loop
   h:=md5(public.invoice_version_document(i.id)::text);
   select id into v from public.invoice_versions where invoice_id=i.id and fingerprint=h;
   if v is not null then update public.invoices set current_version_id=v,version_state_hash=h,version_state_revision=revision where id=i.id;end if;
 end loop;
end $$;

create or replace function public.delete_invalid_invoice_version(p_version_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v public.invoice_versions;i public.invoices;
begin
 if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以删除无效账单版本';end if;
 select x.* into i from public.invoices x join public.invoice_versions z on z.invoice_id=x.id where z.id=p_version_id for update of x;
 select * into v from public.invoice_versions where id=p_version_id for update;
 if not found then return;end if;
 if v.is_published then raise exception '请先取消公开，再删除无效版本';end if;
 if v.id=i.current_version_id or v.id=i.payment_version_id then raise exception '当前使用的版本不能删除，请先切换账单';end if;
 if not exists(select 1 from public.invoice_versions where invoice_id=v.invoice_id and version_number>v.version_number and deleted_at is null) then raise exception '当前最新版本不能删除，请先修改账单生成新版本';end if;
 delete from public.invoice_edit_history where invoice_id=i.id and (before_snapshot->'invoice'->>'current_version_id'=v.id::text or after_snapshot->'invoice'->>'current_version_id'=v.id::text);
 perform public.purge_invoice_version_data(v.id);
end $$;
notify pgrst,'reload schema';
commit;

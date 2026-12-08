begin;
alter table public.invoices add column if not exists revision integer not null default 1;
alter table public.invoices add column if not exists email_draft_created_at timestamptz;
alter table public.invoices add column if not exists last_draft_revision integer;
alter table public.invoice_gmail_drafts add column if not exists invoice_revision integer not null default 1;

create table if not exists public.invoice_edit_history(
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id),
  revision integer not null,
  request_id uuid not null unique,
  before_snapshot jsonb not null,
  after_snapshot jsonb not null,
  edited_by uuid not null references auth.users(id),
  edited_at timestamptz not null default now(),
  unique(invoice_id,revision)
);
alter table public.invoice_edit_history enable row level security;
revoke all on public.invoice_edit_history from public,anon,authenticated;
grant select on public.invoice_edit_history to authenticated;
grant all on public.invoice_edit_history to service_role;
drop policy if exists "admins read invoice edit history" on public.invoice_edit_history;
create policy "admins read invoice edit history" on public.invoice_edit_history for select to authenticated using(public.is_admin());

create or replace function public.mark_invoice_gmail_draft_ready()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='ready' then
    update public.invoices set email_draft_created_at=coalesce(email_draft_created_at,new.created_at),
      last_draft_revision=greatest(coalesce(last_draft_revision,0),new.invoice_revision)
      where id=new.invoice_id;
  end if;
  return new;
end $$;
revoke all on function public.mark_invoice_gmail_draft_ready() from public,anon,authenticated;
drop trigger if exists mark_invoice_gmail_draft_ready on public.invoice_gmail_drafts;
create trigger mark_invoice_gmail_draft_ready after insert or update of status on public.invoice_gmail_drafts for each row execute function public.mark_invoice_gmail_draft_ready();
update public.invoices i set email_draft_created_at=d.first_created,last_draft_revision=d.last_revision
  from(select invoice_id,min(created_at) first_created,max(invoice_revision) last_revision from public.invoice_gmail_drafts where status='ready' group by invoice_id) d
  where i.id=d.invoice_id and i.email_draft_created_at is null;

create or replace function public.revise_school_invoice(
  p_invoice_id uuid,p_expected_revision integer,p_rows jsonb,p_label text,p_due_on date,p_notes text,p_show_ein boolean,p_request_id uuid
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare i public.invoices;old_item public.invoice_items;r jsonb;rid uuid;v_total bigint:=0;v_amount integer;v_excluded boolean;
  v_before jsonb;v_after jsonb;v_source jsonb;v_school jsonb;v_lines jsonb:='[]';v_item_snapshot jsonb;v_previous uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以编辑账单';end if;
  if p_request_id is null then raise exception '缺少账单保存标识，请重新打开';end if;
  select * into i from public.invoices where id=p_invoice_id for update;
  if not found then raise exception '找不到这张账单';end if;
  select invoice_id into v_previous from public.invoice_edit_history where request_id=p_request_id;
  if found then
    if v_previous<>i.id then raise exception '保存标识不匹配';end if;
    return to_jsonb(i);
  end if;
  if i.status in ('draft','void') then raise exception '此账单当前不能编辑';end if;
  if i.stripe_checkout_session_id is not null then raise exception '请先取消进行中的银行卡结账，再修改账单';end if;
  if p_expected_revision is distinct from i.revision then raise exception '账单已被其他管理员修改，请重新打开后编辑';end if;
  if p_label is null or length(trim(p_label)) not between 1 and 300 then raise exception '请填写不超过 300 字符的账单说明';end if;
  if length(coalesce(p_notes,''))>2000 or coalesce(p_notes,'') ~ '[一-鿿㐀-䶿]' then raise exception '账单备注请使用英文，最多 2000 字符';end if;
  if p_rows is null or jsonb_typeof(p_rows)<>'array' then raise exception '账单明细格式错误';end if;
  if jsonb_array_length(p_rows) not between 1 and 400 then raise exception '账单明细最多 400 项';end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if jsonb_typeof(r)<>'object' then raise exception '账单明细格式错误';end if;
    if not(r ?& array['id','description','billing_period','amount_cents','excluded']) or exists(select 1 from jsonb_object_keys(r) k where k not in ('id','description','billing_period','amount_cents','excluded')) then raise exception '账单明细格式错误';end if;
    if jsonb_typeof(r->'id')<>'string' or (r->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception '账单项目标识无效';end if;
    if jsonb_typeof(r->'description')<>'string' or length(trim(r->>'description')) not between 1 and 500 or (r->>'description') ~ '[一-鿿㐀-䶿]' then raise exception '请填写不超过 500 字符的英文项目名称';end if;
    if jsonb_typeof(r->'billing_period')<>'string' or length(trim(r->>'billing_period')) not between 1 and 80 or (r->>'billing_period') ~ '[一-鿿㐀-䶿]' then raise exception '请填写不超过 80 字符的英文账期';end if;
    if jsonb_typeof(r->'amount_cents')<>'number' or (r->>'amount_cents') !~ '^[0-9]+$' or (r->>'amount_cents')::numeric>2147483647 then raise exception '金额须为非负整数美分';end if;
    if jsonb_typeof(r->'excluded')<>'boolean' then raise exception '项目移除标记无效';end if;
    if not(r->>'excluded')::boolean then v_total:=v_total+(r->>'amount_cents')::integer;end if;
    if exists(select 1 from public.invoice_items x where x.id=(r->>'id')::uuid and x.invoice_id<>i.id) then raise exception '不能修改其他账单的收费项目';end if;
  end loop;
  if (select count(distinct lower(x->>'id')) from jsonb_array_elements(p_rows) x)<>jsonb_array_length(p_rows) then raise exception '账单项目不能重复';end if;
  if exists(select 1 from public.invoice_items x where x.invoice_id=i.id and not exists(select 1 from jsonb_array_elements(p_rows) as submitted(value) where (submitted.value->>'id')::uuid=x.id)) then raise exception '现有收费项目不能直接删除，请使用移除功能保留记录';end if;
  if not exists(select 1 from jsonb_array_elements(p_rows) x where not(x->>'excluded')::boolean) then raise exception '至少保留一项收费项目，金额可以为 0';end if;
  if v_total>2147483647 then raise exception '账单总额超出允许范围';end if;
  if v_total<i.paid_cents+i.credit_cents then raise exception '新总额不能低于已收款及已抵扣金额；请先另行处理退款或抵扣';end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.id),'[]') into v_item_snapshot from public.invoice_items x where x.invoice_id=i.id;
  v_before:=jsonb_build_object('invoice',to_jsonb(i),'items',v_item_snapshot);
  for r in select * from jsonb_array_elements(p_rows) loop
    rid:=(r->>'id')::uuid;v_excluded:=(r->>'excluded')::boolean;v_amount:=case when v_excluded then 0 else (r->>'amount_cents')::integer end;
    select * into old_item from public.invoice_items where id=rid and invoice_id=i.id;
    if found then
      v_source:=jsonb_build_object('original_description',old_item.description,'original_amount_cents',old_item.amount_cents)||old_item.source_snapshot;
    else
      v_source:=jsonb_build_object('key','custom:'||rid::text,'source_kind','custom','source_id',rid,'component','custom','period_key','one-time',
        'original_description',trim(r->>'description'),'original_amount_cents',(r->>'amount_cents')::integer,'added_by',auth.uid(),'added_at',clock_timestamp());
    end if;
    v_source:=v_source||jsonb_build_object('description',trim(r->>'description'),'amount_cents',v_amount,'billing_period',trim(r->>'billing_period'),
      'retained_amount_cents',(r->>'amount_cents')::integer,'excluded',v_excluded,'edited_by',auth.uid(),'edited_at',clock_timestamp());
    if v_excluded then v_source:=v_source||jsonb_build_object('excluded_by',auth.uid(),'excluded_at',clock_timestamp());end if;
    if old_item.id is not null then
      update public.invoice_items set description=trim(r->>'description'),billing_period=trim(r->>'billing_period'),amount_cents=v_amount,source_snapshot=v_source where id=rid;
    else
      insert into public.invoice_items(id,invoice_id,description,billing_period,amount_cents,source_snapshot) values(rid,i.id,trim(r->>'description'),trim(r->>'billing_period'),v_amount,v_source);
    end if;
    v_lines:=v_lines||jsonb_build_array(v_source);
  end loop;
  v_school:=coalesce(i.billing_snapshot->'school','{}')-'ein';
  if coalesce(p_show_ein,false) then v_school:=v_school||jsonb_build_object('ein','42-4044860');end if;
  update public.invoices set label=trim(p_label),base_amount_cents=v_total::integer,total_cents=(v_total-credit_cents)::integer,due_on=p_due_on,billing_notes=coalesce(p_notes,''),
    status=case when v_total-credit_cents=paid_cents then 'paid'::public.invoice_status when paid_cents>0 then 'partial'::public.invoice_status else 'unpaid'::public.invoice_status end,
    billing_snapshot=billing_snapshot||jsonb_build_object('lines',v_lines,'school',v_school,'show_ein',coalesce(p_show_ein,false)),revision=revision+1,updated_at=clock_timestamp()
    where id=i.id returning * into i;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.id),'[]') into v_item_snapshot from public.invoice_items x where x.invoice_id=i.id;
  v_after:=jsonb_build_object('invoice',to_jsonb(i),'items',v_item_snapshot);
  insert into public.invoice_edit_history(invoice_id,revision,request_id,before_snapshot,after_snapshot,edited_by) values(i.id,i.revision,p_request_id,v_before,v_after,auth.uid());
  return to_jsonb(i);
end $$;
revoke all on function public.revise_school_invoice(uuid,integer,jsonb,text,date,text,boolean,uuid) from public,anon;
grant execute on function public.revise_school_invoice(uuid,integer,jsonb,text,date,text,boolean,uuid) to authenticated;
notify pgrst,'reload schema';
commit;

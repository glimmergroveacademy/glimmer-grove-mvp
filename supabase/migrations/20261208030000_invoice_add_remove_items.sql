begin;
create or replace function public.create_itemized_invoice(
  p_student_id uuid,p_term_id uuid,p_application_ids uuid[],p_transport_ids uuid[],p_plan text,p_month text,
  p_expected_token text,p_adjustments jsonb,p_due_on date,p_generation_key uuid,p_notes text default '',p_show_ein boolean default false,p_excluded_keys text[] default '{}',p_extra_lines jsonb default '[]'
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare draft jsonb;line jsonb;v_lines jsonb:='[]';entry record;v_invoice uuid:=gen_random_uuid();existing public.invoices;
  total bigint:=0;amount integer;v_change jsonb;v_description text;v_extra jsonb;v_excluded boolean;v_prefix text;v_sequence integer;v_number text;v_owner uuid;v_today date:=(clock_timestamp() at time zone 'America/Chicago')::date;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以生成合并账单';end if;
  if p_generation_key is null then raise exception '缺少账单确认标识，请重新预览';end if;
  select parent_id into v_owner from public.students where id=p_student_id and deleted_at is null for update;
  if not found then raise exception '找不到生效的学生档案';end if;
  select * into existing from public.invoices where generation_key=p_generation_key;
  if found then
    if existing.student_id<>p_student_id or existing.term_id<>p_term_id then raise exception '账单确认标识不匹配';end if;
    return jsonb_build_object('invoice_id',existing.id,'invoice_number',existing.invoice_number,'created',false);
  end if;
  perform 1 from public.applications where id=any(p_application_ids) order by id for update;
  perform 1 from public.transport_requests where id=any(p_transport_ids) order by id for update;
  perform 1 from public.courses where id in(select course_id from public.application_course_choices where application_id=any(p_application_ids)) order by id for share;
  draft:=public.preview_combined_invoice(p_student_id,p_term_id,p_application_ids,p_transport_ids,p_plan,p_month);
  if p_expected_token is distinct from draft->>'preview_token' then raise exception '费用或学生资料已变更，请重新预览后确认';end if;
  if p_adjustments is null or jsonb_typeof(p_adjustments)<>'object' then raise exception '账单调整格式错误';end if;
  if length(coalesce(p_notes,''))>2000 then raise exception '账单备注不能超过 2000 字';end if;
  if coalesce(p_notes,'') ~ '[一-鿿㐀-䶿]' then raise exception '账单备注请使用英文填写';end if;
  for entry in select * from jsonb_each(p_adjustments) loop
    if not exists(select 1 from jsonb_array_elements(draft->'lines') x where x->>'key'=entry.key) then raise exception '只能调整当前账单中的收费项目';end if;
    if jsonb_typeof(entry.value)='number' then v_change:=jsonb_build_object('amount_cents',entry.value);
    elsif jsonb_typeof(entry.value)='object' then
      if not exists(select 1 from jsonb_object_keys(entry.value)) or exists(select 1 from jsonb_object_keys(entry.value) k where k not in ('amount_cents','description')) then raise exception '账单调整格式错误';end if;
      v_change:=entry.value;
    else raise exception '账单调整格式错误';end if;
    if v_change ? 'amount_cents' then
      if jsonb_typeof(v_change->'amount_cents')<>'number' or (v_change->>'amount_cents') !~ '^[0-9]+$' or (v_change->>'amount_cents')::numeric>2147483647 then raise exception '金额须为非负整数美分';end if;
    end if;
    if v_change ? 'description' then
      if jsonb_typeof(v_change->'description')<>'string' or length(trim(v_change->>'description')) not between 1 and 500 then raise exception '请填写不超过 500 字符的英文账单项目名称';end if;
      if (v_change->>'description') ~ '[一-鿿㐀-䶿]' then raise exception '账单项目名称请使用英文填写';end if;
    end if;
  end loop;
  if p_excluded_keys is null or cardinality(p_excluded_keys)>300 or (select count(distinct x) from unnest(p_excluded_keys) x)<>cardinality(p_excluded_keys)
    or exists(select 1 from unnest(p_excluded_keys) x where x is null or not exists(select 1 from jsonb_array_elements(draft->'lines') l where l->>'key'=x)) then raise exception '移除的收费项目无效，请重新预览';end if;
  if p_extra_lines is null or jsonb_typeof(p_extra_lines)<>'array' then raise exception '新增收费项目格式错误';end if;
  if jsonb_array_length(p_extra_lines)>100 then raise exception '新增收费项目最多 100 项';end if;
  for v_extra in select * from jsonb_array_elements(p_extra_lines) loop
    if jsonb_typeof(v_extra)<>'object' then raise exception '新增收费项目格式错误';end if;
    if not (v_extra ?& array['id','description','billing_period','amount_cents']) or exists(select 1 from jsonb_object_keys(v_extra) k where k not in ('id','description','billing_period','amount_cents')) then raise exception '新增收费项目格式错误';end if;
    if jsonb_typeof(v_extra->'id')<>'string' or (v_extra->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception '新增收费项目标识无效';end if;
    if jsonb_typeof(v_extra->'description')<>'string' or length(trim(v_extra->>'description')) not between 1 and 500 or (v_extra->>'description') ~ '[一-鿿㐀-䶿]' then raise exception '请填写不超过 500 字符的英文项目名称';end if;
    if jsonb_typeof(v_extra->'billing_period')<>'string' or length(trim(v_extra->>'billing_period')) not between 1 and 80 or (v_extra->>'billing_period') ~ '[一-鿿㐀-䶿]' then raise exception '请填写不超过 80 字符的英文账期';end if;
    if jsonb_typeof(v_extra->'amount_cents')<>'number' or (v_extra->>'amount_cents') !~ '^[0-9]+$' or (v_extra->>'amount_cents')::numeric>2147483647 then raise exception '金额须为非负整数美分';end if;
  end loop;
  if (select count(distinct lower(x->>'id')) from jsonb_array_elements(p_extra_lines) x)<>jsonb_array_length(p_extra_lines) then raise exception '新增收费项目不能重复';end if;
  for line in select * from jsonb_array_elements(draft->'lines') loop
    v_change:=p_adjustments->(line->>'key');
    if jsonb_typeof(v_change)='number' then amount:=(v_change::text)::integer;
    else amount:=coalesce((v_change->>'amount_cents')::integer,(line->>'amount_cents')::integer);end if;
    v_description:=coalesce(trim(v_change->>'description'),line->>'description');
    if amount<0 then raise exception '金额不能为负数';end if;
    v_excluded:=(line->>'key')=any(p_excluded_keys);
    line:=line||jsonb_build_object('retained_amount_cents',amount);
    if v_excluded then amount:=0;end if;
    total:=total+amount;line:=line||jsonb_build_object('amount_cents',amount,'description',v_description,'excluded',v_excluded);
    if v_excluded then line:=line||jsonb_build_object('excluded_by',auth.uid(),'excluded_at',clock_timestamp());end if;
    v_lines:=v_lines||jsonb_build_array(line);
    if exists(select 1 from public.invoice_charge_claims where source_kind=line->>'source_kind' and source_id=(line->>'source_id')::uuid and component=line->>'component' and period_key=line->>'period_key') then raise exception '账单项目已被开票，请刷新后查看';end if;
  end loop;
  for v_extra in select * from jsonb_array_elements(p_extra_lines) loop
    amount:=(v_extra->>'amount_cents')::integer;total:=total+amount;
    line:=jsonb_build_object('key','custom:'||lower(v_extra->>'id'),'source_kind','custom','source_id',lower(v_extra->>'id'),'component','custom','period_key','one-time',
      'description',trim(v_extra->>'description'),'original_description',trim(v_extra->>'description'),'amount_cents',amount,'original_amount_cents',amount,
      'billing_period',trim(v_extra->>'billing_period'),'editable',true,'excluded',false,'added_by',auth.uid(),'added_at',clock_timestamp());
    v_lines:=v_lines||jsonb_build_array(line);
  end loop;
  if not exists(select 1 from jsonb_array_elements(v_lines) x where not (x->>'excluded')::boolean) then raise exception '至少保留一项收费项目，金额可以为 0';end if;
  if total>2147483647 then raise exception '账单总额超出允许范围';end if;
  v_prefix:=(draft->'term'->>'year')||case lower(draft->'term'->>'season') when 'spring' then 'S' when 'summer' then 'U' when 'fall' then 'F' when 'winter' then 'W' else 'T' end;
  insert into public.invoice_number_counters values(v_prefix,1) on conflict(prefix) do update set last_value=invoice_number_counters.last_value+1 returning last_value into v_sequence;
  v_number:=v_prefix||lpad(v_sequence::text,greatest(4,length(v_sequence::text)),'0');
  insert into public.invoices(id,parent_id,student_id,term_id,application_id,transport_request_id,invoice_category,item_key,invoice_type,period_key,
    label,base_amount_cents,total_cents,status,due_on,payment_opened_at,invoice_number,generation_key,issued_on,billing_snapshot,billing_notes)
  values(v_invoice,v_owner,p_student_id,p_term_id,p_application_ids[1],p_transport_ids[1],case when coalesce(cardinality(p_application_ids),0)>0 then 'course'::public.invoice_category else 'bus'::public.invoice_category end,
    'combined:'||v_invoice::text,case when exists(select 1 from jsonb_array_elements(v_lines) x where x->>'period_key'=p_month) then 'monthly'::public.invoice_type else 'semester'::public.invoice_type end,
    coalesce(p_month,'full-semester'),'合并账单',total::integer,total::integer,case when total=0 then 'paid'::public.invoice_status else 'unpaid'::public.invoice_status end,
    coalesce(p_due_on,v_today+7),clock_timestamp(),v_number,p_generation_key,v_today,
    draft||jsonb_build_object('lines',v_lines,'show_ein',coalesce(p_show_ein,false),'school',jsonb_build_object('name','Glimmer Grove Academy','address','17251 Great Oaks Dr, Unit C, Round Rock, TX 78681','phone','512-200-5002','zelle','glimmergroveacademy@gmail.com')||case when coalesce(p_show_ein,false) then jsonb_build_object('ein','42-4044860') else '{}'::jsonb end),coalesce(p_notes,''));
  for line in select * from jsonb_array_elements(v_lines) loop
    if line->>'source_kind'<>'custom' then insert into public.invoice_charge_claims values(line->>'source_kind',(line->>'source_id')::uuid,line->>'component',line->>'period_key',v_invoice);end if;
    insert into public.invoice_items(invoice_id,description,amount_cents,application_id,transport_request_id,billing_period,source_snapshot)
      values(v_invoice,line->>'description',(line->>'amount_cents')::integer,
        case when line->>'source_kind'='application' then (line->>'source_id')::uuid end,
        case when line->>'source_kind'='transport' then (line->>'source_id')::uuid end,line->>'billing_period',line);
  end loop;
  update public.applications set status='payment_open',payment_opened_at=clock_timestamp(),updated_at=clock_timestamp() where id=any(p_application_ids);
  return jsonb_build_object('invoice_id',v_invoice,'invoice_number',v_number,'created',true);
end $$;
revoke all on function public.create_itemized_invoice(uuid,uuid,uuid[],uuid[],text,text,text,jsonb,date,uuid,text,boolean,text[],jsonb) from public,anon;
grant execute on function public.create_itemized_invoice(uuid,uuid,uuid[],uuid[],text,text,text,jsonb,date,uuid,text,boolean,text[],jsonb) to authenticated;
-- Existing clients keep their original behavior. Removed source charges remain
-- zero-value audit rows, preserving enrollment/payment links and fee claims.
create or replace function public.create_customized_invoice(
  p_student_id uuid,p_term_id uuid,p_application_ids uuid[],p_transport_ids uuid[],p_plan text,p_month text,
  p_expected_token text,p_adjustments jsonb,p_due_on date,p_generation_key uuid,p_notes text default '',p_show_ein boolean default false
)
returns jsonb language sql security definer set search_path=public as $$
  select public.create_itemized_invoice(p_student_id,p_term_id,p_application_ids,p_transport_ids,p_plan,p_month,p_expected_token,p_adjustments,p_due_on,p_generation_key,p_notes,p_show_ein,'{}','[]')
$$;
notify pgrst,'reload schema';
commit;

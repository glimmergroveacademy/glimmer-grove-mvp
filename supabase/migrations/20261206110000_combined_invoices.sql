begin;
alter table public.invoices add column if not exists invoice_number text unique;
alter table public.invoices add column if not exists generation_key uuid unique;
alter table public.invoices add column if not exists issued_on date;
alter table public.invoices add column if not exists billing_snapshot jsonb not null default '{}'::jsonb;
alter table public.invoices add column if not exists billing_notes text not null default '';
alter table public.invoice_items add column if not exists application_id uuid references public.applications(id) on delete restrict;
alter table public.invoice_items add column if not exists transport_request_id uuid references public.transport_requests(id) on delete restrict;
alter table public.invoice_items add column if not exists billing_period text not null default '';
alter table public.invoice_items add column if not exists source_snapshot jsonb not null default '{}'::jsonb;
alter table public.payments add column if not exists admin_request_id uuid unique;
create table if not exists public.invoice_number_counters(prefix text primary key,last_value integer not null);
create table if not exists public.invoice_charge_claims(
  source_kind text not null,source_id uuid not null,component text not null,period_key text not null,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  primary key(source_kind,source_id,component,period_key)
);
alter table public.invoice_number_counters enable row level security;
alter table public.invoice_charge_claims enable row level security;
revoke all on public.invoice_number_counters,public.invoice_charge_claims from public,anon,authenticated;

create or replace function public.invoice_draft_line(p_kind text,p_id uuid,p_component text,p_period text,p_description text,p_amount integer,p_editable boolean)
returns jsonb language sql immutable set search_path=public as $$
  select jsonb_build_object('key',p_kind||':'||p_id::text||':'||p_component||':'||p_period,
    'source_kind',p_kind,'source_id',p_id,'component',p_component,'period_key',p_period,
    'description',p_description,'amount_cents',p_amount,'original_amount_cents',p_amount,'editable',p_editable,
    'billing_period',case when p_kind='registration' then '一次性' when p_period like 'full-semester%' then '整学期' else p_period end)
$$;
revoke all on function public.invoice_draft_line(text,uuid,text,text,text,integer,boolean) from public,anon,authenticated;

create or replace function public.preview_combined_invoice(
  p_student_id uuid,p_term_id uuid,p_application_ids uuid[],p_transport_ids uuid[],p_plan text default 'preferred',p_month text default null
)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare s public.students;parent public.profiles;t public.terms;a public.applications;c public.courses;
  choice public.application_course_choices;b public.transport_requests;lines jsonb:='[]';draft jsonb;
  monthly integer;semester integer;amount integer;v_period text;v_month text;v_monthly boolean;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以预览合并账单';end if;
  if p_plan is null or p_plan not in ('preferred','monthly','semester') then raise exception '请选择正确的计费方式';end if;
  if coalesce(cardinality(p_application_ids),0)+coalesce(cardinality(p_transport_ids),0) not between 1 and 100 then raise exception '请选择要开账单的项目';end if;
  if (select count(distinct x) from unnest(p_application_ids) x)<>coalesce(cardinality(p_application_ids),0)
    or (select count(distinct x) from unnest(p_transport_ids) x)<>coalesce(cardinality(p_transport_ids),0) then raise exception '账单项目不能重复';end if;
  select * into s from public.students where id=p_student_id and deleted_at is null;
  if not found then raise exception '找不到生效的学生档案';end if;
  select * into parent from public.profiles where id=s.parent_id;
  select * into t from public.terms where id=p_term_id;
  if not found then raise exception '请选择账单所属学期';end if;
  v_month:=coalesce(p_month,to_char(coalesce(t.starts_on,current_date),'YYYY-MM'));
  if v_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then raise exception '账期须使用 YYYY-MM 格式';end if;
  if (t.starts_on is not null and v_month<to_char(t.starts_on,'YYYY-MM')) or (t.ends_on is not null and v_month>to_char(t.ends_on,'YYYY-MM')) then raise exception '月费账期必须在所选学期内';end if;
  if (select count(*) from public.applications where id=any(p_application_ids) and student_id=s.id and term_id=t.id and superseded_at is null and dropped_at is null and status in ('accepted','payment_open','invoiced'))<>coalesce(cardinality(p_application_ids),0) then
    raise exception '课程必须属于同一学生、同一学期，且已通过审核';end if;
  if (select count(*) from public.transport_requests where id=any(p_transport_ids) and student_id=s.id and term_id=t.id and superseded_at is null and status in ('approved','active'))<>coalesce(cardinality(p_transport_ids),0) then
    raise exception '校车必须属于同一学生、同一学期，且已预留座位';end if;
  for a in select * from public.applications where id=any(p_application_ids) order by id loop
    if exists(select 1 from public.invoices i where i.status<>'void' and (i.application_id=a.id or exists(select 1 from public.invoice_items x where x.invoice_id=i.id and x.application_id=a.id))) then raise exception '此课程申请已经生成账单，请刷新后查看';end if;
    if (select count(*) from public.application_course_choices where application_id=a.id)<>1 then raise exception '请先将历史合并申请拆分为单门课程';end if;
    select * into choice from public.application_course_choices where application_id=a.id;
    select * into c from public.courses where id=choice.course_id and term_id=t.id and deleted_at is null and status<>'deleted';
    if not found then raise exception '账单包含已删除或学期不匹配的课程';end if;
    monthly:=case when c.semester_tuition_cents is not null then c.monthly_tuition_cents when c.category='中文' then c.tuition_cents else null end;
    semester:=coalesce(c.semester_tuition_cents,round(c.tuition_cents*case when c.category='中文' then t.billing_months else 1 end)::integer);
    v_monthly:=monthly is not null and (p_plan='monthly' or (p_plan='preferred' and a.parent_notes like '%按月支付%'));
    v_period:=case when v_monthly then v_month else 'full-semester' end;
    amount:=case when v_monthly then coalesce(c.first_month_tuition_cents,monthly) else semester end;
    lines:=lines||jsonb_build_array(public.invoice_draft_line('application',a.id,'tuition',v_period,
      c.title||case when v_monthly then ' 首期月费（每月 $'||to_char(monthly/100.0,'FM999999990.00')||'，学期 '||t.billing_months||' 个月）' else ' 学期学费' end,amount,v_monthly));
    if choice.include_book_fee and c.book_fee_cents>0 then
      lines:=lines||jsonb_build_array(public.invoice_draft_line('application',a.id,'book','full-semester',c.title||' 书本/材料费',c.book_fee_cents,false));
    end if;
  end loop;
  for b in select * from public.transport_requests where id=any(p_transport_ids) order by id loop
    if exists(select 1 from public.invoices i where i.student_id=s.id and i.term_id=t.id and i.status<>'void' and (
      i.transport_request_id=b.id or exists(select 1 from public.invoice_items x where x.invoice_id=i.id and (x.transport_request_id=b.id or
        (b.replaces_request_id is null and i.created_at>=b.created_at and strpos(lower(x.description),lower(b.school_name))>0 and x.description ~* '校车|接送|transport'))))) then
      raise exception '此校车申请已经生成账单，请刷新后查看';end if;
    if b.semester_fee_cents is null then raise exception '校车申请缺少费用快照，请先更新校车申请';end if;
    v_monthly:=b.monthly_fee_cents is not null and p_plan<>'semester';
    lines:=lines||jsonb_build_array(public.invoice_draft_line('transport',b.id,'transport',case when v_monthly then v_month else 'full-semester' end,
      b.school_name||case when v_monthly then ' 首期校车月费' else ' 学期校车费' end,
      case when v_monthly then b.monthly_fee_cents else b.semester_fee_cents end,v_monthly));
  end loop;
  if coalesce(cardinality(p_application_ids),0)>0 and not exists(select 1 from public.invoice_charge_claims where source_kind='registration' and source_id=s.id and period_key='full-semester:'||t.id::text)
    and not exists(select 1 from public.invoices i where i.student_id=s.id and i.term_id=t.id and i.status<>'void' and
      exists(select 1 from public.invoice_items x where x.invoice_id=i.id and x.description ~* '注册费|registration fee')) then
    lines:=jsonb_build_array(public.invoice_draft_line('registration',s.id,'registration','full-semester:'||t.id::text,'注册费',5000,true))||lines;
  end if;
  draft:=jsonb_build_object('student',jsonb_build_object('id',s.id,'name',s.full_name,'grade',s.grade),
    'parent',jsonb_build_object('id',parent.id,'name',parent.full_name,'email',parent.email,'phone',parent.phone),
    'term',jsonb_build_object('id',t.id,'name',t.name,'year',t.year,'season',t.season),'month',v_month,'plan',p_plan,'lines',lines);
  return draft||jsonb_build_object('preview_token',md5(draft::text));
end $$;

create or replace function public.create_combined_invoice(
  p_student_id uuid,p_term_id uuid,p_application_ids uuid[],p_transport_ids uuid[],p_plan text,p_month text,
  p_expected_token text,p_adjustments jsonb,p_due_on date,p_generation_key uuid,p_notes text default ''
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare draft jsonb;line jsonb;v_lines jsonb:='[]';entry record;v_invoice uuid:=gen_random_uuid();existing public.invoices;
  total bigint:=0;amount integer;v_prefix text;v_sequence integer;v_number text;v_owner uuid;v_today date:=(clock_timestamp() at time zone 'America/Chicago')::date;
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
  for entry in select * from jsonb_each(p_adjustments) loop
    if not exists(select 1 from jsonb_array_elements(draft->'lines') x where x->>'key'=entry.key and (x->>'editable')::boolean) then raise exception '只能调整首期月费和注册费';end if;
    if jsonb_typeof(entry.value)<>'number' or entry.value::text !~ '^[0-9]+$' or entry.value::numeric>2147483647 then raise exception '金额须为非负整数美分';end if;
  end loop;
  for line in select * from jsonb_array_elements(draft->'lines') loop
    amount:=coalesce((p_adjustments->>(line->>'key'))::integer,(line->>'amount_cents')::integer);
    if amount<0 then raise exception '金额不能为负数';end if;
    total:=total+amount;line:=line||jsonb_build_object('amount_cents',amount);v_lines:=v_lines||jsonb_build_array(line);
    if exists(select 1 from public.invoice_charge_claims where source_kind=line->>'source_kind' and source_id=(line->>'source_id')::uuid and component=line->>'component' and period_key=line->>'period_key') then raise exception '账单项目已被开票，请刷新后查看';end if;
  end loop;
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
    draft||jsonb_build_object('lines',v_lines,'school',jsonb_build_object('name','Glimmer Grove Academy','chinese_name','拾光中文学校','phone','512-200-5002','zelle','glimmergroveacademy@gmail.com')),coalesce(p_notes,''));
  for line in select * from jsonb_array_elements(v_lines) loop
    insert into public.invoice_charge_claims values(line->>'source_kind',(line->>'source_id')::uuid,line->>'component',line->>'period_key',v_invoice);
    insert into public.invoice_items(invoice_id,description,amount_cents,application_id,transport_request_id,billing_period,source_snapshot)
      values(v_invoice,line->>'description',(line->>'amount_cents')::integer,
        case when line->>'source_kind'='application' then (line->>'source_id')::uuid end,
        case when line->>'source_kind'='transport' then (line->>'source_id')::uuid end,line->>'billing_period',line);
  end loop;
  update public.applications set status='payment_open',payment_opened_at=clock_timestamp(),updated_at=clock_timestamp() where id=any(p_application_ids);
  return jsonb_build_object('invoice_id',v_invoice,'invoice_number',v_number,'created',true);
end $$;

create or replace function public.manage_combined_invoice_claims()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.generation_key is not null and old.status='void' and new.status<>'void' then raise exception '已作废的合并账单不能恢复，请重新生成账单';end if;
  if old.status<>'void' and new.status='void' then delete from public.invoice_charge_claims where invoice_id=new.id;end if;
  return new;
end $$;
drop trigger if exists manage_combined_invoice_claims on public.invoices;
create trigger manage_combined_invoice_claims before update of status on public.invoices for each row execute function public.manage_combined_invoice_claims();
revoke all on function public.manage_combined_invoice_claims() from public,anon,authenticated;
-- Serialize older clients with the new creator and stop a single-course invoice
-- from charging an application already included in a combined invoice.
create or replace function public.guard_legacy_invoice_duplicate()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  perform 1 from public.students where id=new.student_id for update;
  if new.generation_key is null and new.application_id is not null and exists(
    select 1 from public.invoices i where i.student_id=new.student_id and i.status<>'void' and i.generation_key is not null
      and (i.application_id=new.application_id or exists(select 1 from public.invoice_items x where x.invoice_id=i.id and x.application_id=new.application_id))
  ) then raise exception '此申请已经包含在合并账单中，请刷新后查看';end if;
  return new;
end $$;
drop trigger if exists guard_legacy_invoice_duplicate on public.invoices;
create trigger guard_legacy_invoice_duplicate before insert on public.invoices for each row execute function public.guard_legacy_invoice_duplicate();
revoke all on function public.guard_legacy_invoice_duplicate() from public,anon,authenticated;
create or replace function public.record_manual_invoice_payment(
  p_invoice_id uuid,p_amount_cents integer,p_provider text,p_reference text,p_note text,p_request_id uuid
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare i public.invoices;previous public.payments;v_amount integer;v_reference text;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以确认收款';end if;
  if p_request_id is null or p_provider is null or p_provider not in ('quickpay','zelle','manual') then raise exception '收款确认信息不完整';end if;
  select * into i from public.invoices where id=p_invoice_id for update;
  if not found then raise exception '找不到此账单';end if;
  select * into previous from public.payments where admin_request_id=p_request_id;
  if found then
    if previous.invoice_id<>i.id then raise exception '收款确认标识已用于其他账单';end if;
    return to_jsonb(i);
  end if;
  if i.status='void' then raise exception '已作废账单不能收款';end if;
  if i.status='paid' then return to_jsonb(i);end if;
  if i.status not in ('unpaid','partial') then raise exception '此账单尚未开放付款';end if;
  if i.stripe_checkout_session_id is not null then raise exception '请先取消进行中的银行卡结账，再确认人工收款';end if;
  v_amount:=coalesce(p_amount_cents,i.total_cents-i.paid_cents);
  if v_amount<=0 then raise exception '请输入有效收款金额';end if;
  v_reference:=coalesce(nullif(trim(p_reference),''),'manual:'||p_request_id::text);
  select * into previous from public.payments where invoice_id=i.id and provider=p_provider::public.payment_provider and reference=v_reference limit 1;
  if found then
    if previous.amount_cents<>v_amount then raise exception '此流水号已记录，金额不一致，请核对';end if;
    return to_jsonb(i);
  end if;
  if v_amount>i.total_cents-i.paid_cents then raise exception '账单余额已变更，请刷新后重新确认收款金额';end if;
  if length(v_reference)>200 or length(coalesce(p_note,''))>2000 then raise exception '收款流水号或备注过长';end if;
  insert into public.payments(invoice_id,provider,amount_cents,note,reference,received_at,confirmed_by,admin_request_id)
    values(i.id,p_provider::public.payment_provider,v_amount,coalesce(p_note,''),v_reference,clock_timestamp(),auth.uid(),p_request_id);
  update public.invoices set paid_cents=paid_cents+v_amount,
    status=case when paid_cents+v_amount>=total_cents then 'paid'::public.invoice_status else 'partial'::public.invoice_status end,
    updated_at=clock_timestamp() where id=i.id returning * into i;
  return to_jsonb(i);
end $$;
revoke all on function public.record_manual_invoice_payment(uuid,integer,text,text,text,uuid) from public,anon;
grant execute on function public.record_manual_invoice_payment(uuid,integer,text,text,text,uuid) to authenticated;
revoke all on function public.preview_combined_invoice(uuid,uuid,uuid[],uuid[],text,text),public.create_combined_invoice(uuid,uuid,uuid[],uuid[],text,text,text,jsonb,date,uuid,text) from public,anon;
grant execute on function public.preview_combined_invoice(uuid,uuid,uuid[],uuid[],text,text),public.create_combined_invoice(uuid,uuid,uuid[],uuid[],text,text,text,jsonb,date,uuid,text) to authenticated;
create or replace function public.finalize_course_enrollment(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.applications;v_student uuid;i public.invoices;choice record;existing public.enrollments;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以确认入班';end if;
  select student_id into v_student from public.applications where id=p_application_id;
  perform 1 from public.students where id=v_student and deleted_at is null for update;
  if not found then raise exception '找不到生效的学生档案';end if;
  select * into a from public.applications where id=p_application_id for update;
  if not found or a.superseded_at is not null or a.dropped_at is not null or a.status not in ('accepted','payment_open','invoiced','paid','enrolled') then
    raise exception '此申请无法确认入班，请刷新后重试';end if;
  if not exists(select 1 from public.application_course_choices where application_id=a.id) then raise exception '申请未选择课程';end if;
  select * into i from public.invoices where status<>'void' and (application_id=a.id or exists(select 1 from public.invoice_items x where x.invoice_id=invoices.id and x.application_id=a.id)) order by created_at desc,id desc limit 1 for share;
  if not found or (i.status<>'paid' and i.paid_cents<i.total_cents) then raise exception '账单尚未付清，不能确认入班';end if;
  for choice in select * from public.application_course_choices where application_id=a.id loop
    if exists(select 1 from public.courses where id=choice.course_id and (deleted_at is not null or status='deleted')) then raise exception '课程已删除，不能确认入班';end if;
    select * into existing from public.enrollments where student_id=a.student_id and course_id=choice.course_id and term_id=a.term_id and status='active' for update;
    if found then
      if existing.application_id is distinct from a.id then raise exception '此学生已有该课程的有效名额';end if;
    else
      insert into public.enrollments(application_id,student_id,course_id,term_id,include_book_fee,status)
        values(a.id,a.student_id,choice.course_id,a.term_id,choice.include_book_fee,'active');
    end if;
  end loop;
  update public.applications set status='enrolled',enrolled_at=coalesce(enrolled_at,clock_timestamp()),updated_at=clock_timestamp() where id=a.id;
  return jsonb_build_object('applicationId',a.id,'invoiceId',i.id);
end $$;
notify pgrst,'reload schema';
commit;

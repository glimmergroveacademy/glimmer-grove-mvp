begin;
-- Numbers on existing invoices and version documents remain unchanged.
-- Several published snapshots can belong to ONE invoice and payment account.
drop index if exists public.one_published_regular_invoice_per_student_month;
create index if not exists published_regular_invoice_student_month on public.invoice_versions(student_id,billing_month,invoice_id)
 where is_published and not is_camp and deleted_at is null;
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
      lines:=lines||jsonb_build_array(public.invoice_draft_line('application',a.id,'book','full-semester',c.title||' Books Fee',c.book_fee_cents,false));
    end if;
    if choice.include_material_fee and c.material_fee_cents>0 then
      lines:=lines||jsonb_build_array(public.invoice_draft_line('application',a.id,'material','full-semester',c.title||' Materials Fee',c.material_fee_cents,false));
    end if;
    if choice.include_clothing_fee and c.clothing_fee_cents>0 then
      lines:=lines||jsonb_build_array(public.invoice_draft_line('application',a.id,'clothing','full-semester',c.title||' Clothing Fee',c.clothing_fee_cents,false));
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
  draft:=jsonb_build_object('student',jsonb_build_object('id',s.id,'name',s.full_name,'grade',s.grade,'studentNumber',s.student_number),
    'parent',jsonb_build_object('id',parent.id,'name',parent.full_name,'email',parent.email,'phone',parent.phone),
    'term',jsonb_build_object('id',t.id,'name',t.name,'year',t.year,'season',t.season),'month',v_month,'plan',p_plan,'lines',lines);
  return draft||jsonb_build_object('preview_token',md5(draft::text));
end $$;
create or replace function public.create_itemized_invoice(
  p_student_id uuid,p_term_id uuid,p_application_ids uuid[],p_transport_ids uuid[],p_plan text,p_month text,
  p_expected_token text,p_adjustments jsonb,p_due_on date,p_generation_key uuid,p_notes text default '',p_show_ein boolean default false,p_excluded_keys text[] default '{}',p_extra_lines jsonb default '[]'
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare draft jsonb;line jsonb;v_lines jsonb:='[]';entry record;v_invoice uuid:=gen_random_uuid();existing public.invoices;
  total bigint:=0;amount integer;v_change jsonb;v_description text;v_extra jsonb;v_excluded boolean;v_prefix text;v_sequence integer;v_number text;v_owner uuid;v_camp boolean;v_today date:=(clock_timestamp() at time zone 'America/Chicago')::date;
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
  select student_number into strict v_prefix from public.students where id=p_student_id;
  v_prefix:=v_prefix||'-'||replace(draft->>'month','-','');
  v_camp:=coalesce(cardinality(p_application_ids),0)>0 and coalesce(cardinality(p_transport_ids),0)=0 and not exists(
    select 1 from public.application_course_choices x join public.courses c on c.id=x.course_id
    where x.application_id=any(p_application_ids) and lower(trim(c.category))<>'camp');
  if v_camp then
    v_prefix:=v_prefix||'-C';
    insert into public.invoice_number_counters values(v_prefix,1) on conflict(prefix) do update set last_value=invoice_number_counters.last_value+1 returning last_value into v_sequence;
    v_number:=v_prefix||lpad(v_sequence::text,greatest(2,length(v_sequence::text)),'0');
  else
    v_number:=v_prefix;
    if exists(select 1 from public.invoices where invoice_number=v_number) then
      raise exception '此学生本月已有账单，请在原账单中修改并生成新版本，避免重复开账';
    end if;
  end if;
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
  return jsonb_build_object('id',v.id,'isPublished',p_visible,'billingMonth',coalesce(m,v.billing_month));
end $$;
create or replace function public.my_invoice_versions()
returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'invoiceId',v.invoice_id,'versionNumber',v.version_number,'document',v.document,
    'billingMonth',v.billing_month,'isCamp',v.is_camp,'firstPublishedAt',v.first_published_at,'isPublished',true,'createdAt',v.created_at,'publishedAt',v.published_at,
    'payable',v.id=(select candidate.id from public.invoice_versions candidate where candidate.invoice_id=i.id and candidate.is_published and candidate.deleted_at is null and (candidate.document-'paid'-'status'-'credit'-'total')=(public.invoice_version_document(i.id)-'paid'-'status'-'credit'-'total') order by candidate.version_number desc limit 1) and i.status in ('unpaid','partial') and public.invoice_payment_access_for(i.id,auth.uid()) and (v.document-'paid'-'status'-'credit'-'total')=(public.invoice_version_document(i.id)-'paid'-'status'-'credit'-'total'),
    'currentBalance',case when (v.document-'paid'-'status'-'credit'-'total')=(public.invoice_version_document(i.id)-'paid'-'status'-'credit'-'total') then greatest(0,i.total_cents-i.paid_cents)/100.0 else null end)
    order by v.billing_month desc nulls last,v.created_at desc,v.version_number desc),'[]')
  from public.invoice_versions v join public.invoices i on i.id=v.invoice_id
  where auth.uid() is not null and v.is_published and v.deleted_at is null and public.invoice_access_for(i.id,auth.uid())
$$;
notify pgrst,'reload schema';
commit;

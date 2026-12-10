begin;
-- Preserve the former combined charge in book_fee_cents; do not guess a split or rewrite existing choices/invoices.
alter table public.courses add column if not exists book_fee_required boolean not null default false,
 add column if not exists material_fee_cents integer not null default 0 check(material_fee_cents>=0),
 add column if not exists material_fee_required boolean not null default false,
 add column if not exists clothing_fee_cents integer not null default 0 check(clothing_fee_cents>=0),
 add column if not exists clothing_fee_required boolean not null default false;
alter table public.application_course_choices alter column include_book_fee set default false,
 add column if not exists include_material_fee boolean not null default false,
 add column if not exists include_clothing_fee boolean not null default false;
create or replace function public.enforce_course_fee_selection() returns trigger language plpgsql security definer set search_path=public as $$
declare c public.courses;begin
 select * into strict c from public.courses where id=new.course_id for share;
 new.include_book_fee:=c.book_fee_cents>0 and (c.book_fee_required or coalesce(new.include_book_fee,false));
 new.include_material_fee:=c.material_fee_cents>0 and (c.material_fee_required or coalesce(new.include_material_fee,false));
 new.include_clothing_fee:=c.clothing_fee_cents>0 and (c.clothing_fee_required or coalesce(new.include_clothing_fee,false));
 return new;
end $$;
revoke all on function public.enforce_course_fee_selection() from public,anon,authenticated;
create trigger enforce_course_fee_selection before insert or update on public.application_course_choices for each row execute function public.enforce_course_fee_selection();
drop function public.submit_parent_course_application(uuid,uuid,text,boolean);
drop function public.admin_change_student_course(uuid,uuid,uuid,text,uuid,timestamptz,boolean,boolean);
create or replace function public.submit_parent_course_application(p_student_id uuid,p_course_id uuid,p_parent_note text default '',p_include_book_fee boolean default false,p_include_material_fee boolean default false,p_include_clothing_fee boolean default false)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_student public.students;v_course public.courses;v_application public.applications;v_id uuid;v_previous uuid;v_added boolean:=false;
begin
  if auth.uid() is null then raise exception '请先登录家长账号';end if;
  select * into v_student from public.students where id=p_student_id and deleted_at is null for update;
  if not found or not public.can_edit_student(p_student_id) then raise exception '当前权限不允许为此孩子申请课程';end if;
  select * into v_course from public.courses where id=p_course_id for share;
  if not found or v_course.deleted_at is not null or v_course.status<>'open' then raise exception '课程已关闭或删除，无法申请';end if;
  perform 1 from public.terms where id=v_course.term_id and status='active' and application_open for share;
  if not found then raise exception '学期已切换或报名已关闭，请刷新后重试';end if;
  if cardinality(v_course.eligible_grades)>0 and not (v_student.grade=any(v_course.eligible_grades)) then
    raise exception '这个孩子的年级不在课程适用范围内';end if;
  perform public.assert_student_term_reviewed(p_student_id,v_course.term_id);
  select * into v_application from public.applications where student_id=p_student_id and term_id=v_course.term_id and course_id=p_course_id and superseded_at is null for update;
  if found then
    if v_application.status='withdrawn' then
      v_previous:=v_application.id;
      update public.applications set superseded_at=clock_timestamp() where id=v_previous;
    elsif v_application.status='submitted' then
      v_id:=v_application.id;
    else
      raise exception '这个孩子本学期的申请已进入审核流程，请联系学校调整课程';
    end if;
  end if;
  if v_id is null then
    insert into public.applications(parent_id,student_id,term_id,course_id,parent_notes,replaces_application_id)
      values(v_student.parent_id,p_student_id,v_course.term_id,p_course_id,coalesce(p_parent_note,''),v_previous) returning id into v_id;
  end if;
  if not exists(select 1 from public.application_course_choices where application_id=v_id and course_id=p_course_id) then
    insert into public.application_course_choices(application_id,course_id,include_book_fee,include_material_fee,include_clothing_fee)
      values(v_id,p_course_id,coalesce(p_include_book_fee,false),coalesce(p_include_material_fee,false),coalesce(p_include_clothing_fee,false));
    v_added:=true;
  end if;
  return jsonb_build_object('id',v_id,'status','submitted','added',v_added,'resubmitted',v_previous is not null);
end $$;
create or replace function public.admin_change_student_course(
  p_student_id uuid,p_course_id uuid,p_request_id uuid,p_reason text,
  p_replace_application_id uuid default null,p_expected_updated_at timestamptz default null,
  p_allow_grade_override boolean default false,p_include_book_fee boolean default false,p_include_material_fee boolean default false,p_include_clothing_fee boolean default false
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare s public.students;c public.courses;old_app public.applications;prior public.applications;
  done public.admin_course_changes;v_id uuid;v_previous uuid;v_override boolean;v_count integer;v_time timestamptz:=clock_timestamp();
begin
  if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以手动调整学生课程';end if;
  if p_request_id is null then raise exception '缺少保存标识，请重新打开';end if;
  if length(trim(coalesce(p_reason,''))) not between 1 and 1000 then raise exception '请填写调整原因，最多 1000 字';end if;
  select * into s from public.students where id=p_student_id and deleted_at is null for update;
  if not found then raise exception '找不到有效的学生档案';end if;
  select * into done from public.admin_course_changes where request_id=p_request_id;
  if found then
    if done.student_id<>p_student_id or done.from_application_id is distinct from p_replace_application_id or
      not exists(select 1 from public.applications where id=done.to_application_id and course_id=p_course_id) then raise exception '保存标识不匹配，请重新打开';end if;
    return jsonb_build_object('applicationId',done.to_application_id,'status','accepted','gradeOverride',done.grade_override,'repeated',true);
  end if;
  select * into c from public.courses where id=p_course_id for update;
  if not found or c.deleted_at is not null or c.status<>'open' then raise exception '课程已关闭或删除，不能安排';end if;
  if lower(trim(c.category))='camp' then raise exception 'Camp 请在 Camp 页面单独处理';end if;
  if not exists(select 1 from public.terms where id=c.term_id and status in ('active','draft')) then raise exception '此学期已结束，不能安排新课程';end if;
  perform public.assert_student_term_reviewed(s.id,c.term_id);
  v_override:=coalesce(cardinality(c.eligible_grades)>0 and not(s.grade=any(c.eligible_grades)),false);
  if v_override and not coalesce(p_allow_grade_override,false) then raise exception '学生年级不在课程适用范围，请确认跨年级安排';end if;
  if p_replace_application_id is not null then
    select * into old_app from public.applications where id=p_replace_application_id for update;
    if not found or old_app.student_id<>s.id or old_app.term_id<>c.term_id or old_app.superseded_at is not null or old_app.dropped_at is not null or
      old_app.status not in ('submitted','under_review','waitlisted','accepted','payment_open','invoiced','paid','enrolled') then raise exception '原课程申请已变化，或不属于此学生和学期，请刷新后重试';end if;
    if old_app.updated_at is distinct from p_expected_updated_at then raise exception '原课程已被其他操作修改，请刷新后重试';end if;
    if old_app.course_id=c.id then raise exception '请选择与原课程不同的课程';end if;
    if exists(select 1 from public.courses where id=old_app.course_id and lower(trim(category))='camp') then raise exception 'Camp 请在 Camp 页面单独处理';end if;
  end if;
  select * into prior from public.applications where student_id=s.id and term_id=c.term_id and course_id=c.id and superseded_at is null for update;
  if found then
    if prior.status not in ('withdrawn','declined') then raise exception '学生已申请或已加入此课程，请勿重复安排';end if;
    v_previous:=prior.id;
  end if;
  if exists(select 1 from public.enrollments where student_id=s.id and course_id=c.id and term_id=c.term_id and status='active') then raise exception '学生已有该课程的有效名额，请勿重复安排';end if;
  -- The course row lock serializes manual allocations. Count distinct students
  -- across both approved applications and active enrollments.
  select count(*) into v_count from (
    select student_id from public.applications where course_id=c.id and term_id=c.term_id and superseded_at is null and dropped_at is null and status in ('accepted','payment_open','invoiced','paid','enrolled')
    union select student_id from public.enrollments where course_id=c.id and term_id=c.term_id and status='active'
  ) occupied;
  if v_count>=c.capacity then raise exception '课程名额已满，请先调整课程容量或安排候补';end if;
  if v_previous is not null then update public.applications set superseded_at=v_time,updated_at=v_time where id=v_previous;end if;
  insert into public.applications(parent_id,student_id,term_id,course_id,status,admin_notes,replaces_application_id)
    values(s.parent_id,s.id,c.term_id,c.id,'submitted','管理员手动安排：'||trim(p_reason),v_previous) returning id into v_id;
  insert into public.application_course_choices(application_id,course_id,include_book_fee,include_material_fee,include_clothing_fee) values(v_id,c.id,coalesce(p_include_book_fee,false),coalesce(p_include_material_fee,false),coalesce(p_include_clothing_fee,false));
  update public.applications set status='accepted',decided_at=v_time,updated_at=v_time where id=v_id;
  if old_app.id is not null then
    if old_app.status in ('accepted','payment_open','invoiced','paid','enrolled') then perform public.drop_course_application(old_app.id);
    else update public.applications set status='withdrawn',updated_at=v_time,admin_notes=concat_ws(E'\n',nullif(admin_notes,''),'管理员换课：'||trim(p_reason)) where id=old_app.id;end if;
  end if;
  insert into public.admin_course_changes(request_id,student_id,from_application_id,to_application_id,changed_by,grade_override,reason)
    values(p_request_id,s.id,old_app.id,v_id,auth.uid(),v_override,trim(p_reason));
  return jsonb_build_object('applicationId',v_id,'status','accepted','gradeOverride',v_override,'repeated',false);
end $$;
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
  draft:=jsonb_build_object('student',jsonb_build_object('id',s.id,'name',s.full_name,'grade',s.grade),
    'parent',jsonb_build_object('id',parent.id,'name',parent.full_name,'email',parent.email,'phone',parent.phone),
    'term',jsonb_build_object('id',t.id,'name',t.name,'year',t.year,'season',t.season),'month',v_month,'plan',p_plan,'lines',lines);
  return draft||jsonb_build_object('preview_token',md5(draft::text));
end $$;
revoke all on function public.submit_parent_course_application(uuid,uuid,text,boolean,boolean,boolean),public.admin_change_student_course(uuid,uuid,uuid,text,uuid,timestamptz,boolean,boolean,boolean,boolean) from public,anon;
grant execute on function public.submit_parent_course_application(uuid,uuid,text,boolean,boolean,boolean),public.admin_change_student_course(uuid,uuid,uuid,text,uuid,timestamptz,boolean,boolean,boolean,boolean) to authenticated;
notify pgrst,'reload schema';
commit;

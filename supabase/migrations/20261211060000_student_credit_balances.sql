begin;
alter table public.family_credit_ledger add column student_id uuid references public.students(id) on delete restrict;
create index student_credit_ledger_idx on public.family_credit_ledger(student_id,created_at);
-- Preserve old records. Only assign historical money when the child is known.
update public.family_credit_ledger l set student_id=i.student_id from public.invoices i where l.invoice_id=i.id;
update public.family_credit_ledger l set student_id=(select min(s.id::text)::uuid from public.students s where s.parent_id=l.parent_id)
 where l.student_id is null and (select count(*) from public.students s where s.parent_id=l.parent_id)=1;
do $$begin
 if exists(select parent_id from public.family_credit_ledger where student_id is null group by parent_id having sum(amount_cents)<>0) then
   raise exception '存在尚未指定学生的历史家庭抵扣余额，请先确认归属，不能自动分配';
 end if;
end $$;
drop policy if exists "family credit read own admin" on public.family_credit_ledger;
create policy "student credit read accessible" on public.family_credit_ledger for select to authenticated
 using(public.is_admin() or student_id is not null and public.can_manage_student(student_id));

-- One snapshot avoids REST row limits truncating a student's ledger and balance.
create or replace function public.my_student_credit_ledger()
returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(to_jsonb(l) order by l.created_at desc,l.id desc),'[]') from public.family_credit_ledger l
 where auth.uid() is not null and (public.is_admin() or l.student_id is not null and public.student_access_for(l.student_id,auth.uid()))
$$;
revoke all on function public.my_student_credit_ledger() from public,anon;
grant execute on function public.my_student_credit_ledger() to authenticated;

create or replace function public.adjust_student_credit(p_student_id uuid,p_amount_cents integer,p_reason text,p_request_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare s public.students;prior public.family_credit_ledger;balance bigint;result uuid;
begin
 if auth.uid() is null or not public.is_admin() then raise exception '只有管理员可以调整学生抵扣余额';end if;
 if p_amount_cents is null or p_amount_cents=0 or p_request_id is null or nullif(btrim(p_reason),'') is null or length(p_reason)>500 then raise exception '请填写学生、有效金额和原因';end if;
 select * into s from students where id=p_student_id;
 if not found then raise exception '找不到学生档案';end if;
 perform pg_advisory_xact_lock(hashtextextended('student-credit:'||s.id::text,0));
 select * into prior from family_credit_ledger where request_id=p_request_id;
 if found then
   if prior.student_id is distinct from s.id or prior.amount_cents<>p_amount_cents or prior.reason<>btrim(p_reason) then raise exception '抵扣调整标识不匹配';end if;
   return prior.id;
 end if;
 select coalesce(sum(amount_cents),0) into balance from family_credit_ledger where student_id=s.id;
 if balance+p_amount_cents<0 then raise exception '学生抵扣余额不能小于0';end if;
 if balance+p_amount_cents>2147483647 then raise exception '学生抵扣余额超出允许范围';end if;
 insert into family_credit_ledger(parent_id,student_id,amount_cents,reason,created_by,request_id)
 values(s.parent_id,s.id,p_amount_cents,btrim(p_reason),auth.uid(),p_request_id) returning id into result;
 return result;
end $$;
revoke all on function public.adjust_student_credit(uuid,integer,text,uuid) from public,anon;
grant execute on function public.adjust_student_credit(uuid,integer,text,uuid) to authenticated;

-- Older clients cannot create another family-wide wallet.
create or replace function public.adjust_family_credit(p_parent_id uuid,p_amount_cents integer,p_reason text,p_request_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$begin
 raise exception '抵扣余额已改为按学生发放，请刷新后选择学生';
end $$;

create or replace function public.apply_student_credit(p_invoice_id uuid,p_request_id uuid)
returns integer language plpgsql security definer set search_path=public as $$
declare i public.invoices;prior public.family_credit_ledger;balance bigint;amount integer;chosen public.invoice_versions;version_id uuid;
begin
 if auth.uid() is null or p_request_id is null then raise exception '请先登录';end if;
 if not public.is_admin() and not exists(select 1 from invoices x where x.id=p_invoice_id and public.invoice_access_for(x.id,auth.uid()) and public.student_permission_for(x.student_id,auth.uid()) in ('pay','manage')) then raise exception '当前权限无法缴费或抵扣';end if;
 select * into i from invoices where id=p_invoice_id for update;
 if not found or i.student_id is null then raise exception '账单未关联有效学生';end if;
 perform pg_advisory_xact_lock(hashtextextended('student-credit:'||i.student_id::text,0));
 select * into prior from family_credit_ledger where request_id=p_request_id;
 if found then
   if prior.invoice_id is distinct from i.id or prior.student_id is distinct from i.student_id then raise exception '抵扣操作标识不匹配';end if;
   return 0;
 end if;
 if not public.is_admin() and not public.invoice_payment_access_for(i.id,auth.uid()) then raise exception '当前账单未开放付款';end if;
 if i.status not in ('unpaid','partial') or i.stripe_checkout_session_id is not null then raise exception '账单已结清、作废或正在银行卡结账，不能抵扣';end if;
 if not public.is_admin() and exists(select 1 from courses c join application_course_choices a on a.course_id=c.id
   where (c.deleted_at is not null or c.status='deleted') and (a.application_id=i.application_id or exists(select 1 from invoice_items x where x.invoice_id=i.id and x.application_id=a.application_id))) then raise exception '相关课程已删除，不能抵扣';end if;
 select coalesce(sum(amount_cents),0) into balance from family_credit_ledger where student_id=i.student_id;
 amount:=least(balance,i.total_cents-i.paid_cents)::integer;
 if amount<=0 then raise exception '该学生没有可用抵扣余额或待付金额';end if;
 select * into chosen from invoice_versions where id=i.payment_version_id;
 insert into family_credit_ledger(parent_id,student_id,invoice_id,amount_cents,reason,created_by,request_id)
 values(i.parent_id,i.student_id,i.id,-amount,'Invoice credit',auth.uid(),p_request_id);
 update invoices set credit_cents=credit_cents+amount,total_cents=total_cents-amount,
   status=case when total_cents-amount<=paid_cents then 'paid'::public.invoice_status when paid_cents>0 then 'partial'::public.invoice_status else 'unpaid'::public.invoice_status end,
   updated_at=clock_timestamp() where id=i.id;
 -- Freeze a receipt copy with the new credit and exact outstanding balance.
 -- Move an already-public payment entry to it; a manually paused invoice stays paused.
 version_id:=public.capture_invoice_version(i.id);
 if chosen.id is not null and chosen.is_published then
   update invoice_versions set is_published=false,published_at=null,published_by=auth.uid() where id=chosen.id;
   insert into invoice_publication_events(version_id,is_published,changed_by,billing_month,action) values(chosen.id,false,auth.uid(),chosen.billing_month,'credit_receipt');
   update invoice_versions set is_published=true,published_at=clock_timestamp(),first_published_at=coalesce(first_published_at,clock_timestamp()),published_by=auth.uid() where id=version_id;
   insert into invoice_publication_events(version_id,is_published,changed_by,billing_month,action) values(version_id,true,auth.uid(),chosen.billing_month,'credit_receipt');
   update invoices set payment_version_id=version_id where id=i.id;
 end if;
 return amount;
end $$;
revoke all on function public.apply_student_credit(uuid,uuid) from public,anon;
grant execute on function public.apply_student_credit(uuid,uuid) to authenticated;

create or replace function public.apply_family_credit(p_invoice_id uuid,p_request_id uuid)
returns integer language sql security definer set search_path=public as $$select public.apply_student_credit(p_invoice_id,p_request_id)$$;
notify pgrst,'reload schema';
commit;

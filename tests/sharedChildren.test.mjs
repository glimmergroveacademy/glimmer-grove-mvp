import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { parentViewData } from '../src/portalRoles.js'
import { invoiceAmountDue, sharedInvoiceAccess } from '../src/server/billing.js'

test('Shared child access follows explicit acceptance, protects siblings and profiles, and supports multiple parents', async () => {
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sqlFile=async name=>(await readFile(new URL(`../supabase/${name}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;`)
    await db.exec(await sqlFile('schema.sql'))
    await db.exec('grant usage on schema public,auth to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated')
    for (const name of ['20261031_registration_credit_stripe.sql','20261204010000_course_deletion.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql']) await db.exec(await sqlFile(`migrations/${name}`))
    await db.exec(await sqlFile('migrations/20261204050000_shared_children.sql'))
    await db.exec(`insert into auth.users values
      ('${id(1)}','owner@example.test',now()),('${id(2)}','second@example.test',now()),('${id(3)}','third@example.test',now()),
      ('${id(4)}','stranger@example.test',now()),('${id(5)}','admin@example.test',now()),('${id(6)}','unverified@example.test',null);
      insert into profiles(id,role,full_name,email,phone,parent_profile_completed_at)
        select id,case when id='${id(5)}' then 'admin'::app_role else 'parent'::app_role end,'Private Name '||id,email,'Private Phone',now() from auth.users;
      update profiles set parent_profile_completed_at=null where id='${id(2)}';
      insert into students(id,parent_id,full_name,grade,emergency_contact_name) values
        ('${id(11)}','${id(1)}','Shared Child','Grade 1','Emergency One'),('${id(12)}','${id(1)}','Private Sibling','Grade 2','Emergency Two'),
        ('${id(13)}','${id(2)}','Recipient Own Child','Grade 3','Emergency Three');
      insert into terms(id,name,year,season,status,starts_on,ends_on) values
        ('${id(21)}','Fall',2026,'Fall','active','2026-08-01','2026-12-31'),('${id(22)}','Spring',2027,'Spring','future','2027-01-01','2027-05-31');
      insert into courses(id,term_id,title,category,status) values('${id(31)}','${id(21)}','Math','数学','open'),('${id(32)}','${id(22)}','Chinese','中文','open'),('${id(33)}','${id(22)}','Deleted','数学','open');
      insert into applications(id,parent_id,student_id,term_id,status) values
        ('${id(41)}','${id(1)}','${id(11)}','${id(21)}','payment_open'),('${id(42)}','${id(1)}','${id(12)}','${id(21)}','payment_open');
      insert into application_course_choices(application_id,course_id) values('${id(41)}','${id(31)}'),('${id(42)}','${id(31)}');
      insert into enrollments(id,application_id,student_id,course_id,term_id) values('${id(51)}','${id(41)}','${id(11)}','${id(31)}','${id(21)}');
      insert into invoices(id,parent_id,student_id,application_id,item_key,total_cents,status) values
        ('${id(61)}','${id(1)}','${id(11)}','${id(41)}','tuition',10000,'unpaid'),('${id(62)}','${id(1)}','${id(12)}','${id(42)}','tuition',20000,'unpaid'),
        ('${id(63)}','${id(1)}','${id(11)}','${id(42)}','mixed',30000,'unpaid');
      insert into invoice_items(invoice_id,description,amount_cents) values('${id(61)}','Shared fee',10000),('${id(62)}','Private fee',20000),('${id(63)}','Mixed fee',30000);
      insert into payments(invoice_id,provider,amount_cents) values('${id(61)}','manual',100),('${id(62)}','manual',200);
      insert into transport_requests(parent_id,student_id,school_name,service_type) values('${id(1)}','${id(11)}','School','semester'),('${id(1)}','${id(12)}','Private School','semester');`)
    const profilesBefore=(await db.query('select * from profiles order by id')).rows
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
    const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as value`,args)).rows[0].value
    const reserve=(email,children)=>rpc('reserve_parent_invitation',[email,children])
    const save=(child,emails=null)=>rpc('save_my_student',[JSON.stringify(child),emails])
    const expireThrottle=async()=>{await db.exec("reset role;update parent_invitations set requested_at=now()-interval '2 minutes';set role authenticated")}

    await identity(5);await rpc('confirm_course_deletion',[id(33),'Deleted',0,0])
    await identity(1)
    await assert.rejects(reserve('second@example.test',[]),/至少选择/)
    await assert.rejects(reserve('second@example.test',[id(13)]),/自己建立/)
    await assert.rejects(rpc('reserve_parent_invitation',['second@example.test']),/选择要共享/)
    const invitation=await reserve('second@example.test',[id(11)])
    await rpc('finish_parent_invitation',[invitation.id,true])
    await identity(2)
    assert.equal(await rpc('can_manage_student',[id(11)]),false)
    assert.equal((await db.query('select id from students')).rows.length,1)
    assert.equal((await db.query('select * from invoices')).rows.length,0)
    await assert.rejects(rpc('accept_parent_invitation',[invitation.id]),/完整的本人资料/)
    const history=await rpc('my_parent_invitation_records')
    assert.equal(history[0].email,'owner@example.test');assert.deepEqual(history[0].students,[{id:id(11),name:'Shared Child'}])
    assert.equal(JSON.stringify(history).includes('Private Phone'),false)
    await identity(4);await assert.rejects(rpc('accept_parent_invitation',[invitation.id]),/邮箱不符/)
    await identity(6);await assert.rejects(rpc('accept_parent_invitation',[invitation.id]),/验证收件邮箱/)
    await db.exec(`reset role;update profiles set parent_profile_completed_at=now() where id='${id(2)}'`)
    await identity(2);await rpc('accept_parent_invitation',[invitation.id]);await rpc('accept_parent_invitation',[invitation.id])
    assert.equal(await rpc('can_manage_student',[id(11)]),true)
    assert.equal(await rpc('can_manage_student',[id(12)]),false)
    assert.deepEqual((await rpc('my_accessible_student_ids')).sort(),[id(11),id(13)])
    assert.equal((await db.query('select id from profiles')).rows.length,1)
    await assert.rejects(db.query('select * from student_guardians'),/permission denied/)
    await assert.rejects(rpc('student_access_for',[id(12),id(1)]),/permission denied/)
    await save({id:id(11),full_name:'Edited Together',grade:'Grade 1',emergency_contact_name:'Updated Emergency'})
    await assert.rejects(save({id:id(11),full_name:'Reshare Attempt',grade:'Grade 1'},['stranger@example.test']),/档案建立者/)
    await assert.rejects(reserve('stranger@example.test',[id(11)]),/自己建立/)
    await assert.rejects(db.query('update students set parent_id=$1 where id=$2',[id(2),id(11)]),/所属账号/)
    assert.deepEqual((await db.query('select id from applications')).rows.map(x=>x.id),[id(41)])
    assert.equal((await db.query('select * from application_course_choices')).rows.length,1)
    assert.equal((await db.query('select * from enrollments')).rows.length,1)
    assert.deepEqual((await db.query('select id from invoices')).rows.map(x=>x.id),[id(61)])
    assert.equal((await db.query('select * from invoice_items')).rows.length,1)
    assert.equal((await db.query('select * from payments')).rows.length,1)
    assert.equal((await db.query('select * from transport_requests')).rows.length,1)
    assert.equal(await rpc('can_create_checkout',[id(61)]),true)
    assert.equal(await rpc('can_create_checkout',[id(62)]),false)
    assert.equal(await rpc('can_manage_invoice',[id(63)]),false)
    await assert.rejects(rpc('invoice_access_for',[id(61),id(1)]),/permission denied/)
    // Both guardians operate the same application, not duplicate applications.
    await db.query(`insert into applications(id,parent_id,student_id,term_id) values($1,$2,$3,$4)`,[id(43),id(1),id(11),id(22)])
    await db.query('insert into application_course_choices(application_id,course_id) values($1,$2)',[id(43),id(32)])
    await assert.rejects(db.query('insert into application_course_choices(application_id,course_id) values($1,$2)',[id(43),id(33)]),/已删除/)
    await assert.rejects(db.query('insert into applications(parent_id,student_id,term_id) values($1,$2,$3)',[id(2),id(12),id(22)]),/无权管理/)
    await db.query("update applications set parent_notes='Shared note' where id=$1",[id(43)])
    await assert.rejects(db.query("update applications set admin_notes='Tampered' where id=$1",[id(43)]),/审核流程/)
    await db.query('insert into transport_requests(parent_id,student_id,school_name,service_type) values($1,$2,$3,$4)',[id(1),id(11),'Shared School','semester'])
    await db.query("insert into course_messages(course_id,sender_id,sender_role,body) values($1,$2,'parent','Shared message')",[id(31),id(2)])

    // More than one recipient, with independent child selections.
    await identity(1);await expireThrottle()
    const third=await reserve('third@example.test',[id(12)]);await rpc('finish_parent_invitation',[third.id,true])
    const pendingChild=await save({full_name:'Pending Shared Child',grade:'Grade 1'},['third@example.test'])
    const acceptedChild=await save({full_name:'New Shared Child',grade:'Grade 1'},['second@example.test'])
    await assert.rejects(save({full_name:'Rollback Child',grade:'Grade 1'},['not-invited@example.test']),/先发送邀请/)
    assert.equal((await db.query("select count(*)::int n from students where full_name='Rollback Child'")).rows[0].n,0)
    await identity(2)
    assert.equal(await rpc('can_manage_student',[acceptedChild.id]),true)
    assert.equal(await rpc('can_manage_student',[pendingChild.id]),false)
    await identity(3)
    assert.equal(await rpc('can_manage_student',[id(12)]),false)
    await rpc('accept_parent_invitation',[third.id])
    assert.equal(await rpc('can_manage_student',[id(12)]),true)
    assert.equal(await rpc('can_manage_student',[pendingChild.id]),true)
    assert.equal(await rpc('can_manage_student',[id(11)]),false)
    assert.equal((await rpc('my_parent_sharing_accounts'))[0].email,'owner@example.test')
    // Accepted connections work in both directions for new children, not all
    // current/future children automatically.
    const reverse=await save({full_name:'Reverse Shared Child',grade:'Grade 2'},['owner@example.test'])
    await identity(1);assert.equal(await rpc('can_manage_student',[reverse.id]),true)
    const accounts=await rpc('my_parent_sharing_accounts');assert.equal(accounts.length,2)
    assert.equal(accounts.find(x=>x.email==='second@example.test').student_ids.includes(id(11)),true)
    assert.deepEqual((await db.query('select full_name,emergency_contact_name from students where id=$1',[id(11)])).rows[0],{full_name:'Edited Together',emergency_contact_name:'Updated Emergency'})

    // Shared parents spend their own wallet only, and updates hit one invoice.
    await identity(5)
    await rpc('adjust_family_credit',[id(1),5000,'Owner credit',id(71)])
    await rpc('adjust_family_credit',[id(2),3000,'Second credit',id(72)])
    await identity(2)
    assert.equal(await rpc('apply_family_credit',[id(61),id(73)]),3000)
    assert.equal(await rpc('apply_family_credit',[id(61),id(73)]),0)
    await assert.rejects(rpc('apply_family_credit',[id(62),id(74)]),/unavailable/)
    await db.exec('reset role')
    assert.equal((await db.query('select sum(amount_cents)::int n from family_credit_ledger where parent_id=$1',[id(1)])).rows[0].n,5000)
    assert.equal((await db.query('select total_cents from invoices where id=$1',[id(61)])).rows[0].total_cents,7000)

    // Explicitly unsharing an existing child immediately revokes history and
    // payment access. Reusing an old invitation cannot re-grant it.
    await identity(1);await save({id:id(11),full_name:'Edited Together',grade:'Grade 1'},[])
    await identity(2);await rpc('accept_parent_invitation',[invitation.id])
    assert.equal(await rpc('can_manage_student',[id(11)]),false)
    assert.equal(await rpc('can_manage_invoice',[id(61)]),false)
    assert.equal((await db.query('select * from invoices')).rows.length,0)
    await assert.rejects(save({id:id(11),full_name:'Revoked',grade:'Grade 1'}),/无权修改/)
    await db.exec('reset role')
    const profilesAfter=(await db.query('select * from profiles order by id')).rows
    assert.deepEqual(profilesAfter.map(({parent_profile_completed_at,...p})=>p),profilesBefore.map(({parent_profile_completed_at,...p})=>p))
    assert.equal((await db.query('select count(*)::int n from applications where student_id=$1 and term_id=$2',[id(11),id(22)])).rows[0].n,1)
    await db.exec('set role anon');await assert.rejects(rpc('my_accessible_student_ids'),/permission denied/)
  } finally {await db.close()}
})

test('Parent UI filtering includes explicitly shared children but keeps other profiles and sibling bills out',()=>{
  const data={profiles:[{id:'a'},{id:'b'}],students:[{id:'own',parent_id:'b'},{id:'shared',parent_id:'a'},{id:'private',parent_id:'a'}],applications:[{id:'app',student_id:'shared',parent_id:'a'},{id:'private-app',student_id:'private',parent_id:'a'}],invoices:[{id:'bill',student_id:'shared',parent_id:'a'},{id:'private-bill',student_id:'private',parent_id:'a'}],payments:[{id:'p1',invoice_id:'bill'},{id:'p2',invoice_id:'private-bill'}],enrollments:[{student_id:'shared'},{student_id:'private'}],transportRequests:[{student_id:'shared'},{student_id:'private'}],portalMessages:[{parent_id:'a'},{parent_id:'b'}]}
  const result=parentViewData(data,'b',['shared'])
  assert.deepEqual(result.students.map(x=>x.id),['own','shared'])
  for(const key of ['applications','invoices','payments','enrollments','transportRequests','profiles','portalMessages'])assert.equal(result[key].length,1,key)
  assert.deepEqual(result.profiles,[{id:'b'}])
  assert.equal(parentViewData(data,'b',[]).invoices.length,0)
})

test('Checkout requires the server-confirmed invoice permission and fails closed on permission errors',async()=>{
  const invoice={parent_id:'owner',status:'unpaid',total_cents:10000,paid_cents:0}
  assert.throws(()=>invoiceAmountDue(invoice,'other'),/unavailable/)
  assert.equal(invoiceAmountDue(invoice,'other',null,true),10000)
  assert.equal(await sharedInvoiceAccess({rpc:async(name,args)=>{
    assert.equal(name,'invoice_payment_access_for')
    assert.deepEqual(args,{p_invoice:'invoice',p_parent:'other'})
    return {data:true}
  }},'invoice','other'),true)
  assert.equal(await sharedInvoiceAccess({rpc:async()=>({data:false})},'invoice','other'),false)
  await assert.rejects(sharedInvoiceAccess({rpc:async()=>({error:new Error('offline')})},'invoice','other'),/核对账单共享权限/)
})

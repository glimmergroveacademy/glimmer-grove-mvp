import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('Removing a shared parent revokes all outgoing access and old invitations while preserving every business record',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async file=>(await readFile(new URL(`../supabase/${file}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;`)
    await db.exec(await sql('schema.sql'))
    await db.exec('grant usage on schema public,auth to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated')
    for(const file of ['20261031_registration_credit_stripe.sql','20261204010000_course_deletion.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql','20261204060000_parent_permission_levels.sql','20261205010000_remove_shared_parent.sql']) await db.exec(await sql(`migrations/${file}`))
    const migration=await sql('migrations/20261205010000_remove_shared_parent.sql')
    await db.exec(migration)
    await db.exec(`insert into auth.users values ('${id(1)}','owner@example.test',now()),('${id(2)}','guest@example.test',now()),('${id(3)}','other@example.test',now()),('${id(4)}','stranger@example.test',now());
      insert into profiles(id,role,full_name,email,phone,parent_profile_completed_at) select id,'parent','Private Name',email,'Private Phone',now() from auth.users;
      insert into students(id,parent_id,full_name,grade) values ('${id(11)}','${id(1)}','Child One','Grade 1'),('${id(12)}','${id(1)}','Child Two','Grade 2'),('${id(13)}','${id(2)}','Guest Own Child','Grade 3'),('${id(14)}','${id(3)}','Other Shared Child','Grade 4');
      insert into terms(id,name,year,season,status,starts_on,ends_on) values ('${id(21)}','Fall',2026,'Fall','active','2026-08-01','2026-12-31');
      insert into courses(id,term_id,title,category) values ('${id(31)}','${id(21)}','Math','数学');
      insert into applications(id,parent_id,student_id,term_id,status) values ('${id(41)}','${id(1)}','${id(11)}','${id(21)}','payment_open'),('${id(42)}','${id(1)}','${id(12)}','${id(21)}','payment_open');
      insert into application_course_choices(application_id,course_id) values ('${id(41)}','${id(31)}'),('${id(42)}','${id(31)}');
      insert into enrollments(id,application_id,student_id,course_id,term_id) values ('${id(51)}','${id(41)}','${id(11)}','${id(31)}','${id(21)}');
      insert into invoices(id,parent_id,student_id,application_id,total_cents,status) values ('${id(61)}','${id(1)}','${id(11)}','${id(41)}',10000,'unpaid'),('${id(62)}','${id(1)}','${id(12)}','${id(42)}',20000,'unpaid'),('${id(63)}','${id(3)}','${id(14)}',null,30000,'unpaid');
      insert into invoice_items(invoice_id,description,amount_cents) values ('${id(61)}','Fee One',10000),('${id(62)}','Fee Two',20000),('${id(63)}','Other Fee',30000);
      insert into payments(invoice_id,provider,amount_cents) values ('${id(61)}','manual',100),('${id(62)}','manual',200);
      insert into transport_requests(parent_id,student_id,school_name,service_type) values ('${id(1)}','${id(11)}','School','semester');`)
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
    const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
    const reserve=(email,kids,permission='manage')=>rpc('reserve_parent_invitation',[email,kids,permission])
    const throttle=async()=>{await db.exec("reset role;update parent_invitations set requested_at=now()-interval '2 minutes';set role authenticated")}
    const snapshot=async()=>{
      await db.exec('reset role')
      const tables=['profiles','students','applications','application_course_choices','enrollments','invoices','invoice_items','payments','transport_requests','family_credit_ledger']
      const data={}
      for(const table of tables) data[table]=(await db.query(`select * from ${table} order by id`)).rows
      return data
    }
    await identity(1)
    const accepted=await reserve('guest@example.test',[id(11),id(12)])
    await rpc('finish_parent_invitation',[accepted.id,true])
    await identity(2);await rpc('accept_parent_invitation',[accepted.id])
    await rpc('save_my_student',[JSON.stringify({id:id(13),full_name:'Guest Own Child',grade:'Grade 3'}),['owner@example.test']])
    await identity(3)
    const unrelated=await reserve('guest@example.test',[id(14)],'pay');await rpc('finish_parent_invitation',[unrelated.id,true])
    await identity(2);await rpc('accept_parent_invitation',[unrelated.id])
    await identity(1);await throttle()
    const other=await reserve('other@example.test',[id(12)]);await rpc('finish_parent_invitation',[other.id,true])
    await identity(3);await rpc('accept_parent_invitation',[other.id])
    await identity(1);await throttle()
    const pending=await reserve('guest@example.test',[id(12)]);await rpc('finish_parent_invitation',[pending.id,true])
    await throttle()
    const inFlight=await reserve('guest@example.test',[id(11)])
    const before=await snapshot()
    await identity(4)
    await assert.rejects(rpc('remove_shared_parent',['guest@example.test']),/不在您的共享家长列表/)
    await assert.rejects(db.exec('select * from removed_parent_shares'),/permission denied/)
    await identity(1)
    await rpc('remove_shared_parent',[' GUEST@EXAMPLE.TEST '])
    await rpc('remove_shared_parent',['guest@example.test'])
    assert.equal((await rpc('my_parent_sharing_accounts')).some(x=>x.email==='guest@example.test'),false)
    assert.equal((await rpc('my_parent_sharing_accounts')).some(x=>x.email==='other@example.test'),true)
    assert.equal((await rpc('my_parent_invitation_records')).some(x=>x.email==='guest@example.test'),false)
    assert.equal(await rpc('can_manage_student',[id(11)]),true,'owner retains child')
    assert.equal(await rpc('can_manage_student',[id(13)]),true,'incoming reciprocal sharing is not revoked')
    await assert.rejects(rpc('finish_parent_invitation',[inFlight.id,true]),/失效或已移除/)
    await assert.rejects(rpc('set_parent_sharing_permission',['guest@example.test','manage']),/重新邀请/)
    await assert.rejects(rpc('save_my_student',[JSON.stringify({id:id(11),full_name:'Unintended Edit',grade:'Grade 1'}),['guest@example.test']]),/重新邀请/)
    await identity(2)
    for(const child of [11,12]) {
      assert.equal(await rpc('can_manage_student',[id(child)]),false)
      assert.equal(await rpc('can_edit_student',[id(child)]),false)
    }
    for(const invoice of [61,62]) {
      assert.equal(await rpc('can_manage_invoice',[id(invoice)]),false)
      assert.equal(await rpc('can_pay_invoice',[id(invoice)]),false)
      assert.equal(await rpc('can_create_checkout',[id(invoice)]),false)
    }
    assert.deepEqual((await db.query('select id from students order by id')).rows.map(x=>x.id),[id(13),id(14)])
    assert.deepEqual((await db.query('select id from invoices order by id')).rows.map(x=>x.id),[id(63)])
    assert.equal((await db.query('select * from applications')).rows.length,0)
    assert.equal((await db.query('select * from invoice_items')).rows.length,1)
    assert.equal((await db.query('select * from payments')).rows.length,0)
    assert.equal((await db.query('select * from enrollments')).rows.length,0)
    assert.equal((await db.query('select * from transport_requests')).rows.length,0)
    assert.equal(await rpc('can_pay_invoice',[id(63)]),true,'other owner grants remain valid')
    for(const invitation of [accepted,pending,inFlight]) await assert.rejects(rpc('accept_parent_invitation',[invitation.id]),/已被移除/)
    await assert.rejects(rpc('accept_parent_invitation_base',[accepted.id]),/permission denied/)
    await assert.rejects(rpc('reserve_parent_invitation_tier_base',['stranger@example.test',[id(11)],'manage']),/permission denied/)
    await assert.rejects(rpc('save_my_student',[JSON.stringify({id:id(11),full_name:'Forbidden',grade:'Grade 1'}),null]),/无权修改/)
    assert.deepEqual(await snapshot(),before,'no child, enrollment, invoice, payment or profile row changes')
    await identity(3);assert.equal(await rpc('can_manage_student',[id(12)]),true,'another guardian is unaffected')

    // Re-inviting is explicit and does not grant anything until acceptance.
    await identity(1);await throttle()
    const fresh=await reserve('guest@example.test',[id(11)],'view')
    await rpc('finish_parent_invitation',[fresh.id,true])
    await assert.rejects(rpc('save_my_student',[JSON.stringify({id:id(12),full_name:'Child Two',grade:'Grade 2'}),['guest@example.test']]),/重新邀请/)
    await identity(2)
    assert.equal(await rpc('can_manage_student',[id(11)]),false)
    await rpc('accept_parent_invitation',[fresh.id])
    assert.equal(await rpc('can_manage_student',[id(11)]),true)
    assert.equal(await rpc('can_manage_student',[id(12)]),false,'old scopes never return')
    assert.equal(await rpc('can_pay_invoice',[id(61)]),false,'new tier applies')
    await assert.rejects(rpc('accept_parent_invitation',[accepted.id]),/已被移除/)
    assert.deepEqual(await snapshot(),before)
    await db.exec(migration)
    await identity(1);await rpc('remove_shared_parent',['guest@example.test'])
    await identity(2);assert.equal(await rpc('can_manage_student',[id(11)]),false)
    await assert.rejects(rpc('accept_parent_invitation',[fresh.id]),/已被移除/)
    await db.exec('reset role;set role anon');await assert.rejects(rpc('remove_shared_parent',['guest@example.test']),/permission denied/)
  } finally {await db.close()}
})

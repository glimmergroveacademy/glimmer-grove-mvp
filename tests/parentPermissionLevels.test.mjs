import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { childPermission, parentCanEdit, parentCanPay, parentPermissionLabel } from '../src/parentPermissions.js'

test('Three parent permission levels control all current and future shared children without changing ownership or visibility',async()=>{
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
    for(const file of ['20261031_registration_credit_stripe.sql','20261204010000_course_deletion.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql']) await db.exec(await sql(`migrations/${file}`))
    await db.exec(`insert into auth.users values ('${id(1)}','owner@example.test',now()),('${id(2)}','guest@example.test',now()),('${id(3)}','legacy@example.test',now()),('${id(4)}','stranger@example.test',now()),('${id(5)}','admin@example.test',now());
      insert into profiles(id,role,full_name,email,phone,parent_profile_completed_at) select id,case when id='${id(5)}' then 'admin'::app_role else 'parent'::app_role end,'Private Name',email,'Private Phone',now() from auth.users;
      insert into students(id,parent_id,full_name,grade) values ('${id(11)}','${id(1)}','Child One','Grade 1'),('${id(12)}','${id(1)}','Child Two','Grade 2'),('${id(13)}','${id(1)}','Private Child','Grade 3'),('${id(14)}','${id(2)}','Guest Own Child','Grade 4');
      insert into terms(id,name,year,season,status,starts_on,ends_on) values ('${id(21)}','Fall',2026,'Fall','active','2026-08-01','2026-12-31'),('${id(22)}','Spring',2027,'Spring','future','2027-01-01','2027-05-31');
      insert into courses(id,term_id,title,category) values ('${id(31)}','${id(21)}','Math','数学'),('${id(32)}','${id(22)}','Reading','阅读');
      insert into applications(id,parent_id,student_id,term_id,status) values ('${id(41)}','${id(1)}','${id(11)}','${id(21)}','payment_open'),('${id(42)}','${id(1)}','${id(12)}','${id(21)}','payment_open');
      insert into application_course_choices(application_id,course_id) values ('${id(41)}','${id(31)}'),('${id(42)}','${id(31)}');
      insert into invoices(id,parent_id,student_id,application_id,total_cents,status) values ('${id(51)}','${id(1)}','${id(11)}','${id(41)}',10000,'unpaid'),('${id(52)}','${id(1)}','${id(12)}','${id(42)}',20000,'unpaid');
      insert into parent_invitations(id,sender_id,sender_email,recipient_email,recipient_id,requested_at,sent_at,accepted_at) values ('${id(61)}','${id(1)}','owner@example.test','legacy@example.test','${id(3)}',now()-interval '1 hour',now()-interval '1 hour',now());
      insert into parent_invitation_students values ('${id(61)}','${id(11)}');
      insert into student_guardians(student_id,parent_id,granted_by) values ('${id(11)}','${id(3)}','${id(1)}');`)
    const migration=await sql('migrations/20261204060000_parent_permission_levels.sql')
    await db.exec(migration);await db.exec(migration)
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
    const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
    const save=(kid,emails=null)=>rpc('save_my_student',[JSON.stringify(kid),emails])
    const tier=level=>rpc('set_parent_sharing_permission',['guest@example.test',level])
    await identity(3)
    assert.equal((await rpc('my_student_permissions'))[id(11)],'manage','legacy access survives')
    const reverse=await save({full_name:'Reverse Shared Child',grade:'Grade 1'},['owner@example.test'])
    await identity(1)
    assert.equal((await rpc('my_student_permissions'))[reverse.id],'view','new reciprocal shares default to view')
    await assert.rejects(rpc('reserve_parent_invitation',['guest@example.test',[id(11)],'admin']),/有效的家长权限/)
    const invitation=await rpc('reserve_parent_invitation',['guest@example.test',[id(11),id(12)],'view'])
    await rpc('finish_parent_invitation',[invitation.id,true])
    await identity(2)
    assert.equal((await rpc('my_parent_invitation_records'))[0].permission,'view')
    await rpc('accept_parent_invitation',[invitation.id])
    assert.equal((await db.query('select id from students')).rows.length,3)
    assert.equal((await db.query('select id from invoices')).rows.length,2)
    assert.deepEqual(await rpc('my_student_permissions'),{[id(11)]:'view',[id(12)]:'view',[id(14)]:'manage'})
    for(const kid of [11,12]) {
      assert.equal(await rpc('can_manage_student',[id(kid)]),true)
      assert.equal(await rpc('can_edit_student',[id(kid)]),false)
      await assert.rejects(save({id:id(kid),full_name:'Forbidden',grade:'Grade 1'}),/权限不允许修改/)
    }
    assert.equal((await db.query("update students set full_name='Forbidden' where id=$1 returning id",[id(11)])).rows.length,0)
    assert.equal(await rpc('can_manage_invoice',[id(51)]),true)
    assert.equal(await rpc('can_pay_invoice',[id(51)]),false)
    assert.equal(await rpc('can_create_checkout',[id(51)]),false)
    await assert.rejects(rpc('apply_family_credit',[id(51),id(71)]),/仅可查看账单/)
    await assert.rejects(rpc('apply_family_credit_base',[id(51),id(71)]),/permission denied/)
    await assert.rejects(rpc('save_my_student_base',[JSON.stringify({id:id(11),full_name:'Forbidden',grade:'Grade 1'}),null]),/permission denied/)
    await assert.rejects(rpc('reserve_parent_invitation_base',['stranger@example.test',[id(11)]]),/permission denied/)
    await assert.rejects(db.exec('select * from parent_sharing_permissions'),/permission denied/)
    await assert.rejects(rpc('invoice_payment_access_for',[id(51),id(1)]),/permission denied/)
    await assert.rejects(db.query('insert into applications(parent_id,student_id,term_id) values($1,$2,$3)',[id(1),id(11),id(22)]),/权限不允许修改/)
    await assert.rejects(db.query("insert into transport_requests(parent_id,student_id,school_name,service_type) values($1,$2,'School','semester')",[id(1),id(11)]),/权限不允许修改/)
    await assert.rejects(db.query("insert into course_messages(course_id,sender_id,sender_role,body) values($1,$2,'parent','Forbidden')",[id(31),id(2)]),/row-level security/)
    // Granting rights to the inviter on one's OWN children cannot elevate one's
    // own permissions on the inviter's children.
    await rpc('set_parent_sharing_permission',['owner@example.test','manage'])
    assert.equal(await rpc('can_edit_student',[id(11)]),false)
    await identity(4);await assert.rejects(tier('manage'),/无权调整/)
    await identity(5);await rpc('adjust_family_credit',[id(2),1500,'Own credit',id(72)])

    await identity(1);await tier('pay')
    await identity(2)
    for(const kid of [11,12]) assert.equal((await rpc('my_student_permissions'))[id(kid)],'pay')
    assert.equal(await rpc('can_pay_invoice',[id(51)]),true)
    assert.equal(await rpc('can_create_checkout',[id(52)]),true)
    assert.equal(await rpc('can_edit_student',[id(11)]),false)
    await assert.rejects(save({id:id(11),full_name:'Forbidden',grade:'Grade 1'}),/权限不允许修改/)
    assert.equal(await rpc('apply_family_credit',[id(51),id(73)]),1500)
    assert.equal(await rpc('apply_family_credit',[id(51),id(73)]),0)

    await identity(1);await tier('manage')
    const future=await save({full_name:'Future Shared Child',grade:'Grade 1'},['guest@example.test'])
    await identity(2)
    const permissions=await rpc('my_student_permissions')
    for(const kid of [id(11),id(12),future.id]) assert.equal(permissions[kid],'manage')
    await save({id:id(11),full_name:'Managed Child',grade:'Grade 1'})
    await db.query('insert into applications(parent_id,student_id,term_id) values($1,$2,$3)',[id(1),id(11),id(22)])
    await db.query("insert into course_messages(course_id,sender_id,sender_role,body) values($1,$2,'parent','Allowed')",[id(31),id(2)])
    assert.equal(await rpc('can_manage_student',[id(13)]),false)
    assert.equal((await db.query('select id from profiles')).rows.length,1)
    // Downgrading changes every shared child immediately and survives reopening
    // an old invitation. Own children remain fully managed.
    await identity(1);await tier('view')
    await identity(2);await rpc('accept_parent_invitation',[invitation.id])
    for(const kid of [id(11),id(12),future.id]) assert.equal((await rpc('my_student_permissions'))[kid],'view')
    assert.equal((await rpc('my_student_permissions'))[id(14)],'manage')
    assert.equal(await rpc('can_pay_invoice',[id(51)]),false)
    await identity(1)
    const contact=(await rpc('my_parent_sharing_accounts')).find(x=>x.email==='guest@example.test')
    assert.equal(contact.permission,'view');assert.equal(contact.student_ids.length,3)
    await assert.rejects(rpc('reserve_parent_invitation',['guest@example.test',[id(11)],'manage']),/先在共享家长中调整/)
    await db.exec('reset role')
    assert.equal((await db.query('select count(*)::int n from parent_sharing_permissions where owner_id=$1 and recipient_email=$2',[id(1),'guest@example.test'])).rows[0].n,1)
    assert.equal((await db.query('select total_cents from invoices where id=$1',[id(51)])).rows[0].total_cents,8500)
    assert.equal((await db.query('select parent_id from students where id=$1',[id(11)])).rows[0].parent_id,id(1))
    await db.exec('reset role');await db.exec(migration)
    await identity(1);assert.equal((await rpc('my_student_permissions'))[reverse.id],'view','rerunning migration never elevates a new share')
    await db.exec('set role anon');await assert.rejects(rpc('my_student_permissions'),/permission denied/)
  } finally {await db.close()}
})

test('Client permission helpers fail closed and keep a parent in control of their own children',()=>{
  for(const level of ['view','pay','manage',null,'admin']) {
    assert.equal(parentCanPay(level),['pay','manage'].includes(level))
    assert.equal(parentCanEdit(level),level==='manage')
  }
  assert.equal(childPermission({id:'s',parentId:'owner'},'owner',{}),'manage')
  assert.equal(childPermission({id:'s',parentId:'owner'},'guest',{}),'view')
  assert.equal(childPermission({id:'s',parentId:'owner'},'guest',{s:'pay'}),'pay')
  assert.equal(childPermission({id:'s',parentId:'owner'},'guest',{s:'admin'}),'view')
  assert.equal(parentPermissionLabel('view'),'仅查看')
})

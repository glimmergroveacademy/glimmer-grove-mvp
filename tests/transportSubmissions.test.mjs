import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('One current transport per child/term; replacement requires current confirmation and keeps immutable history',async()=>{
  const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async name=>(await readFile(new URL(`../supabase/${name}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
  const system=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','',false)")}
  const identity=async n=>{await system();await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
  const submit=(destination=id(60),seat='booster',replace=null,version=null,semester=52000)=>rpc('submit_transport_request',[id(10),destination,seat,'Pickup at door',semester,null,replace,version])
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;
      create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      create function storage.foldername(text) returns text[] language sql immutable as $$select array[split_part($1,'/',1)]$$;
      alter table storage.objects enable row level security;`)
    await db.exec(await sql('schema.sql'))
    await db.exec('grant usage on schema public,auth to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated')
    for(const name of ['20261031_registration_credit_stripe.sql','20261204010000_course_deletion.sql','20261204010400_transport_destinations.sql','20261204030000_parent_profile.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql','20261204060000_parent_permission_levels.sql','20261205010000_remove_shared_parent.sql','20261205030000_invite_parent_without_children.sql','20261205040000_emergency_contacts.sql','20261205050000_student_grade_advancement.sql']) await db.exec(await sql(`migrations/${name}`))
    await db.exec(`insert into auth.users values('${id(1)}','owner@example.test',now()),('${id(2)}','manager@example.test',now()),('${id(3)}','viewer@example.test',now()),('${id(4)}','outside@example.test',now());
      insert into profiles(id,role,full_name,email,phone) select id,'parent','Parent',email,'555' from auth.users;
      insert into terms(id,name,year,season,starts_on,ends_on,status) values('${id(50)}','Spring',2027,'spring','2027-01-01','2027-05-31','active'),('${id(51)}','Fall',2027,'fall','2027-08-01','2027-12-31','draft');
      insert into students(id,parent_id,full_name,grade,elementary_school,pediatrician_name,pediatrician_phone,allergies,emergency_contact_name,emergency_contact_phone,emergency_contact_relationship) values('${id(10)}','${id(1)}','Child','Grade 1','School','Clinic','555','None','Aunt','555','Aunt');
      insert into student_guardians(student_id,parent_id,granted_by) values('${id(10)}','${id(2)}','${id(1)}'),('${id(10)}','${id(3)}','${id(1)}');
      insert into parent_sharing_permissions values('${id(1)}','manager@example.test','manage',now()),('${id(1)}','viewer@example.test','view',now());
      insert into transport_destinations(id,term_id,school_name,semester_fee_cents) values('${id(60)}','${id(50)}','School A',52000),('${id(61)}','${id(50)}','School B',62000),('${id(62)}','${id(51)}','School A',55000);
      insert into transport_requests(id,parent_id,student_id,destination_id,school_name,service_type,seat_requirement,status,created_at) values('${id(70)}','${id(1)}','${id(10)}','${id(60)}','School A','pickup','booster','approved','2026-12-01'),('${id(71)}','${id(1)}','${id(10)}','${id(60)}','School A','pickup','booster','pending','2026-12-02');`)
    for(const name of ['20261205060000_required_student_health.sql','20261205061000_student_soft_deletion.sql','20261205070000_student_term_review.sql','20261205090000_current_transport_quotes.sql']) await db.exec(await sql(`migrations/${name}`))
    const migration=await sql('migrations/20261205110000_one_transport_request_per_term.sql');await db.exec(migration);await db.exec(migration)
    let rows=(await db.query('select id,term_id,superseded_at from transport_requests order by id')).rows
    assert.equal(rows.length,2);assert.equal(rows[0].term_id,id(50));assert.equal(rows[0].superseded_at,null);assert.ok(rows[1].superseded_at,'repeated click archived, approved service retained')
    await identity(1)
    await assert.rejects(submit(),/核对/)
    await rpc('confirm_student_term_review',[id(10),id(50)])
    const conflict=await submit();assert.equal(conflict.requires_confirmation,true);assert.equal(conflict.existing.id,id(70))
    assert.equal((await db.query('select count(*)::int as n from transport_requests')).rows[0].n,2,'confirmation lookup writes nothing')
    await assert.rejects(submit(id(61),'booster',id(70),conflict.existing.updatedAt),/价格已更新/)
    assert.equal((await db.query('select count(*)::int as n from transport_requests where superseded_at is null')).rows[0].n,1,'failed replacement keeps original')
    const replaced=await submit(id(61),'carseat',id(70),conflict.existing.updatedAt,62000)
    assert.equal(replaced.replaced,true);assert.equal(replaced.status,'pending')
    rows=(await db.query('select * from transport_requests order by created_at')).rows
    const latest=rows.find(row=>row.id===replaced.id)
    assert.equal(latest.term_id,id(50));assert.equal(latest.parent_id,id(1));assert.equal(latest.replaces_request_id,id(70));assert.equal(latest.semester_fee_cents,62000);assert.equal(latest.seat_requirement,'carseat')
    assert.equal(rows.find(row=>row.id===id(70)).status,'approved','original status and price history retained')
    assert.ok(rows.find(row=>row.id===id(70)).superseded_at)
    const stale=await submit(id(60),'booster',id(70),conflict.existing.updatedAt)
    assert.equal(stale.requires_confirmation,true);assert.equal(stale.existing.id,replaced.id,'stale confirmation cannot replace a newer request')
    await assert.rejects(db.query("insert into transport_requests(parent_id,student_id,school_name,service_type) values($1,$2,'School','pickup')",[id(1),id(10)]),/permission denied/)
    await identity(2)
    const shared=await submit();assert.equal(shared.existing.id,replaced.id,'both managing parents see the same current request')
    await submit(id(60),'no_need',shared.existing.id,shared.existing.updatedAt)
    for(const n of [3,4]) {await identity(n);await assert.rejects(submit(),/权限/)}
    await system()
    await assert.rejects(db.query("insert into transport_requests(parent_id,student_id,term_id,destination_id,school_name,service_type,seat_requirement,semester_fee_cents) values($1,$2,$3,$4,'School','pickup','booster',52000)",[id(1),id(10),id(50),id(60)]),/unique|duplicate/)
    await db.exec(`update terms set status=case when id='${id(51)}' then 'active' else 'closed' end`)
    await identity(1)
    await assert.rejects(submit(),/当前开放/)
    await assert.rejects(submit(id(62),'booster',null,null,55000),/核对/)
    await rpc('confirm_student_term_review',[id(10),id(51)])
    const simultaneous=await Promise.all([submit(id(62),'booster',null,null,55000),submit(id(62),'booster',null,null,55000)])
    assert.equal(simultaneous.filter(result=>result.requires_confirmation).length,1,'repeated submissions need confirmation instead of creating another request')
    const newTerm=simultaneous.find(result=>!result.requires_confirmation)
    assert.equal(newTerm.replaced,false,'new term gets independent request')
    assert.equal((await db.query('select count(*)::int as n from transport_requests where superseded_at is null')).rows[0].n,2)
    await system()
    const withdrawalMigration=await sql('migrations/20261205120000_parent_withdrawals.sql')
    await db.exec(withdrawalMigration);await db.exec(withdrawalMigration)
    await db.exec(`insert into applications(id,parent_id,student_id,term_id,status,parent_notes,admin_notes,review_started_at) values('${id(80)}','${id(1)}','${id(10)}','${id(51)}','under_review','Keep parent note','Keep school note',now()-interval '1 month');
      insert into invoices(id,parent_id,student_id,application_id,total_cents,status) values('${id(90)}','${id(1)}','${id(10)}','${id(80)}',10000,'unpaid');`)
    const applicationBefore=(await db.query('select * from applications where id=$1',[id(80)])).rows[0]
    for(const n of [3,4]) {
      await identity(n)
      for(const [name,requestId] of [['withdraw_parent_application',id(80)],['withdraw_parent_transport_request',newTerm.id]]) await assert.rejects(rpc(name,[requestId]),/权限/)
    }
    await identity(2)
    assert.equal((await rpc('withdraw_parent_application',[id(80)])).withdrawn,true,'shared manager can withdraw during school review without a deadline')
    const applicationAfter=(await db.query('select * from applications where id=$1',[id(80)])).rows[0]
    assert.deepEqual({...applicationAfter,status:applicationBefore.status,updated_at:applicationBefore.updated_at},applicationBefore,'withdrawal changes only status and update time')
    assert.equal((await rpc('withdraw_parent_application',[id(80)])).withdrawn,true,'repeat withdrawal is idempotent')
    for(const status of ['accepted','waitlisted','declined','payment_open','invoiced','paid','enrolled']) {
      await system();await db.query('update applications set status=$1,decided_at=now() where id=$2',[status,id(80)])
      await identity(1)
      assert.equal((await rpc('withdraw_parent_application',[id(80)])).contact_school,true)
      assert.equal((await db.query('select status from applications where id=$1',[id(80)])).rows[0].status,status)
    }
    await system();await db.query("update applications set status='submitted' where id=$1",[id(80)])
    await identity(1);assert.equal((await rpc('withdraw_parent_application',[id(80)])).contact_school,true,'prior school decision cannot be bypassed by a status reset')
    await system();await db.query("update applications set status='submitted',decided_at=null where id=$1",[id(80)])
    await identity(1);assert.equal((await rpc('withdraw_parent_application',[id(80)])).withdrawn,true,'unreviewed submitted applications can be withdrawn')
    assert.equal((await rpc('withdraw_parent_transport_request',[newTerm.id])).withdrawn,true,'pending transport can be withdrawn')
    assert.equal((await rpc('withdraw_parent_transport_request',[newTerm.id])).withdrawn,true)
    await system();await db.query("update transport_requests set status='approved' where id=$1",[newTerm.id])
    await identity(1);assert.equal((await rpc('withdraw_parent_transport_request',[newTerm.id])).contact_school,true,'approved transport requires school contact')
    assert.equal((await rpc('withdraw_parent_transport_request',[id(70)])).contact_school,true,'superseded history cannot be changed')
    await system()
    const invoice=(await db.query('select total_cents,paid_cents,status from invoices where id=$1',[id(90)])).rows[0]
    assert.deepEqual(invoice,{total_cents:10000,paid_cents:0,status:'unpaid'},'withdrawals never alter billing history')
    await db.exec('reset role;set role anon');await assert.rejects(submit(),/permission denied/)
    await assert.rejects(rpc('withdraw_parent_application',[id(80)]),/permission denied/)
    await system()
    await db.exec(`insert into courses(id,term_id,title,category,eligible_grades,status,semester_tuition_cents) values('${id(100)}','${id(51)}','Music','音乐',array['Grade 1'],'open',10000),('${id(101)}','${id(51)}','Camp','Camp',array['Grade 1'],'open',20000);`)
    await identity(1)
    const legacyChild=await rpc('save_my_student',[JSON.stringify({full_name:'Legacy bundle child',grade:'Grade 1',elementary_school:'School',pediatrician_name:'Clinic',pediatrician_phone:'555',allergies:'None',emergency_contacts:[{name:'Aunt',phone:'555',relationship:'Aunt'}],review_term_id:id(51),confirm_term_review:true}),null])
    await db.query("insert into applications(id,parent_id,student_id,term_id,status) values($1,$2,$3,$4,'submitted')",[id(110),id(1),legacyChild.id,id(51)])
    await db.query('insert into application_course_choices(application_id,course_id) values($1,$2),($1,$3)',[id(110),id(100),id(101)])
    await system()
    const historyMigration=await sql('migrations/20261205130000_request_history_and_resubmission.sql')
    await db.exec(historyMigration);await db.exec(historyMigration)
    let separated=(await db.query('select a.id,a.status,count(c.id)::int as choices from applications a join application_course_choices c on c.application_id=a.id where a.student_id=$1 group by a.id',[legacyChild.id])).rows
    assert.equal(separated.length,2);assert.ok(separated.every(a=>a.choices===1&&a.status==='submitted'),'existing unbilled bundle splits into one application per course')
    const baselineCount=(await db.query("select count(*)::int as n from parent_request_events where event_type='baseline'")).rows[0].n
    assert.ok(baselineCount>=2)
    await identity(1)
    const courseSubmit=(course,note='Original note')=>rpc('submit_parent_course_application',[id(10),id(course),note,true])
    const music=await courseSubmit(100),camp=await courseSubmit(101)
    assert.notEqual(music.id,camp.id,'each course and Camp has independent application')
    assert.equal((await courseSubmit(100)).id,music.id,'repeated course submit is idempotent')
    assert.equal((await rpc('withdraw_parent_application',[music.id])).withdrawn,true)
    assert.equal((await db.query('select status from applications where id=$1',[camp.id])).rows[0].status,'submitted','withdrawal cannot cancel sibling course')
    const resubmitted=await courseSubmit(100,'Changed note')
    assert.notEqual(resubmitted.id,music.id);assert.equal(resubmitted.resubmitted,true)
    const old=(await db.query('select * from applications where id=$1',[music.id])).rows[0]
    assert.equal(old.status,'withdrawn');assert.ok(old.superseded_at);assert.equal(old.parent_notes,'Original note')
    let events=(await db.query("select * from parent_request_events where student_id=$1 and request_kind='course' and event_type<>'baseline' order by id",[id(10)])).rows
    assert.equal(events.filter(e=>e.event_type==='submitted'&&e.request_id===music.id).length,1)
    assert.equal(events.filter(e=>e.event_type==='withdrawn'&&e.request_id===music.id).length,1)
    assert.ok(events.every(e=>e.occurred_at&&e.snapshot.courses.length===1))
    assert.equal(events.find(e=>e.event_type==='withdrawn'&&e.request_id===music.id).snapshot.note,'Original note')
    await assert.rejects(db.query("update parent_request_events set event_type='withdrawn'"),/permission denied/)
    await assert.rejects(db.query('insert into application_course_choices(application_id,course_id) values($1,$2)',[resubmitted.id,id(101)]),/单独申请/)
    await identity(3)
    assert.ok((await db.query('select id from parent_request_events where student_id=$1',[id(10)])).rows.length>0,'view-only guardian may read history')
    await assert.rejects(courseSubmit(100),/权限/)
    await identity(4);assert.equal((await db.query('select id from parent_request_events where student_id=$1',[id(10)])).rows.length,0,'unrelated family cannot see history')
    await identity(2);await rpc('withdraw_parent_application',[camp.id])
    assert.equal((await db.query('select status from applications where id=$1',[resubmitted.id])).rows[0].status,'submitted')
    await courseSubmit(101,'New Camp attempt')
    await system();await db.query("update courses set title='Renamed Music' where id=$1",[id(100)])
    await identity(1)
    events=(await db.query("select snapshot from parent_request_events where request_id=$1 and event_type='submitted'",[music.id])).rows
    assert.equal(events[0].snapshot.courses[0].title,'Music','history freezes the title from that submission')
    // A withdrawn bus request can restart without an overwrite confirmation.
    await system();await db.query("update transport_requests set status='pending' where id=$1",[newTerm.id])
    await identity(1);await rpc('withdraw_parent_transport_request',[newTerm.id])
    const newBus=await submit(id(62),'booster',null,null,55000)
    assert.equal(newBus.requires_confirmation,false);assert.equal(newBus.replaced,false);assert.notEqual(newBus.id,newTerm.id)
    const busHistory=(await db.query("select event_type,occurred_at from parent_request_events where request_id in ($1,$2)",[newTerm.id,newBus.id])).rows
    assert.ok(busHistory.some(e=>e.event_type==='withdrawn'));assert.ok(busHistory.some(e=>e.event_type==='submitted'));assert.ok(busHistory.every(e=>e.occurred_at))
    await system()
    const waitlistMigration=await sql('migrations/20261205140000_transport_waitlist.sql')
    await db.exec(waitlistMigration);await db.exec(waitlistMigration)
    await db.query("update profiles set role='admin' where id=$1",[id(4)])
    await db.query(`insert into students(id,parent_id,full_name,grade,elementary_school,pediatrician_name,pediatrician_phone,allergies,emergency_contact_name,emergency_contact_phone,emergency_contact_relationship)
      values($1,$2,'Other Child','Grade 1','School A','Clinic','555','None','Aunt','555','Aunt')`,[id(11),id(2)])
    await identity(2);await rpc('confirm_student_term_review',[id(11),id(51)])
    await system()
    await db.query("insert into transport_requests(id,parent_id,student_id,destination_id,school_name,service_type,seat_requirement,status,semester_fee_cents) values($1,$2,$3,$4,'School A','pickup','booster','pending',55000)",[id(81),id(2),id(11),id(62)])
    await identity(4)
    await db.query("update transport_requests set status='waitlisted' where id=$1",[id(81)])
    await db.query("update transport_requests set status='waitlisted' where id=$1",[newBus.id])
    let positions=await rpc('my_transport_waitlist_positions')
    assert.equal(positions[id(81)],1);assert.equal(positions[newBus.id],2)
    const timestamp=(await db.query('select waitlisted_at from transport_requests where id=$1',[newBus.id])).rows[0].waitlisted_at
    await db.query("update transport_requests set admin_notes='Follow up',waitlisted_at='2000-01-01' where id=$1",[newBus.id])
    assert.deepEqual((await db.query('select waitlisted_at from transport_requests where id=$1',[newBus.id])).rows[0].waitlisted_at,timestamp,'unrelated edits cannot jump the queue')
    await identity(1)
    assert.deepEqual(await rpc('my_transport_waitlist_positions'),{[newBus.id]:2},'parent sees true global rank without another child request ID')
    await assert.rejects(rpc('cancel_transport_seat',[newBus.id]),/只有管理员/)
    assert.equal((await rpc('withdraw_parent_transport_request',[newBus.id])).contact_school,true,'school waitlist decisions require school withdrawal')
    await identity(3)
    assert.deepEqual(await rpc('my_transport_waitlist_positions'),{[newBus.id]:2},'shared viewer can see the child rank')
    await identity(4)
    await assert.rejects(rpc('cancel_transport_seat',[newBus.id]),/只有已通过/)
    await db.query("update transport_requests set status='approved' where id=$1",[id(81)])
    assert.equal((await rpc('my_transport_waitlist_positions'))[newBus.id],1,'promotions close the rank gap')
    await db.query("update transport_requests set status='active' where id=$1",[newBus.id])
    const bills=(await db.query('select * from invoices order by id')).rows
    await rpc('cancel_transport_seat',[newBus.id]);await rpc('cancel_transport_seat',[newBus.id])
    const cancelled=(await db.query('select status,cancelled_at from transport_requests where id=$1',[newBus.id])).rows[0]
    assert.equal(cancelled.status,'cancelled');assert.ok(cancelled.cancelled_at)
    assert.equal((await db.query('select cancelled_after_payment from transport_requests where id=$1',[newBus.id])).rows[0].cancelled_after_payment,false)
    assert.deepEqual((await db.query('select * from invoices order by id')).rows,bills,'cancellation preserves all financial records')
    await db.query(`insert into invoices(id,parent_id,student_id,term_id,transport_request_id,item_key,label,total_cents,paid_cents,status)
      values($1,$2,$3,$4,$5,'test-paid-bus','School A 校车',55000,55000,'paid')`,[id(190),id(2),id(11),id(51),id(81)])
    assert.equal((await rpc('my_transport_payment_states'))[id(81)].paid,true)
    await rpc('cancel_transport_seat',[id(81)])
    assert.equal((await db.query('select cancelled_after_payment from transport_requests where id=$1',[id(81)])).rows[0].cancelled_after_payment,true)
    await db.query("update invoices set status='void',paid_cents=0 where id=$1",[id(190)])
    await db.query("update transport_requests set admin_notes='Later refund' where id=$1",[id(81)])
    assert.equal((await db.query('select cancelled_after_payment from transport_requests where id=$1',[id(81)])).rows[0].cancelled_after_payment,true,'later financial edits cannot change payment-at-cancellation snapshot')
    await identity(1)
    const cancelledHistory=(await db.query("select * from parent_request_events where request_id=$1 and event_type='seat_cancelled'",[newBus.id])).rows
    assert.equal(cancelledHistory.length,1,'repeat clicks do not add duplicate cancellation history')
    assert.equal(cancelledHistory[0].snapshot.status,'cancelled');assert.ok(cancelledHistory[0].occurred_at)
    assert.equal(cancelledHistory[0].snapshot.cancelled_after_payment,false)
    assert.equal((await rpc('my_transport_payment_states'))[id(81)],undefined,'families cannot inspect another child payment state')
    await db.exec('reset role;set role anon');await assert.rejects(db.query('select * from parent_request_events'),/permission denied/)
    await assert.rejects(rpc('my_transport_waitlist_positions'),/permission denied/)
  } finally {await db.close()}
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {resolveTransportDestination} from '../src/transportPricing.js'

test('Transport quotes use only the active term destination and match legacy school names',()=>{
  const old={id:'old',term_id:'old-term',school_name:'Cactus Ranch Elementary',semester_fee_cents:47000,monthly_fee_cents:11000}
  const current={id:'current',term_id:'spring',school_name:'Cactus Ranch Elementary School',semester_fee_cents:52000,monthly_fee_cents:null}
  const other={id:'other',term_id:'spring',school_name:'Elsa England Elementary School',semester_fee_cents:42500,monthly_fee_cents:null}
  const all=[old,current,other]
  assert.equal(resolveTransportDestination(all,'spring','Cactus Ranch Elementary'),current)
  assert.equal(resolveTransportDestination(all,'spring','Cactus Ranch'),current)
  assert.equal(resolveTransportDestination(all,'spring','Other School','other'),other)
  assert.equal(resolveTransportDestination(all,'spring','Cactus Ranch','old'),null,'explicit stale destination cannot silently choose another')
  assert.equal(resolveTransportDestination(all,'spring','Unknown School'),null)
  assert.equal(resolveTransportDestination([old],'spring','Cactus Ranch'),null,'old term prices never become a fallback')
})

test('Database rejects stale or missing transport quotes and preserves earlier request prices',async()=>{
  const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;`)
    const sql=async name=>(await readFile(new URL(`../supabase/${name}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
    await db.exec(await sql('schema.sql'))
    await db.exec(await sql('migrations/20261204010400_transport_destinations.sql'))
    await db.exec(await sql('migrations/20261205090000_current_transport_quotes.sql'));await db.exec(await sql('migrations/20261205090000_current_transport_quotes.sql'))
    await db.exec(`insert into auth.users values('${id(1)}'),('${id(2)}');
      insert into profiles(id,role,full_name) values('${id(1)}','admin','Admin'),('${id(2)}','parent','Parent');
      insert into terms(id,name,year,season,starts_on,ends_on,status) values('${id(3)}','Spring',2027,'spring','2027-01-01','2027-05-31','active'),('${id(4)}','Fall',2026,'fall','2026-08-01','2026-12-31','closed');
      insert into students(id,parent_id,full_name,grade) values('${id(5)}','${id(2)}','Child','Grade 1');
      insert into transport_destinations(id,term_id,school_name,semester_fee_cents,monthly_fee_cents) values('${id(6)}','${id(3)}','Cactus Ranch Elementary School',52000,null),('${id(7)}','${id(4)}','Cactus Ranch Elementary',47000,11000);
      grant usage on schema public,auth to authenticated;grant select,insert on transport_requests to authenticated;grant select on students to authenticated;`)
    const parent=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(2)]);await db.exec('set role authenticated')}
    const system=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)")}
    const request=async(destination,semester,monthly=null)=>(await db.query(`insert into transport_requests(parent_id,student_id,school_name,service_type,destination_id,semester_fee_cents,monthly_fee_cents,seat_requirement) values($1,$2,'Legacy child school','pickup',$3,$4,$5,'booster') returning *`,[id(2),id(5),destination,semester,monthly])).rows[0]
    await parent()
    await assert.rejects(()=>request(id(6),null),/接送价格已更新/)
    await assert.rejects(()=>request(id(6),47000,11000),/接送价格已更新/)
    await assert.rejects(()=>request(id(6),52000,0),/接送价格已更新/)
    await assert.rejects(()=>request(null,52000),/请选择当前学期/)
    await assert.rejects(()=>request(id(7),47000,11000),/不属于当前开放/)
    const first=await request(id(6),52000);assert.equal(first.school_name,'Cactus Ranch Elementary School');assert.equal(first.semester_fee_cents,52000);assert.equal(first.monthly_fee_cents,null)
    await system();await db.query('update transport_destinations set semester_fee_cents=56000,monthly_fee_cents=13000 where id=$1',[id(6)])
    assert.equal((await db.query('select semester_fee_cents from transport_requests where id=$1',[first.id])).rows[0].semester_fee_cents,52000,'admin edits never reprice an earlier request')
    await parent();await assert.rejects(()=>request(id(6),52000),/接送价格已更新/)
    const latest=await request(id(6),56000,13000);assert.equal(latest.semester_fee_cents,56000);assert.equal(latest.monthly_fee_cents,13000)
    await system();await db.query('update transport_destinations set monthly_fee_cents=0 where id=$1',[id(6)])
    await parent();assert.equal((await request(id(6),56000,0)).monthly_fee_cents,0)
    await system();await db.query("update terms set status='closed' where id=$1",[id(3)]);await db.query("update transport_requests set status='cancelled' where id=$1",[first.id]);assert.equal((await db.query('select semester_fee_cents from transport_requests where id=$1',[first.id])).rows[0].semester_fee_cents,52000)
  } finally {await db.close()}
})

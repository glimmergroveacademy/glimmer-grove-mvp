import test from 'node:test'
import assert from 'node:assert/strict'
import { transportPricing, transportCharge } from '../src/transportPricing.js'
import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
test('Transport uses captured destination fees and falls back to semester when monthly absent', () => {
  assert.equal(transportCharge({semester_fee_cents:45000,monthly_fee_cents:11000},'monthly'),110)
  assert.equal(transportCharge({semesterFee:450,monthlyFee:null},'monthly'),450)
  assert.equal(transportCharge({semesterFee:450,monthlyFee:0},'monthly'),0)
})
test('Historical request prices remain readable without a configured destination', () => {
  assert.deepEqual(transportPricing({scheduleNote:'价格：$360 Full Semester / $85 per Month · 4.5 Months'}), {semester:360,monthly:85})
  assert.equal(transportCharge({semesterFee:500,monthlyFee:100,scheduleNote:'$1 Full Semester'},'semester'),500)
})

test('Destinations need no seat; parent applications require their own seat and snapshot prices', async () => {
  const db = new PGlite()
  const id = n => `00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role',true) $$;`)
    await db.exec((await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;',''))
    const migration = await readFile(new URL('../supabase/migrations/20261204010400_transport_destinations.sql',import.meta.url),'utf8')
    await db.exec(migration)
    await db.exec(migration)
    await db.exec(`insert into auth.users values('${id(1)}'),('${id(2)}');
      insert into profiles(id,role,full_name) values('${id(1)}','admin','Admin'),('${id(2)}','parent','Parent');
      insert into terms(id,name,year,season,starts_on,ends_on) values('${id(3)}','Spring',2027,'Spring','2027-01-01','2027-05-31');
      insert into students(id,parent_id,full_name,grade) values('${id(4)}','${id(2)}','Child','Grade 1');
      grant usage on schema public,auth to authenticated;
      grant select,insert on transport_requests to authenticated;
      grant select on students to authenticated;`)
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(2)])
    await db.exec('set role authenticated')
    const insert = `insert into transport_destinations(id,term_id,school_name,semester_fee_cents,monthly_fee_cents) values('${id(5)}','${id(3)}','Test School',50000,12000)`
    await assert.rejects(db.exec(insert),/row-level security/)
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(1)])
    await db.exec('set role authenticated')
    await db.exec(insert)
    await assert.rejects(db.exec(insert.replace(id(5),id(6)).replace('Test School',' test school ')),/unique/)
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(2)])
    await db.exec('set role authenticated')
    const application = `insert into transport_requests(id,parent_id,student_id,destination_id,school_name,service_type,semester_fee_cents,monthly_fee_cents,seat_requirement)
      values('${id(7)}','${id(2)}','${id(4)}','${id(5)}','Forged School','pickup',1,1,'booster')`
    await assert.rejects(db.exec(application.replace("'booster'",'null')),/请选择安全座椅类型/)
    await assert.rejects(db.exec(application.replace("'booster'","'invalid'")),/请选择安全座椅类型/)
    await db.exec(application)
    let row = (await db.query('select * from transport_requests')).rows[0]
    assert.equal(row.school_name,'Test School')
    assert.equal(row.semester_fee_cents,50000)
    assert.equal(row.monthly_fee_cents,12000)
    assert.equal(row.seat_requirement,'booster')
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(1)])
    await db.exec("update transport_destinations set semester_fee_cents=90000,monthly_fee_cents=null")
    row = (await db.query('select * from transport_requests')).rows[0]
    assert.equal(row.semester_fee_cents,50000)
    await db.exec("update terms set status='closed'")
    await assert.rejects(db.exec(`insert into transport_requests(parent_id,student_id,destination_id,school_name,service_type,seat_requirement) values('${id(2)}','${id(4)}','${id(5)}','School','pickup','no_need')`),/当前开放的学期/)
  } finally { await db.close() }
})

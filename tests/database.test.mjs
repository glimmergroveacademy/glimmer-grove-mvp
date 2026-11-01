import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
const root = fileURLToPath(new URL('..', import.meta.url))
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role',true) $$;`)
await db.exec((await readFile(`${root}/supabase/schema.sql`, 'utf8')).replace('create extension if not exists pgcrypto;', ''))
const migration = await readFile(`${root}/supabase/migrations/20261031_registration_credit_stripe.sql`, 'utf8')
await db.exec(migration)
await db.exec(migration)
const admin = '00000000-0000-0000-0000-000000000001'
const parent = '00000000-0000-0000-0000-000000000002'
const other = '00000000-0000-0000-0000-000000000003'
const student = '00000000-0000-0000-0000-000000000004'
const invoice = '00000000-0000-0000-0000-000000000005'
const request = '00000000-0000-0000-0000-000000000006'
await db.exec(`insert into auth.users values('${admin}'),('${parent}'),('${other}');
insert into profiles(id,role,full_name) values('${admin}','admin','Admin'),('${parent}','parent','Parent'),('${other}','parent','Other');
insert into students(id,parent_id,full_name,grade) values('${student}','${parent}','Child','Grade 1');
insert into invoices(id,parent_id,student_id,total_cents,base_amount_cents,status) values('${invoice}','${parent}','${student}',42000,42000,'unpaid');`)
async function identity(id, role = 'authenticated') {
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)", [id, role])
}
await identity(parent)
await assert.rejects(db.query('select adjust_family_credit($1,10000,$2,$3)', [parent,'test',request]), /Admin only/)
await identity(admin)
await db.query('select adjust_family_credit($1,10000,$2,$3)', [parent,'School credit',request])
await db.query('select adjust_family_credit($1,10000,$2,$3)', [parent,'School credit',request])
assert.equal((await db.query('select sum(amount_cents)::int as balance from family_credit_ledger')).rows[0].balance,10000)
await assert.rejects(db.query("select adjust_family_credit($1,-20000,'bad',gen_random_uuid())",[parent]), /negative/)
await identity(other)
await assert.rejects(db.query('select apply_family_credit($1,gen_random_uuid())',[invoice]), /unavailable/)
await identity(parent)
await db.query('select apply_family_credit($1,$2)',[invoice, '00000000-0000-0000-0000-000000000007'])
await db.query('select apply_family_credit($1,$2)',[invoice, '00000000-0000-0000-0000-000000000007'])
assert.deepEqual((await db.query('select total_cents,credit_cents from invoices')).rows[0], {total_cents:32000,credit_cents:10000})
await db.query("update invoices set stripe_checkout_session_id='cs_test' where id=$1",[invoice])
await assert.rejects(db.query('select apply_family_credit($1,gen_random_uuid())',[invoice]), /active card checkout/)
await assert.rejects(db.query('update invoices set total_cents=1 where id=$1',[invoice]), /Cancel/)
await assert.rejects(db.query("insert into payments(invoice_id,provider,amount_cents) values($1,'manual',100)",[invoice]), /Cancel/)
await identity('', 'service_role')
await assert.rejects(db.query("select record_stripe_invoice_payment('evt_bad','cs_test',$1,1)",[invoice]), /mismatch/)
await db.query("select record_stripe_invoice_payment('evt_ok','cs_test',$1,32000)",[invoice])
await db.query("select record_stripe_invoice_payment('evt_ok','cs_test',$1,32000)",[invoice])
await db.query("select record_stripe_invoice_payment('evt_other','cs_test',$1,32000)",[invoice])
assert.equal((await db.query('select count(*)::int as n from payments')).rows[0].n,1)
assert.deepEqual((await db.query('select status,paid_cents,total_cents from invoices')).rows[0], {status:'paid',paid_cents:32000,total_cents:32000})
await identity(parent)
await db.exec('grant usage on schema public,auth to authenticated; set role authenticated')
assert.equal((await db.query('select count(*)::int as n from family_credit_ledger')).rows[0].n,2)
await assert.rejects(db.query("insert into family_credit_ledger(parent_id,amount_cents,reason,request_id) values($1,100,'fake',gen_random_uuid())",[parent]), /permission denied/)
await assert.rejects(db.query("select record_stripe_invoice_payment('forged','cs_test',$1,32000)",[invoice]), /permission denied/)
await db.exec('reset role')
await identity(other)
await db.exec('set role authenticated')
assert.equal((await db.query('select count(*)::int as n from family_credit_ledger')).rows[0].n,0)
await db.close()
console.log('PASS: schema + rerunnable migration; admin grants, idempotent credit, nonnegative balance, ownership, checkout locks, webhook deduplication, RLS')

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('Gmail credentials and draft claims are inaccessible to browser roles and enforce one claim per invoice version',async()=>{
  const db=new PGlite()
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;create table auth.users(id uuid primary key);create table public.invoices(id uuid primary key);
      insert into auth.users values('00000000-0000-0000-0000-000000000001');insert into public.invoices values('00000000-0000-0000-0000-000000000002');`)
    const migration=await readFile(new URL('../supabase/migrations/20261208020000_invoice_gmail_drafts.sql',import.meta.url),'utf8')
    await db.exec(migration);await db.exec(migration)
    for(const role of ['anon','authenticated']) {
      await db.exec(`reset role;set role ${role}`)
      await assert.rejects(db.query('select * from school_gmail_connection'),/permission denied/)
      await assert.rejects(db.query('select * from invoice_gmail_drafts'),/permission denied/)
      await assert.rejects(db.query("insert into school_gmail_connection(email,encrypted_refresh_token) values('glimmergroveacademy@gmail.com','fake-token')"),/permission denied/)
    }
    await db.exec('reset role;set role service_role')
    await db.query("insert into school_gmail_connection(email,encrypted_refresh_token) values('glimmergroveacademy@gmail.com','encrypted-test')")
    await assert.rejects(db.query("insert into school_gmail_connection(email,encrypted_refresh_token) values('other@gmail.com','encrypted-test')"),/check constraint/)
    const claim="insert into invoice_gmail_drafts(invoice_id,fingerprint,message_id,status) values('00000000-0000-0000-0000-000000000002','version-1','id@mail.gmail.com','creating')"
    await db.query(claim);await assert.rejects(db.query(claim),/unique constraint/)
    assert.equal((await db.query('select count(*)::int n from invoice_gmail_drafts')).rows[0].n,1)
  } finally {await db.close()}
})

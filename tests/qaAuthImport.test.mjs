import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('QA import repair normalizes nullable auth fields without changing passwords, identities or permissions',async()=>{
 const db=new PGlite(),repair=await readFile(new URL('../supabase/qa/normalize-auth-users.sql',import.meta.url),'utf8')
 try {
  await db.exec(`create schema auth;create schema qa_environment;create table qa_environment.schema_migrations(name text);
  create table auth.users(id uuid primary key,email text,encrypted_password text,role text,
   confirmation_token text,recovery_token text,email_change text,email_change_token_new text,email_change_token_current text,
   phone_change text,phone_change_token text,reauthentication_token text);
  insert into auth.users values('00000000-0000-0000-0000-000000000001','qa@example.test','unchanged-password-hash','authenticated',null,null,null,null,null,null,null,null),
   ('00000000-0000-0000-0000-000000000002','existing@example.test','existing-password-hash','authenticated','existing-confirmation','','','','','','','');`)
  await db.exec(repair);await db.exec(repair)
  const rows=(await db.query('select * from auth.users order by id')).rows
  assert.equal(rows[0].encrypted_password,'unchanged-password-hash');assert.equal(rows[0].role,'authenticated');assert.equal(rows[0].email,'qa@example.test')
  for(const key of ['confirmation_token','recovery_token','email_change','email_change_token_new','email_change_token_current','phone_change','phone_change_token','reauthentication_token'])assert.equal(rows[0][key],'')
  assert.equal(rows[1].confirmation_token,'existing-confirmation');assert.equal(rows[1].encrypted_password,'existing-password-hash')
  await db.exec('drop schema qa_environment cascade')
  await assert.rejects(db.exec(repair),/restricted to the QA database/)
  await db.exec('rollback')
 }finally{await db.close()}
})

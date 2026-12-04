import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('Missing teacher management policy reproduces the failure; repair permits only admins', async () => {
  const db = new PGlite()
  const id = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role',true) $$;`)
    const schema = await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8')
    await db.exec(schema.replace('create extension if not exists pgcrypto;', ''))
    await db.exec(`insert into auth.users values('${id(1)}'),('${id(2)}'),('${id(3)}');
      insert into profiles(id,role,full_name) values('${id(1)}','admin','Admin'),('${id(2)}','parent','Parent'),('${id(3)}','teacher','Teacher');
      grant usage on schema public,auth to authenticated,anon;
      grant select,insert,update,delete on teachers to authenticated;
      drop policy "admins manage teachers" on teachers;`)
    const identity = async user => {
      await db.exec('reset role')
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user])
      await db.exec('set role authenticated')
    }
    const insert = () => db.query("insert into teachers(id,full_name,email,phone) values($1,'Test Teacher','teacher@example.test','555-0100') returning id", [id(4)])
    await identity(id(1))
    await assert.rejects(insert(), /row-level security/)
    await db.exec('reset role')
    const migration = await readFile(new URL('../supabase/migrations/20261204010100_teacher_admin_permissions.sql', import.meta.url), 'utf8')
    await db.exec(migration)
    await db.exec(migration)
    await identity(id(1))
    assert.equal((await insert()).rows[0].id, id(4))
    for (const user of [id(2), id(3)]) {
      await identity(user)
      await assert.rejects(db.exec("insert into teachers(full_name,phone,email) values('Unauthorized','555-0100','unauthorized@example.test')"), /row-level security/)
      assert.equal((await db.query('select * from teachers')).rows.length, 1)
      assert.equal((await db.query("update teachers set full_name='Unauthorized' returning id")).rows.length, 0)
      assert.equal((await db.query('delete from teachers returning id')).rows.length, 0)
    }
    await identity(id(1))
    const updated = (await db.query("update teachers set full_name='Updated Teacher',email='updated@example.test',phone='+1 512 555 0123',wechat='teacher-wx',active=false returning *")).rows[0]
    assert.equal(updated.id,id(4))
    assert.equal(updated.full_name,'Updated Teacher')
    assert.equal(updated.email,'updated@example.test')
    assert.equal(updated.phone,'+1 512 555 0123')
    assert.equal(updated.wechat,'teacher-wx')
    assert.equal(updated.active,false)
    await assert.rejects(db.exec("update teachers set email='  '"), /teachers_email_required/)
    await assert.rejects(db.exec('update teachers set email=null'), /not-null/)
    await assert.rejects(db.exec("update teachers set phone='  '"), /teachers_phone_required/)
    await assert.rejects(db.exec('update teachers set phone=null'), /teachers_phone_required/)
    assert.equal((await db.query("update teachers set wechat='' returning wechat")).rows[0].wechat,'')
    await db.exec('reset role; alter table teachers drop constraint teachers_phone_required; update teachers set phone=null')
    const contactMigration = await readFile(new URL('../supabase/migrations/20261204010200_teacher_contact_details.sql', import.meta.url),'utf8')
    await db.exec(contactMigration)
    await db.exec(contactMigration)
    assert.equal((await db.query('select phone from teachers')).rows[0].phone,null)
    await assert.rejects(db.exec("insert into teachers(full_name,email) values('Missing Phone','missing@example.test')"), /teachers_phone_required/)
    await db.exec("update teachers set phone='555-0199'")
    await db.exec('reset role; set role anon')
    await assert.rejects(db.exec("insert into teachers(full_name,phone) values('Anonymous','555-0100')"), /permission denied/)
  } finally { await db.close() }
})

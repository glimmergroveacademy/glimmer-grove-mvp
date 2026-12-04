import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('Teachers edit only their own phone, WeChat and preferred name, with identity and parent data preserved', async () => {
  const db = new PGlite()
  const id = n => `00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  try {
    await db.exec(`create role anon;create role authenticated;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;`)
    const schema = await readFile(new URL('../supabase/schema.sql', import.meta.url),'utf8')
    await db.exec(schema.replace('create extension if not exists pgcrypto;',''))
    await db.exec(await readFile(new URL('../supabase/migrations/20261204010300_teacher_invitations.sql',import.meta.url),'utf8'))
    const migration = await readFile(new URL('../supabase/migrations/20261204020100_teacher_self_profile.sql',import.meta.url),'utf8')
    await db.exec(migration)
    await db.exec(migration)
    await db.exec(`insert into auth.users(id,email,email_confirmed_at) values ${[1,2,3,4,5].map(n=>`('${id(n)}','account${n}@example.test',now())`).join(',')};
      insert into profiles(id,role,full_name,email,phone) values
        ('${id(1)}','admin','Admin','account1@example.test','parent-phone'),
        ('${id(2)}','parent','Parent Teacher','account2@example.test','parent-phone'),
        ('${id(3)}','teacher','Other Teacher','account3@example.test','parent-phone'),
        ('${id(4)}','parent','Inactive Teacher','account4@example.test','parent-phone'),
        ('${id(5)}','parent','Parent Only','account5@example.test','parent-phone');
      insert into teachers(id,profile_id,full_name,email,phone,active,invitation_id,invitation_accepted_at) values
        ('${id(11)}','${id(2)}','Parent Teacher','account2@example.test','555-0100',true,'${id(91)}',now()),
        ('${id(12)}','${id(3)}','Other Teacher','account3@example.test','555-0101',true,'${id(92)}',now()),
        ('${id(13)}','${id(4)}','Inactive Teacher','account4@example.test','555-0102',false,null,null);
      insert into students(id,parent_id,full_name,grade) values('${id(21)}','${id(2)}','Child','Grade 1');
      insert into invoices(id,parent_id,student_id,total_cents,status) values('${id(31)}','${id(2)}','${id(21)}',10000,'unpaid');
      grant usage on schema public,auth to authenticated,anon;
      grant select,insert,update,delete on teachers,profiles to authenticated;`)
    const before = (await db.query('select * from teachers where id=$1',[id(11)])).rows[0]
    const otherBefore = (await db.query('select * from teachers where id=$1',[id(12)])).rows[0]
    const profileBefore = (await db.query('select * from profiles where id=$1',[id(2)])).rows[0]
    const identity = async user => {
      await db.exec('reset role')
      await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[user])
      await db.exec('set role authenticated')
    }
    const save = (phone, wechat='', preferred='') => db.query('select update_my_teacher_profile($1,$2,$3) as profile',[phone,wechat,preferred])
    await identity(id(2))
    const saved = (await save(' +1 512 555 0199 ',' new-wx ',' Mrs. Shen ')).rows[0].profile
    assert.equal(saved.id,id(11))
    assert.equal(saved.phone,'+1 512 555 0199')
    assert.equal(saved.wechat,'new-wx')
    assert.equal(saved.preferred_name,'Mrs. Shen')
    const stored = (await db.query('select * from teachers where id=$1',[id(11)])).rows[0]
    for (const key of Object.keys(before).filter(key=>!['phone','wechat','preferred_name','updated_at'].includes(key))) assert.deepEqual(stored[key],before[key],key)
    assert.deepEqual((await db.query('select * from teachers where id=$1',[id(12)])).rows[0],otherBefore)
    assert.deepEqual((await db.query('select * from profiles where id=$1',[id(2)])).rows[0],profileBefore)
    for (const phone of ['', '   ', null]) await assert.rejects(save(phone), /请填写老师电话/)
    const cleared=(await save('555-0199')).rows[0].profile
    assert.equal(cleared.wechat,'')
    assert.equal(cleared.preferred_name,'')
    for (const sql of [
      `update teachers set full_name='Changed' where id='${id(11)}' returning id`,
      `update teachers set email='changed@example.test' where id='${id(11)}' returning id`,
      `update teachers set active=false where id='${id(11)}' returning id`,
      `update teachers set phone='Other' where id='${id(12)}' returning id`
    ]) assert.equal((await db.query(sql)).rows.length,0)
    await assert.rejects(db.exec(`select update_my_teacher_profile(p_phone=>'555',p_teacher_id=>'${id(12)}')`),/does not exist/)
    await assert.rejects(db.exec("select update_my_teacher_profile(p_phone=>'555',p_email=>'changed@example.test')"),/does not exist/)
    for (const user of [id(4), id(5)]) { await identity(user); await assert.rejects(save('555-0199'),/本人老师资料/) }
    await identity(id(1))
    await db.query('update teachers set active=false where id=$1',[id(11)])
    await identity(id(2))
    await assert.rejects(save('555-0199'),/本人老师资料/)
    await db.exec('reset role')
    assert.equal((await db.query('select count(*)::int as n from students')).rows[0].n,1)
    assert.equal((await db.query('select total_cents from invoices')).rows[0].total_cents,10000)
    await db.exec('set role anon')
    await assert.rejects(save('555-0199'),/permission denied/)
  } finally { await db.close() }
})

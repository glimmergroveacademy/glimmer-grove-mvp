import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { sendParentInvitation } from '../src/server/parentInvitations.js'

test('Parent invitations require complete verified profiles and expose only reciprocal email history', async () => {
  const db = new PGlite()
  const id = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create table public.profiles(id uuid primary key,full_name text,phone text,parent_profile_completed_at timestamptz);
      insert into auth.users values ('${id(1)}','sender@example.test',now()),('${id(2)}','recipient@example.test',now()),('${id(3)}','stranger@example.test',now()),('${id(4)}','unverified@example.test',null);
      insert into profiles values ('${id(1)}','Sender','555',null),('${id(2)}','Recipient','666',now()),('${id(4)}','Unverified','777',now());
      grant usage on schema public,auth to anon,authenticated;`)
    const migration = await readFile(new URL('../supabase/migrations/20261204040000_parent_invitations.sql', import.meta.url), 'utf8')
    await db.exec(migration); await db.exec(migration)
    const identity = async n => {
      await db.exec('reset role')
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id(n)])
      await db.exec('set role authenticated')
    }
    const reserve = email => db.query('select reserve_parent_invitation($1) as result', [email])
    const history = async () => (await db.query('select my_parent_invitation_records() as result')).rows[0].result
    await identity(1)
    await assert.rejects(reserve('recipient@example.test'), /完整的本人资料/)
    await db.exec(`reset role;update profiles set parent_profile_completed_at=now() where id='${id(1)}'`)
    await identity(1)
    for (const email of [null,'','abc','a\nb@example.test','abc@example.test\r\nBcc:other@example.test']) await assert.rejects(reserve(email), /有效的家长邮箱/)
    await assert.rejects(reserve(' SENDER@EXAMPLE.TEST '), /自己/)
    const invitation = (await reserve(' RECIPIENT@EXAMPLE.TEST ')).rows[0].result
    assert.equal(invitation.email, 'recipient@example.test')
    assert.deepEqual(await history(), [])
    await assert.rejects(reserve('second@example.test'), /一分钟/)
    await assert.rejects(db.query('select * from parent_invitations'), /permission denied/)
    await identity(3)
    await assert.rejects(db.query('select finish_parent_invitation($1,true)', [invitation.id]), /无效/)
    assert.deepEqual(await history(), [])
    await identity(1)
    await db.query('select finish_parent_invitation($1,true)', [invitation.id])
    const sent = await history()
    assert.equal(sent.length, 1);assert.equal(sent[0].direction, 'sent');assert.equal(sent[0].email, 'recipient@example.test')
    assert.deepEqual(Object.keys(sent[0]).sort(), ['direction','email','id','sent_at'])
    await identity(2)
    const received = await history()
    assert.equal(received[0].direction, 'received');assert.equal(received[0].email, 'sender@example.test')
    // Reciprocal history is visible without creating or editing a second profile.
    const reply = (await reserve('sender@example.test')).rows[0].result
    await db.query('select finish_parent_invitation($1,true)', [reply.id])
    assert.equal((await history()).length, 2)
    await identity(1)
    await db.exec(`reset role;update parent_invitations set requested_at=now()-interval '2 minutes' where sender_id='${id(1)}';set role authenticated`)
    const failed = (await reserve('failed@example.test')).rows[0].result
    await db.query('select finish_parent_invitation($1,false)', [failed.id])
    assert.equal((await history()).length, 2)
    for (let n=0;n<3;n++) {
      await db.exec(`reset role;update parent_invitations set requested_at=now()-interval '2 minutes' where sender_id='${id(1)}';set role authenticated`)
      await reserve(`target${n}@example.test`)
    }
    await db.exec(`reset role;update parent_invitations set requested_at=now()-interval '2 minutes' where sender_id='${id(1)}';set role authenticated`)
    await assert.rejects(reserve('limit@example.test'), /上限/)
    await identity(4);await assert.rejects(reserve('other@example.test'), /邮箱验证/);await assert.rejects(history(), /验证邮箱/)
    await db.exec('reset role;set role anon');await assert.rejects(reserve('other@example.test'), /permission denied/)
    await db.exec('reset role')
    assert.deepEqual((await db.query('select full_name,phone from profiles order by id')).rows, [
      {full_name:'Sender',phone:'555'},{full_name:'Recipient',phone:'666'},{full_name:'Unverified',phone:'777'}
    ])
  } finally { await db.close() }
})

test('Mail failures are recorded, existing passwords remain unchanged, and profile errors prevent mail', async () => {
  for (const failure of ['reserve', 'mail', 'record', null]) {
    const calls=[]
    const caller={ rpc: async (name,args) => {
      calls.push({name,args})
      if (name==='reserve_parent_invitation') return failure==='reserve' ? {error:new Error('资料不完整')} : {data:{id:'invitation-id',email:'recipient@example.test'}}
      return failure==='record' ? {error:new Error('record failed')} : {}
    }}
    const mailer={auth:{signInWithOtp:async args=>{calls.push({name:'mail',args});return failure==='mail'?{error:new Error('SMTP failed')}:{} }}}
    const run=()=>sendParentInvitation({caller,mailer,email:'recipient@example.test',studentIds:['selected-child'],siteUrl:'https://school.example.test'})
    if (failure) await assert.rejects(run(), failure==='reserve'?/资料不完整/:failure==='mail'?/SMTP failed/:/记录更新失败/)
    else assert.deepEqual(await run(),{sent:true})
    assert.equal(calls.some(c=>c.name==='mail'),failure!=='reserve')
    assert.deepEqual(calls[0].args,{p_email:'recipient@example.test',p_student_ids:['selected-child'],p_permission:'view'})
    if (failure!=='reserve') {
      assert.deepEqual(calls[1].args,{email:'recipient@example.test',options:{shouldCreateUser:true,emailRedirectTo:'https://school.example.test/parent-join'}})
      assert.equal(calls[2].args.p_sent,failure!=='mail')
    }
  }
})

test('Parent portal has no login-email change action', async () => {
  const app=await readFile(new URL('../app.js',import.meta.url),'utf8')
  const client=await readFile(new URL('../src/supabaseClient.js',import.meta.url),'utf8')
  assert.doesNotMatch(app,/parent-email-form|parent-profile-new-email|requestParentEmailChange/)
  assert.doesNotMatch(client,/requestParentEmailChange/)
})

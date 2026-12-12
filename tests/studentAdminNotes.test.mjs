import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('Import provenance moves out of family notes; only admins can read or change private notes',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const imported='2027春季报名表导入（Excel 第13行）。儿医、紧急联系人关系等缺失信息待家长补全；尚未确认本学期资料。'
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create table public.students(id uuid primary key,notes text not null default '');
      create function public.is_admin() returns boolean language sql stable as $$select current_setting('test.role',true)='admin'$$;
      grant usage on schema public to anon,authenticated;
      grant select on public.students to anon,authenticated;`)
    await db.query('insert into students values($1,$2),($3,$4),($5,$6)',[id(1),imported,id(2),`Parent instruction\n${imported}\nCall before pickup`,id(3),'2027春季家长自己填写的注意事项'])
    await db.exec(await readFile(new URL('../supabase/migrations/20261212040000_student_admin_notes.sql',import.meta.url),'utf8'))
    assert.deepEqual((await db.query('select notes from students order by id')).rows.map(r=>r.notes),['','Parent instruction\n\nCall before pickup','2027春季家长自己填写的注意事项'])
    for(const role of ['parent','teacher']) {
      await db.query("select set_config('test.role',$1,false)",[role]);await db.exec('set role authenticated')
      assert.deepEqual((await db.query('select * from student_admin_notes')).rows,[])
      await assert.rejects(()=>db.query('insert into student_admin_notes(student_id,notes) values($1,$2)',[id(3),'Forged']),/row-level security/)
      assert.equal((await db.query("update student_admin_notes set notes='Forged' returning *")).rows.length,0)
      await db.exec('reset role')
    }
    await db.query("select set_config('test.role','admin',false)");await db.exec('set role authenticated')
    assert.equal((await db.query('select * from student_admin_notes')).rows.length,2)
    await db.query('update student_admin_notes set notes=$1 where student_id=$2',['Private followup',id(1)])
    assert.equal((await db.query('select notes from student_admin_notes where student_id=$1',[id(1)])).rows[0].notes,'Private followup')
    assert.equal((await db.query('select notes from students where id=$1',[id(1)])).rows[0].notes,'')
    await db.exec('reset role;set role anon')
    await assert.rejects(()=>db.query('select * from student_admin_notes'),/permission denied/)
  } finally {await db.close()}
})

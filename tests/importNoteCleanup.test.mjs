import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('Remove spreadsheet provenance across notes, preserving health reminders, selections, seat requirements and school messages',async()=>{
  const db=new PGlite()
  const migration=await readFile(new URL('../supabase/migrations/20261212060000_remove_import_provenance_notes.sql',import.meta.url),'utf8')
  try {
    await db.exec(`create table students(id int,notes text);
      create table student_admin_notes(id int,notes text,updated_at timestamptz);
      create table applications(id int,parent_notes text,admin_notes text,status text);
      create table transport_requests(id int,schedule_note text,admin_notes text,status text);
      insert into students values(1,'2027春季报名表导入（Excel 第13行）。儿医、紧急联系人关系等缺失信息待家长补全；尚未确认本学期资料。'),(2,'Please call before pickup.'),(3,'春季报名表第 6 行导入；'),(4,'春季报名表填写的电话已确认。'),(5,null);
      insert into student_admin_notes values(1,'由学校从春季报名表第 6 行导入；资料尚待家长补全确认。',now()),(2,'沟通记录：家长要求周三接走。',now());
      insert into applications values(1,E'付款偏好：一次性付清\\n原报名选择：Art Includes materials。','由学校从春季报名表第 6 行导入；资料尚待家长补全确认。','accepted');
      insert into transport_requests values(1,'春季报名表第 6 行导入；座椅选择：Booster。','由学校从春季报名表导入，尚待审核及家长补全资料。','approved');`)
    await db.query('insert into students values(6,$1)',['  Preserve user whitespace  '])
    await db.exec(migration)
    assert.deepEqual((await db.query('select notes from students order by id')).rows.map(r=>r.notes),['儿医、紧急联系人关系等缺失信息待家长补全；尚未确认本学期资料。','Please call before pickup.','','春季报名表填写的电话已确认。',null,'  Preserve user whitespace  '])
    assert.deepEqual((await db.query('select notes from student_admin_notes order by id')).rows.map(r=>r.notes),['资料尚待家长补全确认。','沟通记录：家长要求周三接走。'])
    assert.deepEqual((await db.query('select * from applications')).rows,[{id:1,parent_notes:'付款偏好：一次性付清\n原报名选择：Art Includes materials。',admin_notes:'资料尚待家长补全确认。',status:'accepted'}])
    assert.deepEqual((await db.query('select * from transport_requests')).rows,[{id:1,schedule_note:'座椅选择：Booster。',admin_notes:'尚待审核及家长补全资料。',status:'approved'}])
    const before=JSON.stringify((await db.query('select * from student_admin_notes order by id')).rows)
    await db.exec(migration)
    assert.equal(JSON.stringify((await db.query('select * from student_admin_notes order by id')).rows),before,'repeat cleanup does not rewrite unchanged notes')
  } finally {await db.close()}
})

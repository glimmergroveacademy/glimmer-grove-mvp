import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {courseFees,selectedCourseFees,validateCourseFees} from '../src/courseFees.js'
import {demoCombinedInvoiceDraft} from '../src/combinedInvoices.js'

test('Three independent fees: hide absent charges, require mandatory purchases, default optional purchases off',()=>{
 const course={bookFee:20,bookFeeRequired:true,materialFee:10,clothingFee:0,clothingFeeRequired:true}
 assert.deepEqual(courseFees(course).map(f=>[f.key,f.amount,f.required]),[['book',20,true],['material',10,false]])
 assert.deepEqual(selectedCourseFees(course),{book:true,material:false,clothing:false})
 assert.deepEqual(selectedCourseFees(course,{book:false,material:true,clothing:true}),{book:true,material:true,clothing:false})
 assert.deepEqual(courseFees({material_fee_cents:1234,material_fee_required:true}).map(f=>[f.key,f.amount,f.required]),[['material',12.34,true]])
 assert.deepEqual(courseFees({}),[])
 for(const value of ['-1','1.001','NaN','Infinity','1e3','21474836.48']) assert.throws(()=>validateCourseFees({materialFee:value}))
 assert.equal(validateCourseFees({bookFee:'0',bookFeeRequired:true}).bookFeeRequired,false)
 const app={id:'a',courseIds:['c'],includeBookFee:true,includeMaterialFee:false,includeClothingFee:true}
 const args={student:{id:'s'},parent:{id:'p'},term:{id:'t',starts_on:'2026-08-01'},courses:[{...course,id:'c',title:'Math',semesterTuition:100,clothingFee:30}],invoices:[]}
 const lines=demoCombinedInvoiceDraft({apps:[app],transports:[]},args).lines
 assert.deepEqual(lines.filter(l=>['book','material','clothing'].includes(l.component)).map(l=>[l.component,l.amount_cents,l.description]),[['book',2000,'Math Books Fee'],['clothing',3000,'Math Clothing Fee']])
 assert.equal(args.courses[0].semesterTuition,100)
})

test('Database RPC and direct writes enforce required fees without rewriting prior choices; invoice preview bills selected items separately',async()=>{
 const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
 try {
  await db.exec(`create role anon;create role authenticated;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create function public.is_admin() returns boolean language sql stable as $$select current_setting('test.admin',true)='yes'$$;
   create function public.can_edit_student(uuid) returns boolean language sql stable as $$select $1='${id(10)}'::uuid and auth.uid()='${id(1)}'::uuid$$;
   create function public.assert_student_term_reviewed(uuid,uuid) returns void language sql as $$select$$;
   create table public.students(id uuid primary key,parent_id uuid,full_name text,grade text,deleted_at timestamptz);
   create table public.profiles(id uuid primary key,full_name text,email text,phone text);
   create table public.terms(id uuid primary key,status text,application_open boolean,starts_on date,ends_on date,billing_months numeric,name text,year int,season text);
   create table public.courses(id uuid primary key,term_id uuid,title text,category text,status text,deleted_at timestamptz,eligible_grades text[],capacity integer,book_fee_cents integer not null default 0,semester_tuition_cents integer,monthly_tuition_cents integer,tuition_cents integer,first_month_tuition_cents integer);
   create table public.applications(id uuid primary key default gen_random_uuid(),parent_id uuid,student_id uuid,term_id uuid,course_id uuid,parent_notes text,status text default 'submitted',admin_notes text,replaces_application_id uuid,superseded_at timestamptz,dropped_at timestamptz,decided_at timestamptz,updated_at timestamptz default now());
   create table public.application_course_choices(id uuid primary key default gen_random_uuid(),application_id uuid,course_id uuid,include_book_fee boolean not null default true);
   create table public.admin_course_changes(request_id uuid,student_id uuid,from_application_id uuid,to_application_id uuid,changed_by uuid,grade_override boolean,reason text);
   create table public.transport_requests(id uuid,student_id uuid,term_id uuid,status text,superseded_at timestamptz,semester_fee_cents integer,monthly_fee_cents integer,replaces_request_id uuid,created_at timestamptz,school_name text);
   create table public.enrollments(id uuid,student_id uuid,course_id uuid,term_id uuid,status text);
   create table public.invoices(id uuid,application_id uuid,transport_request_id uuid,student_id uuid,term_id uuid,status text,created_at timestamptz);
   create table public.invoice_items(invoice_id uuid,application_id uuid,transport_request_id uuid,description text);
   create table public.invoice_charge_claims(source_kind text,source_id uuid,period_key text);
   create function submit_parent_course_application(uuid,uuid,text default '',boolean default true) returns jsonb language sql as $$select '{}'::jsonb$$;
   create function admin_change_student_course(uuid,uuid,uuid,text,uuid default null,timestamptz default null,boolean default false,boolean default true) returns jsonb language sql as $$select '{}'::jsonb$$;
   insert into profiles values('${id(1)}','Parent','p@example.test','555');
   insert into students values('${id(10)}','${id(1)}','Student','Grade 1',null);
   insert into terms values('${id(20)}','active',true,'2026-08-01','2026-12-31',4.5,'Fall',2026,'fall');
   insert into courses(id,term_id,title,category,status,eligible_grades,book_fee_cents,capacity,semester_tuition_cents) values('${id(30)}','${id(20)}','Math','数学','open',array['Grade 1'],2000,20,10000),('${id(31)}','${id(20)}','Art','美术','open',array['Grade 1'],0,20,5000);
   insert into application_course_choices(application_id,course_id,include_book_fee) values('${id(99)}','${id(30)}',false);`)
  const invoiceSql=await readFile(new URL('../supabase/migrations/20261208010000_editable_english_invoices.sql',import.meta.url),'utf8')
  await db.exec(invoiceSql.slice(invoiceSql.indexOf('create or replace function public.invoice_english_text'),invoiceSql.indexOf('create or replace function public.create_customized_invoice')))
  await db.exec(await readFile(new URL('../supabase/migrations/20261210050000_separate_course_fees.sql',import.meta.url),'utf8'))
  await db.exec(`update courses set book_fee_required=true,material_fee_cents=1000,clothing_fee_cents=3000,clothing_fee_required=true where id='${id(30)}';`)
  assert.equal((await db.query(`select include_book_fee from application_course_choices where application_id='${id(99)}'`)).rows[0].include_book_fee,false)
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(1)])
  await db.exec('grant usage on schema public,auth to authenticated,anon;set role anon')
  await assert.rejects(db.query('select submit_parent_course_application($1,$2)',[id(10),id(30)]),/permission denied/)
  await db.exec('reset role;set role authenticated')
  const result=(await db.query('select submit_parent_course_application($1,$2) result',[id(10),id(30)])).rows[0].result
  await db.exec('reset role')
  const choices=async aid=>(await db.query('select include_book_fee,include_material_fee,include_clothing_fee from application_course_choices where application_id=$1',[aid])).rows[0]
  assert.deepEqual(await choices(result.id),{include_book_fee:true,include_material_fee:false,include_clothing_fee:true})
  await db.query('update application_course_choices set include_book_fee=false,include_clothing_fee=false,include_material_fee=true where application_id=$1',[result.id])
  assert.deepEqual(await choices(result.id),{include_book_fee:true,include_material_fee:true,include_clothing_fee:true})
  await db.query(`update applications set status='accepted' where id=$1`,[result.id]);await db.exec("select set_config('test.admin','yes',false)")
  const draft=(await db.query("select preview_combined_invoice($1,$2,$3::uuid[],array[]::uuid[],'semester','2026-09') result",[id(10),id(20),[result.id]])).rows[0].result
  assert.deepEqual(draft.lines.filter(l=>['book','material','clothing'].includes(l.component)).map(l=>[l.component,l.amount_cents,l.description]),[['book',2000,'Math Books Fee'],['material',1000,'Math Materials Fee'],['clothing',3000,'Math Clothing Fee']])
  await db.exec('set role authenticated')
  const manual=(await db.query("select admin_change_student_course($1,$2,$3,'test') result",[id(10),id(31),id(40)])).rows[0].result
  await db.exec('reset role')
  assert.deepEqual(await choices(manual.applicationId),{include_book_fee:false,include_material_fee:false,include_clothing_fee:false})
  await assert.rejects(db.exec('update courses set clothing_fee_cents=-1'),/check constraint/)
  // Reproduce the imported old single-fee flag after art/dance catalog fees
  // were split; preserve existing invoices and parents who did not select it.
  await db.exec(`insert into courses(id,term_id,title,category,status,eligible_grades,capacity,semester_tuition_cents,material_fee_cents,clothing_fee_cents)
    values('${id(32)}','${id(20)}','美术 · 小工匠二阶','美术','open',array['Grade 1'],20,5000,5000,0),
    ('${id(33)}','${id(20)}','舞蹈 · 一阶','舞蹈','open',array['Grade 1'],20,5000,0,3500);
    alter table application_course_choices disable trigger enforce_course_fee_selection;`)
  for(const [n,course,selected,imported,billed] of [[60,32,true,true,false],[61,33,true,true,false],[62,32,false,true,false],[63,32,true,false,false],[64,33,true,true,true]]) {
    await db.query('insert into applications(id,parent_id,student_id,term_id,course_id,status,parent_notes,admin_notes) values($1,$2,$3,$4,$5,$6,$7,$8)',[id(n),id(1),id(10),id(20),id(course),'accepted','Original choice Includes fee',imported?'由学校从春季报名表第 13 行导入；资料尚待家长补全确认。':'Manual application'])
    await db.query('insert into application_course_choices(application_id,course_id,include_book_fee) values($1,$2,$3)',[id(n),id(course),selected])
    if(billed) await db.query('insert into invoices(id,application_id,student_id,term_id,status) values($1,$2,$3,$4,$5)',[id(90),id(n),id(10),id(20),'paid'])
  }
  await db.exec('alter table application_course_choices enable trigger enforce_course_fee_selection')
  const correction=await readFile(new URL('../supabase/migrations/20261212050000_course_invoice_names_and_imported_fees.sql',import.meta.url),'utf8')
  await db.exec(correction)
  assert.deepEqual(await choices(id(60)),{include_book_fee:false,include_material_fee:true,include_clothing_fee:false})
  assert.deepEqual(await choices(id(61)),{include_book_fee:false,include_material_fee:false,include_clothing_fee:true})
  assert.equal((await choices(id(62))).include_material_fee,false,'unselected optional fee stays off')
  for(const n of [63,64]) assert.equal((await choices(id(n))).include_book_fee,true,'manual or billed selections are untouched')
  const importedDraft=(await db.query("select preview_combined_invoice($1,$2,$3::uuid[],array[]::uuid[],'semester','2026-09') result",[id(10),id(20),[id(60),id(61)]])).rows[0].result
  assert.deepEqual(importedDraft.lines.filter(l=>['material','clothing'].includes(l.component)).map(l=>[l.component,l.amount_cents,l.description]).sort(),[['clothing',3500,'Dance - Level 1 Clothing Fee'],['material',5000,'Art - Little Artisans - Level 2 Materials Fee']])
  assert(!importedDraft.lines.some(l=>l.component==='book'))
  await db.exec(correction)
  assert.equal((await choices(id(60))).include_material_fee,true,'correction is safe to repeat')
 }finally{await db.close()}
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {invoiceEnglishText} from '../src/invoiceLanguage.js'
import {invoiceTranslations} from '../src/invoiceTranslations.js'

test('English invoice names retain specific art levels, painting, music and course fee associations in browser and SQL',async()=>{
  const db=new PGlite()
  const examples=[
    ['马力平中文 · Kindergarten 学期学费','Ma Liping Chinese - Kindergarten Semester Tuition'],
    ['马立平中文 · 一年级 书本费','Ma Liping Chinese - Grade 1 Books Fee'],
    ['美术 · 小工匠一阶 学期学费','Art - Little Artisans - Level 1 Semester Tuition'],
    ['美术 · 小工匠二阶 Materials Fee','Art - Little Artisans - Level 2 Materials Fee'],
    ['美术 · 沥粉画 Materials Fee','Art - Lifen Painting Materials Fee'],
    ['舞蹈 · 一阶 Clothing Fee','Dance - Level 1 Clothing Fee'],
    ['声乐 · 尤克里里 学期学费','Vocal Music - Ukulele Semester Tuition'],
    ['数学 · Grade 3 学期学费','Math - Grade 3 Semester Tuition'],
    ['Reading · Grade 2 首期月费','Reading - Grade 2 First Month Tuition']
  ]
  try {
    await db.exec('create role anon;create role authenticated;')
    const migration=await readFile(new URL('../supabase/migrations/20261212050000_course_invoice_names_and_imported_fees.sql',import.meta.url),'utf8')
    await db.exec(migration.slice(migration.indexOf('create or replace function'),migration.indexOf('-- The spreadsheet')))
    for(const [source,expected] of examples) {
      assert.equal(invoiceEnglishText(source,'Course Tuition'),expected)
      assert.equal((await db.query('select invoice_english_text($1,$2) label',[source,'Course Tuition'])).rows[0].label,expected)
    }
    for(const [source] of invoiceTranslations) {
      assert.equal((await db.query('select invoice_english_text($1,$2) label',[source,'Fallback'])).rows[0].label,invoiceEnglishText(source,'Fallback'))
    }
    for(const value of ['未知课程','',null]) {
      assert.equal((await db.query('select invoice_english_text($1,$2) label',[value,'Fallback'])).rows[0].label,invoiceEnglishText(value,'Fallback'))
    }
  } finally {await db.close()}
})

import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,unlinkSync} from 'node:fs'
import {environmentProjects} from '../src/environmentPolicy.js'
import {qaManifest} from './qa-manifest.mjs'
import {runTool} from './qa-cli.mjs'
if(execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim()!=='qa')throw Error('QA database updates require the qa branch')
const ref=environmentProjects.qa.database
const query=sql=>JSON.parse(runTool('supabase',['db','query','--remote='+ref,'--read-only','--output-format','json',sql])).rows
const exists=query("select to_regclass('qa_environment.schema_migrations') is not null ready")[0].ready
const manifest=qaManifest()
let sql=''
if(!exists) {
 if(!process.argv.includes('--initialize-baseline'))throw Error('QA migration tracking is not initialized')
 if(!query("select to_regprocedure('public.admin_change_student_course(uuid,uuid,uuid,text,uuid,timestamptz,boolean,boolean)') is not null installed")[0].installed)throw Error('Install the QA baseline before initializing migration tracking')
 sql=readFileSync('supabase/qa/environment.sql','utf8')+'\n'+Object.entries(manifest).map(([name,hash])=>`insert into qa_environment.schema_migrations(name,checksum) values('${name}','${hash}');`).join('\n')
} else {
 const applied=new Map(query('select name,checksum from qa_environment.schema_migrations').map(m=>[m.name,m.checksum]))
 for(const [name,hash] of Object.entries(manifest)) {
  if(applied.has(name)){if(applied.get(name)!==hash)throw Error(`Applied migration changed: ${name}; add a new migration instead`);continue}
  let body=readFileSync('supabase/migrations/'+name,'utf8')
  const stamp=`insert into qa_environment.schema_migrations(name,checksum) values('${name}','${hash}');\n`
  body=/commit;\s*$/i.test(body)?body.replace(/commit;\s*$/i,stamp+'commit;'):body+'\n'+stamp
  sql+=body+'\n'
 }
}
if(sql){mkdirSync('tmp',{recursive:true});const file='tmp/qa-pending-migrations.sql';writeFileSync(file,sql);try{runTool('supabase',['db','query','--remote='+ref,'--file',file,'--yes','--output-format','json'])}finally{unlinkSync(file)}}
console.log(`QA schema ready: ${Object.keys(manifest).length} verified migrations. Production was not accessed.`)

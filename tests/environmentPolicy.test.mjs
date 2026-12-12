import test from 'node:test'
import assert from 'node:assert/strict'
import {assertEnvironmentIsolation,qaExternalActionResponse,environmentProjects,localDevelopmentEnvironment} from '../src/environmentPolicy.js'
const qa={APP_ENV:'qa',NEXT_PUBLIC_APP_ENV:'qa',NEXT_PUBLIC_SUPABASE_URL:`https://${environmentProjects.qa.database}.supabase.co`,NEXT_PUBLIC_SUPABASE_ANON_KEY:'test-anon',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_test',NEXT_PUBLIC_SITE_URL:environmentProjects.qa.site}
test('QA builds reject production databases, production deployments and real mail/payment credentials',()=>{
 assert.doesNotThrow(()=>assertEnvironmentIsolation(qa))
 for(const bad of [{NEXT_PUBLIC_APP_ENV:'production'},{NEXT_PUBLIC_SUPABASE_URL:`https://${environmentProjects.production.database}.supabase.co`},{NEXT_PUBLIC_SITE_URL:environmentProjects.production.site},{VERCEL_PROJECT_ID:environmentProjects.production.vercel},{STRIPE_SECRET_KEY:'sk_live_test'},{GOOGLE_GMAIL_CLIENT_SECRET:'mail-secret'},{SUPABASE_SERVICE_ROLE_KEY:''}]) assert.throws(()=>assertEnvironmentIsolation({...qa,...bad}))
 const token=ref=>'eyJ.'+Buffer.from(JSON.stringify({ref})).toString('base64url')+'.test'
 assert.throws(()=>assertEnvironmentIsolation({...qa,SUPABASE_SERVICE_ROLE_KEY:token(environmentProjects.production.database)}))
 assert.doesNotThrow(()=>assertEnvironmentIsolation({...qa,SUPABASE_SERVICE_ROLE_KEY:token(environmentProjects.qa.database)}))
 assert.doesNotThrow(()=>assertEnvironmentIsolation({APP_ENV:'production'}))
})
test('QA mail and payment actions fail closed while production actions are unchanged',async()=>{
 const response=qaExternalActionResponse(qa);assert.equal(response.status,403);assert.match((await response.json()).error,/不发送/)
 assert.equal(qaExternalActionResponse({APP_ENV:'production'}),null)
})

test('QA permits only invitation actions on the dedicated QA database and URL',()=>{
 for(const action of ['teacher-invitation','parent-invitation','school-parent-invitation']) {
   assert.equal(qaExternalActionResponse(qa,action),null)
   assert.equal(qaExternalActionResponse({...qa,NEXT_PUBLIC_SITE_URL:environmentProjects.production.site},action).status,503)
   assert.equal(qaExternalActionResponse({...qa,NEXT_PUBLIC_SUPABASE_URL:`https://${environmentProjects.production.database}.supabase.co`},action).status,503)
 }
 for(const action of ['draft','stripe','pdf','allow-invitations'])assert.equal(qaExternalActionResponse(qa,action).status,403)
})
test('Local development clears inherited database, email and payment credentials',()=>{
 const local=localDevelopmentEnvironment({...qa,STRIPE_SECRET_KEY:'live-key',GOOGLE_GMAIL_CLIENT_SECRET:'school-secret'},true)
 for(const key of ['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','STRIPE_SECRET_KEY','GOOGLE_GMAIL_CLIENT_SECRET'])assert.equal(local[key],'')
 assert.equal(local.NEXT_PUBLIC_APP_ENV,'local');assert.equal(local.NEXT_PUBLIC_DEFAULT_ROLE,'admin');assert.equal(local.NEXT_PUBLIC_PAYMENT_MODE,'demo')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { encryptGmailSecret,decryptGmailSecret,startGmailConnection,readGmailState,createInvoiceGmailDraft,assertAdmin,loadEmailInvoice } from '../src/server/invoiceGmail.js'

const config={clientId:'test-client.apps.googleusercontent.com',clientSecret:'fake-server-secret-for-tests',redirectUri:'https://example.test/api/invoice-email/gmail/callback'}
const invoice={id:'00000000-0000-0000-0000-000000000001',number:'2026F0026',status:'unpaid',total:260,paid:0,due:'2026-12-20',snapshot:{parent:{email:'parent@example.test',name:'Parent'},student:{name:'Taylor'}},items:[{description:'Adjusted Tuition',billingPeriod:'Full Semester',amount:260}]}
function fakeDb() {
  const records=new Map()
  return {records,from(table){
    let values,mode='select',filter={}
    const query={select(){return query},eq(key,value){filter[key]=value;return query},match(value){filter=value;return query},insert(value){mode='insert';values=value;return query},update(value){mode='update';values=value;return query},delete(){mode='delete';return query},maybeSingle(){return query},
      then(resolve,reject){return Promise.resolve().then(()=>{
        if(table!=='invoice_gmail_drafts') throw new Error('Unexpected table '+table)
        if(mode==='insert') {
          const key=values.invoice_id+':'+values.fingerprint
          if(records.has(key)) return {error:{code:'23505'}}
          records.set(key,{...values,created_at:new Date().toISOString()});return {error:null}
        }
        const key=filter.invoice_id+':'+filter.fingerprint,record=records.get(key)
        if(mode==='update' && record) Object.assign(record,values)
        if(mode==='delete') records.delete(key)
        return {data:record || null,error:null}
      }).then(resolve,reject)}}
    return query
  }}
}
test('Google offline authorization binds a short lived PKCE flow to an encrypted browser cookie',async()=>{
  const {url,cookie}=await startGmailConnection({id:'admin-id'},config),auth=new URL(url)
  assert.equal(auth.origin,'https://accounts.google.com');assert.equal(auth.searchParams.get('access_type'),'offline')
  assert.match(auth.searchParams.get('scope'),/gmail.compose/);assert.equal(auth.searchParams.get('code_challenge_method'),'S256')
  assert.equal(auth.searchParams.get('login_hint'),'glimmergroveacademy@gmail.com')
  const state=readGmailState(cookie,auth.searchParams.get('state'),config)
  assert.equal(state.userId,'admin-id');assert.ok(state.verifier);assert.ok(!cookie.includes('admin-id'))
  assert.throws(()=>readGmailState(cookie,'other-state',config));assert.throws(()=>readGmailState(cookie+'tampered',auth.searchParams.get('state'),config))
  const expired=encryptGmailSecret(JSON.stringify({...state,expires:0}),config.clientSecret,'oauth-state')
  assert.throws(()=>readGmailState(expired,state.nonce,config))
  const token=encryptGmailSecret('fake-refresh-token',config.clientSecret)
  assert.equal(decryptGmailSecret(token,config.clientSecret),'fake-refresh-token')
  assert.throws(()=>decryptGmailSecret(token,'different-secret'));assert.throws(()=>decryptGmailSecret(token,config.clientSecret,'oauth-state'))
})

test('Mail/PDF lookup uses the requested frozen version scoped to its invoice, otherwise the current document',async()=>{
 const invoiceId='00000000-0000-0000-0000-000000000001',oldId='00000000-0000-0000-0000-000000000002',einId='00000000-0000-0000-0000-000000000003'
 const calls=[]
 const db={from(table){
   const filters={}
   const q={select(){return q},eq(k,v){filters[k]=v;return q},is(k,v){filters[k]=v;return q},order(){return q},limit(){return q},async maybeSingle(){
     calls.push({table,filters})
     return {data:table==='invoices'?{current_version_id:oldId}:filters.invoice_id===invoiceId&&[oldId,einId].includes(filters.id)?{document:{...invoice,total:filters.id===einId?500:260},version_number:filters.id===einId?2:1}:null}
   }}
   return q
 }}
 assert.equal((await loadEmailInvoice(db,invoiceId)).total,260)
 assert.equal((await loadEmailInvoice(db,invoiceId,einId)).total,500)
 assert.equal(calls.at(-1).filters.invoice_id,invoiceId)
 await assert.rejects(loadEmailInvoice(db,invoiceId,'00000000-0000-0000-0000-000000000004'),/找不到/)
})
test('Gmail creates an unsent PDF draft using saved billing details and reuses it on repeated clicks',async()=>{
  const db=fakeDb(),requests=[],pdf=Buffer.from('%PDF-1.7\nFAKE TEST PDF'),pdfs=[]
  const options={db,user:{id:'admin'},invoice,config,accessToken:'fake-access-token',pdfRenderer:async bill=>{pdfs.push(bill);return pdf},fetcher:async(url,request)=>{
    requests.push({url,request});return {ok:true,json:async()=>({id:'draft-1'})}
  }}
  assert.equal((await createInvoiceGmailDraft(options)).created,true)
  assert.equal((await createInvoiceGmailDraft(options)).created,false)
  assert.equal(requests.length,1);assert.equal(pdfs.length,1)
  assert.equal(requests[0].url,'https://gmail.googleapis.com/gmail/v1/users/me/drafts');assert.equal(requests[0].request.method,'POST')
  const mime=Buffer.from(JSON.parse(requests[0].request.body).message.raw,'base64url').toString('utf8')
  assert.match(mime,/From: Glimmer Grove Academy <glimmergroveacademy@gmail.com>/);assert.match(mime,/To: parent@example.test/)
  assert.match(mime,/filename="Invoice-2026F0026.pdf"/);assert.ok(mime.includes(pdf.toString('base64')))
  const bodyPart=mime.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0].replace(/\r\n/g,'')
  assert.match(Buffer.from(bodyPart,'base64').toString('utf8'),/Adjusted Tuition/)
  assert.equal([...db.records.values()][0].status,'ready')
  await createInvoiceGmailDraft({...options,invoice:{...invoice,total:270}})
  assert.equal(requests.length,2,'a changed bill has a separate version; existing Gmail drafts are never overwritten')
  await createInvoiceGmailDraft({...options,invoice:{...invoice,paid:260,status:'paid'}})
  assert.equal(requests.length,3,'payment creates a new paid copy without reusing the unpaid draft')
  assert.equal(pdfs[2].status,'paid');assert.equal(pdfs[2].paid,260);assert.equal(pdfs[2].number,invoice.number)
  const paidMime=Buffer.from(JSON.parse(requests[2].request.body).message.raw,'base64url').toString('utf8')
  const paidBody=paidMime.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0].replace(/\r\n/g,'')
  assert.match(Buffer.from(paidBody,'base64').toString('utf8'),/Amount Due: \$0.00/)
  const requestId='00000000-0000-0000-0000-000000000099'
  await createInvoiceGmailDraft({...options,requestId})
  await createInvoiceGmailDraft({...options,requestId})
  assert.equal(requests.length,4,'one explicit new draft request creates one copy, network retries reuse it')
  await createInvoiceGmailDraft({...options,requestId:'00000000-0000-0000-0000-000000000098'})
  assert.equal(requests.length,5,'a second deliberate request can create another draft of an unchanged invoice')
  await assert.rejects(createInvoiceGmailDraft({...options,requestId:'invalid'}),/请求标识/)
})
test('Uncertain Gmail responses are recovered by Message-ID without another draft POST',async()=>{
  const db=fakeDb();let posts=0,lookups=0
  const options={db,user:{id:'admin'},invoice,config,accessToken:'fake-token',pdfRenderer:async()=>Buffer.from('%PDF'),fetcher:async(url,request)=>{
    if(request.method==='POST'){posts++;throw new Error('Connection lost after Google may have saved draft')}
    lookups++;assert.match(url,/rfc822msgid/);return {ok:true,json:async()=>({drafts:[{id:'recovered-draft'}]})}
  }}
  await assert.rejects(createInvoiceGmailDraft(options),/结果待确认/)
  assert.equal([...db.records.values()][0].status,'uncertain')
  assert.equal((await createInvoiceGmailDraft(options)).created,false)
  assert.equal(posts,1);assert.equal(lookups,1);assert.equal([...db.records.values()][0].draft_id,'recovered-draft')
})
test('Rejected Gmail permissions and local PDF errors do not leave a stuck reservation',async()=>{
  const db=fakeDb(),options={db,user:{id:'admin'},invoice,config,accessToken:'fake-token',pdfRenderer:async()=>Buffer.from('%PDF'),fetcher:async()=>({ok:false,status:403})}
  await assert.rejects(createInvoiceGmailDraft(options),/重新连接/);assert.equal(db.records.size,0)
  await assert.rejects(createInvoiceGmailDraft({...options,pdfRenderer:async()=>{throw new Error('PDF failed')}}),/PDF failed/)
  assert.equal(db.records.size,0)
})
test('Parent accounts cannot use admin mail services and invalid invoice ids never reach the database',async()=>{
  const db={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'parent'}})})})})}
  await assert.rejects(assertAdmin(db,'parent'),error=>error.status===403)
  await assert.rejects(loadEmailInvoice({from:()=>{throw new Error('Must not query')}},'invalid'),/账单编号无效/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {trialPending,trialDecisionDate,trialRegistrationAvailable,trialApplicationLabel} from '../src/courseTrials.js'
import {demoCombinedInvoiceDraft} from '../src/combinedInvoices.js'

test('Trial confirmation uses school calendar dates and still requires a separately approved formal application for billing',()=>{
 const term={status:'active',starts_on:'2027-01-05',ends_on:'2027-05-27'},app={isTrial:true,status:'accepted'}
 assert.equal(trialDecisionDate(term),'2027-01-19')
 assert.equal(trialRegistrationAvailable(app,term,new Date('2027-01-19T05:59:59Z')),false)
 assert.equal(trialRegistrationAvailable(app,term,new Date('2027-01-19T06:00:00Z')),true)
 assert.equal(trialRegistrationAvailable(app,term,new Date('2027-05-28T05:00:00Z')),false)
 for(const state of ['submitted','waitlisted','declined','withdrawn'])assert.equal(trialRegistrationAvailable({...app,status:state},term,new Date('2027-02-01')),false)
 for(const extra of [{supersededAt:'yesterday'},{droppedAt:'yesterday'},{trialConfirmedAt:'yesterday'}])assert.equal(trialRegistrationAvailable({...app,...extra},term,new Date('2027-02-01')),false)
 assert.equal(trialRegistrationAvailable(app,{...term,status:'closed'},new Date('2027-02-01')),false)
 assert.equal(trialPending({...app,trialConfirmedAt:'2027-01-19'}),false)
 assert.equal(trialApplicationLabel({...app,trialConfirmedAt:'2027-01-19',status:'submitted'}),'试课后确认注册 · 待审核')
 assert.equal(trialApplicationLabel({...app,status:'withdrawn'}),'已退出试课')
 assert.throws(()=>demoCombinedInvoiceDraft({apps:[app],transports:[]},{}),/试课申请暂不开票/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { childApplicationPage } from '../src/childApplicationList.js'

test('Child request list defaults to actionable records, five per page, with safe page clamping',()=>{
  const groups=Array.from({length:13},(_,i)=>({student:'Child '+i,pendingCount:i===12 ? 0 : 1}))
  assert.equal(childApplicationPage(groups).total,12)
  assert.equal(childApplicationPage(groups).items.length,5)
  assert.equal(childApplicationPage(groups,{page:1}).items[0].student,'Child 5')
  const last=childApplicationPage(groups,{page:999})
  assert.equal(last.page,2);assert.equal(last.items.length,2)
  assert.equal(childApplicationPage(groups,{pendingOnly:false}).total,13)
  assert.deepEqual(childApplicationPage([]),{items:[],total:0,page:0,pages:1})
})

test('Child name search supports partial Chinese, case insensitive English, normalized spaces and width',()=>{
  const groups=[{student:'Allison Wang',pendingCount:1},{student:'王小明',pendingCount:1},{student:'王小红',pendingCount:0}]
  assert.equal(childApplicationPage(groups,{query:'  ALLISON   WANG  '}).total,1)
  assert.equal(childApplicationPage(groups,{query:'Ａｌｌｉｓｏｎ'}).total,1)
  assert.equal(childApplicationPage(groups,{query:'王小'}).total,1)
  assert.equal(childApplicationPage(groups,{query:'王小',pendingOnly:false}).total,2)
  assert.equal(childApplicationPage(groups,{query:'Missing',page:9}).page,0)
})

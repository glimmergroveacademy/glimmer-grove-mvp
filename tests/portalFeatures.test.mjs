import test from 'node:test'
import assert from 'node:assert/strict'
import {portalPageAvailable,visiblePortalNavigation,availablePortalPage} from '../src/portalFeatures.js'
const pages=['home','children','my-applications','courses','transport','camp','gallery','messages','billing','parent-profile']
test('Production parents keep registration/payment/profile navigation while unfinished features and stale pages are hidden',()=>{
 const context={role:'parent',environment:'production'}
 assert.deepEqual(visiblePortalNavigation(pages.map(page=>[page]),context).map(([page])=>page),['home','children','my-applications','courses','transport','billing','parent-profile'])
 for(const page of ['camp','gallery','messages']){assert.equal(portalPageAvailable(page,context),false);assert.equal(availablePortalPage(page,context),'home')}
 assert.equal(availablePortalPage('billing',context),'billing')
 assert.equal(portalPageAvailable('messages'),false)
})
test('QA/local parents and production teachers/admins retain all existing features',()=>{
 for(const context of [{role:'parent',environment:'qa'},{role:'parent',environment:'local'},{role:'teacher',environment:'production'},{role:'admin',environment:'production'}]){
  assert.deepEqual(visiblePortalNavigation(pages.map(page=>[page]),context).map(([page])=>page),pages)
  for(const page of pages)assert.equal(availablePortalPage(page,context),page)
 }
})

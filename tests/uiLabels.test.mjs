import test from 'node:test'
import assert from 'node:assert/strict'
import {gradeLabel,statusLabel,seatLabel,sectionLabel,errorLabel} from '../src/uiLabels.js'

test('System codes receive Chinese display labels without changing their persisted values',()=>{
  const grade='Grade 1',status='open',seat='booster'
  assert.equal(gradeLabel(grade),'一年级');assert.equal(grade,'Grade 1')
  assert.equal(statusLabel(status),'开放报名');assert.equal(status,'open')
  assert.equal(seatLabel(seat),'增高座椅');assert.equal(seat,'booster')
  assert.equal(sectionLabel('PARENT PORTAL'),'家长服务')
  for(const label of ['Mrs. Shen','BASIS Cedar Park','Music Club','2027 Spring','John Wang']) {
    assert.equal(gradeLabel(label),label);assert.equal(statusLabel(label),label)
  }
})
test('Common English service failures have Chinese messages and Chinese messages stay intact',()=>{
  assert.equal(errorLabel('Invalid login credentials'),'邮箱或密码不正确。')
  assert.equal(errorLabel('Email not confirmed'),'请先完成邮箱验证后再登录。')
  assert.equal(errorLabel('Something unexpected from database'),'操作未完成，请稍后重试；如果问题持续，请联系学校。')
  assert.equal(errorLabel('邮箱 teacher@example.test 尚未验证'),'邮箱 teacher@example.test 尚未验证')
})

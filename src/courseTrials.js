export const trialPending=app=>app?.isTrial===true && !app.trialConfirmedAt
export function trialDecisionDate(term) {
  const start=String(term?.starts_on || term?.startsOn || '').slice(0,10)
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start))return ''
  const date=new Date(start+'T12:00:00Z')
  if(Number.isNaN(date.getTime()))return ''
  date.setUTCDate(date.getUTCDate()+14)
  return date.toISOString().slice(0,10)
}
export function trialRegistrationAvailable(app,term,now=new Date()) {
  const date=trialDecisionDate(term)
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
  const end=String(term?.ends_on || term?.endsOn || '').slice(0,10)
  return Boolean(trialPending(app) && app.status==='accepted' && !app.supersededAt && !app.droppedAt && term?.status==='active' && date && today>=date && (!end || today<=end))
}
export function trialApplicationLabel(app) {
  if(!app?.isTrial)return ''
  if(app.status==='withdrawn' && !app.trialConfirmedAt)return '已退出试课'
  if(app.trialConfirmedAt)return ['submitted','under_review'].includes(app.status)?'试课后确认注册 · 待审核':'试课后正式注册'
  if(app.status==='accepted')return '试课已通过 · 暂不开票'
  return '申请试课'
}

export const HOMEWORK_MAX_FILES = 5
export const HOMEWORK_MAX_BYTES = 20 * 1024 * 1024
export const homeworkMimeTypes = {
  pdf: 'application/pdf', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  txt: 'text/plain', mp3: 'audio/mpeg', mp4: 'video/mp4'
}
export const homeworkAccept = Object.keys(homeworkMimeTypes).map(extension => `.${extension}`).join(',')

export function schoolDateISO(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const part = type => parts.find(item => item.type === type).value
  return `${part('year')}-${part('month')}-${part('day')}`
}
export function nextMondayISO(now = new Date()) {
  const date = new Date(`${schoolDateISO(now)}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + ((8 - date.getUTCDay()) % 7 || 7))
  return date.toISOString().slice(0,10)
}
export function homeworkWeekISO(now = new Date()) {
  const date = new Date(`${schoolDateISO(now)}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay()+6)%7))
  return date.toISOString().slice(0,10)
}
export function validateHomeworkFiles(files) {
  const list = Array.from(files || [])
  if (!list.length) throw new Error('请上传作业文件')
  if (list.length > HOMEWORK_MAX_FILES) throw new Error('每次最多上传 5 个作业文件')
  return list.map(file => {
    const extension = file.name?.split('.').pop().toLowerCase()
    const mimeType = homeworkMimeTypes[extension]
    if (!mimeType || (file.type && file.type !== 'application/octet-stream' && file.type !== mimeType)) throw new Error(`不支持此文件格式：${file.name || '未命名文件'}`)
    if (!file.size || file.size > HOMEWORK_MAX_BYTES) throw new Error(`文件需大于 0 且不超过 20 MB：${file.name}`)
    if (file.name.length > 255 || /[\\/\r\n]/.test(file.name)) throw new Error('文件名过长或包含无效字符')
    return { file, extension, mimeType }
  })
}
export function validateHomeworkDetails(title, due) {
  const name = String(title || '').trim()
  if (!name || name.length > 200) throw new Error('请填写作业标题，最多 200 字')
  const parsed = new Date(`${due}T12:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due || '') || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== due) throw new Error('请选择有效的完成日期')
  return { title: name, due }
}
export const homeworkIsPublished = homework => Boolean(homework.files?.length || homework.summary?.trim())

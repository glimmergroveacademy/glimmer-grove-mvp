export function parentProfileNeedsCompletion(profile) {
  return parentProfileMissingFields(profile).length > 0
}

export const parentProfileVisitPending=profile=>Boolean(profile)&&!profile.parent_profile_viewed_at

export function parentProfileMissingFields(profile) {
  return [['full_name','姓名'],['phone','电话'],['email','邮箱']].filter(([key]) => !profile?.[key]?.trim()).map(([,label]) => label)
}

export function parentProfileValues(fullName, phone) {
  const name = String(fullName || '').trim()
  const number = String(phone || '').trim()
  if (!name) throw new Error('请填写家长姓名')
  if (!number) throw new Error('请填写家长电话')
  if (name.length > 200 || number.length > 60) throw new Error('姓名或电话过长，请检查后重试')
  return { fullName: name, phone: number }
}

export function validateParentAvatar(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type)) throw new Error('头像请选择 JPG、PNG 或 WebP 图片')
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('头像图片需小于 10 MB')
}

export async function prepareParentAvatar(file) {
  validateParentAvatar(file)
  const bitmap = await createImageBitmap(file)
  try {
    const size = Math.min(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, 512, 512)
    context.drawImage(bitmap, (bitmap.width-size)/2, (bitmap.height-size)/2, size, size, 0, 0, 512, 512)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    if (!blob) throw new Error('头像处理失败，请换一张图片')
    return { blob, previewUrl: URL.createObjectURL(blob), dataUrl: canvas.toDataURL('image/jpeg', 0.85) }
  } finally { bitmap.close() }
}

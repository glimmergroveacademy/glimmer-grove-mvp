export const emptyEmergencyContact = () => ({ name:'',phone:'',relationship:'' })

export function validateEmergencyContacts(contacts,{allowEmpty=false}={}) {
  if (!Array.isArray(contacts) || (!contacts.length && !allowEmpty)) throw new Error('请填写至少一位紧急联系人')
  if (contacts.length > 3) throw new Error('最多填写三位紧急联系人')
  return contacts.map((contact,index) => {
    const value={name:String(contact?.name || '').trim(),phone:String(contact?.phone || '').trim(),relationship:String(contact?.relationship || '').trim()}
    if (!value.name || !value.phone || !value.relationship) throw new Error(`请填写第 ${index+1} 位紧急联系人的姓名、电话和关系`)
    if (value.name.length>200 || value.phone.length>60 || value.relationship.length>100) throw new Error('紧急联系人资料过长，请检查后重试')
    return value
  })
}
export function emergencyContactsComplete(contacts) {
  try { validateEmergencyContacts(contacts); return true } catch { return false }
}
export function studentEmergencyContacts(student = {}) {
  const contacts=student.emergencyContacts || student.emergency_contacts
  if (Array.isArray(contacts) && contacts.length) return contacts.map(contact=>({...contact}))
  const legacy={name:student.emergencyContact || student.emergency_contact_name || '',phone:student.emergencyPhone || student.emergency_contact_phone || '',relationship:student.emergencyRelationship || student.emergency_contact_relationship || ''}
  return Object.values(legacy).some(Boolean) ? [legacy] : []
}
export function newChildEmergencyContacts(profile = {}) {
  return Array.isArray(profile.emergency_contacts) ? profile.emergency_contacts.map(contact=>({...contact})) : []
}

export const sameEmergencyContact=(a,b)=>['name','phone','relationship'].every(key=>String(a?.[key]||'').trim()===String(b?.[key]||'').trim())
export function mergeProfileEmergencyContacts(existing,additions) {
  const result=validateEmergencyContacts(existing || [],{allowEmpty:true})
  for(const contact of validateEmergencyContacts(additions || [],{allowEmpty:true})) {
    if(!result.some(value=>sameEmergencyContact(value,contact)))result.push(contact)
  }
  if(result.length>3)throw new Error('我的资料最多保存三位紧急联系人，请先移除不需要的联系人或取消勾选')
  return result
}

import {invoiceTranslations} from './invoiceTranslations.js'

export const invoiceSchoolEin='42-4044860'
export const invoiceSchoolAddress='17251 Great Oaks Dr, Unit C, Round Rock, TX 78681'

export const hasInvoiceChinese = value => /[\u3400-\u9fff]/u.test(String(value || ''))
export const invoiceVisibleItems = invoice => (invoice.items || []).filter(item=>item.source?.excluded!==true)

export function invoiceEnglishText(value,fallback='Course Charge') {
  let text=String(value ?? '')
  for(const [original,english] of invoiceTranslations) text=text.replaceAll(original,english)
  text=text.replace(/(?:\s*-\s*){2,}/g,' - ').replace(/\s+/g,' ')
  return hasInvoiceChinese(text) ? fallback : text.trim() || fallback
}

export function validateInvoiceEnglish(value,{allowEmpty=false,maxLength=500}={}) {
  if(typeof value!=='string') throw new Error('请填写英文账单项目名称')
  const text=value.trim()
  if(!allowEmpty && !text) throw new Error('账单项目名称不能为空')
  if(text.length>maxLength) throw new Error(`账单文字不能超过 ${maxLength} 个字符`)
  if(hasInvoiceChinese(text)) throw new Error('账单项目名称和备注请使用英文填写')
  return text
}

export function invoiceEnglishGrade(value) {
  return ({'学前班':'PreK','幼儿园':'Kindergarten','一年级':'Grade 1','二年级':'Grade 2','三年级':'Grade 3','四年级':'Grade 4','五年级':'Grade 5','已毕业':'Graduated'})[value] || value || 'Not provided'
}

export function invoiceEnglishStatus(value) {
  return ({paid:'Paid',partial:'Partially Paid',unpaid:'Unpaid',draft:'Draft',void:'Void'})[value] || 'Invoice'
}

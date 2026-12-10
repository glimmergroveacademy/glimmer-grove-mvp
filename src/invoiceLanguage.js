export const invoiceSchoolEin='42-4044860'
export const invoiceSchoolAddress='17251 Great Oaks Dr, Unit C, Round Rock, TX 78681'

export const hasInvoiceChinese = value => /[\u3400-\u9fff]/u.test(String(value || ''))
export const invoiceVisibleItems = invoice => (invoice.items || []).filter(item=>item.source?.excluded!==true)

export function invoiceEnglishText(value,fallback='Course Charge') {
  let text=String(value ?? '')
  const replacements=[['首期按半月收取，注册费减免。','First month prorated; registration fee waived.'],['首期校车月费','First Month Transportation Fee'],['首期月费','First Month Tuition'],['学期校车费','Semester Transportation Fee'],['学期学费','Semester Tuition'],['书本/材料费','Books / Materials Fee'],['书本费','Books Fee'],['材料费','Materials Fee'],['服装费','Clothing Fee'],['注册费','Registration Fee'],['马立平中文','Ma Liping Chinese'],['课后班','Aftercare'],['中文','Chinese'],['数学','Math'],['阅读','Reading'],['美术','Art'],['音乐','Music'],['舞蹈','Dance'],['营队','Camp'],['（每月 $',' ($'],['，学期 ','/month; '],[' 个月）',' months per semester)'],['·',' - '],['整学期','Full Semester'],['一次性','One-time']]
  for(const [original,english] of replacements) text=text.replaceAll(original,english)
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

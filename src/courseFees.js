export const courseFeeTypes = [
  {key:'book',label:'书本费',english:'Books Fee'},
  {key:'material',label:'材料费',english:'Materials Fee'},
  {key:'clothing',label:'服装费',english:'Clothing Fee'}
]
export function courseFees(course={}) {
  return courseFeeTypes.map(type=>{
    const amount=Number(course[type.key+'Fee'] ?? (course[type.key+'_fee_cents'] || 0)/100)
    return {...type,amount,required:amount>0 && (course[type.key+'FeeRequired'] ?? course[type.key+'_fee_required'])===true}
  }).filter(fee=>fee.amount>0)
}
export function selectedCourseFees(course,selected={}) {
  return Object.fromEntries(courseFeeTypes.map(({key})=>[key,courseFees(course).some(fee=>fee.key===key && (fee.required || selected[key]===true))]))
}
export function validateCourseFees(course) {
  for(const {key,label} of courseFeeTypes) {
    const value=String(course[key+'Fee'] ?? '').trim(),amount=Number(value || 0)
    if(!/^(?:\d+(?:\.\d{1,2})?)?$/.test(value) || !Number.isSafeInteger(Math.round(amount*100)) || amount<0 || amount*100>2147483647) throw new Error(label+'须为非负金额，最多两位小数')
    course[key+'Fee']=amount
    course[key+'FeeRequired']=amount>0 && course[key+'FeeRequired']===true
  }
  return course
}

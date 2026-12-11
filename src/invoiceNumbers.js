export function studentMonthInvoiceNumber(studentNumber,month,campSequence=null) {
  if(!/^GGA-\d{6,}$/.test(studentNumber || '') || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month || ''))throw new Error('学号或账单月份无效')
  if(campSequence!==null && (!Number.isSafeInteger(campSequence)||campSequence<1))throw new Error('营队账单序号无效')
  return studentNumber+'-'+month.replace('-','')+(campSequence===null?'':'-C'+String(campSequence).padStart(2,'0'))
}
export function invoiceNumberLabel(invoice={}) {
  const base=invoice?.number || invoice?.id || ''
  const label=/^GGA-\d{6,}-\d{6}(?:-C\d+)?$/.test(base)
    ?base+'-V'+String(Number.isInteger(invoice.versionNumber) && invoice.versionNumber>0?invoice.versionNumber:1).padStart(2,'0'):base
  return (invoice.isEin || invoice.snapshot?.show_ein) && !label.endsWith('-EIN')?label+'-EIN':label
}

export function invoiceNumberMonth(invoice={}) {
  const match=String(invoice.number || '').match(/^GGA-\d{6,}-(\d{4})(0[1-9]|1[0-2])(?:-C\d+)?$/)
  return match?match[1]+'-'+match[2]:''
}

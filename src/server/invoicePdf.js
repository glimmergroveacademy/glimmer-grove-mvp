import {invoiceNumberLabel} from '../invoiceNumbers.js'
import PDFDocument from 'pdfkit'
import path from 'node:path'
import { invoiceEnglishText,invoiceEnglishGrade,invoiceEnglishStatus,invoiceSchoolAddress,invoiceVisibleItems } from '../invoiceLanguage.js'

const money=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value)
export const invoicePdfVersion='school-watermark-v1'

// The email attachment and PDF download share this renderer and saved invoice
// data. No amounts, recipient addresses or HTML are accepted from the browser.
export async function invoicePdf(invoice) {
  const font=path.join(process.cwd(),'assets/fonts/NotoSansCJKsc-Regular.otf')
  const doc=new PDFDocument({size:'LETTER',margin:40,font,info:{Title:`Invoice ${invoiceNumberLabel(invoice)}`,Author:'Glimmer Grove Academy'}})
  const chunks=[],result=new Promise((resolve,reject)=>{doc.on('data',chunk=>chunks.push(chunk));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject)})
  const watermark=()=>{
    const {x,y}=doc
    doc.save().opacity(.075).image(path.join(process.cwd(),'public/glimmerlogo.png'),56,146,{fit:[500,500],align:'center',valign:'center'}).restore()
    doc.x=x;doc.y=y
  }
  watermark();doc.on('pageAdded',watermark)
  const snapshot=invoice.snapshot || {},student=snapshot.student || {},parent=snapshot.parent || {},school=snapshot.school || {}
  const number=invoiceNumberLabel(invoice),name=student.name || invoice.student || '',total=invoice.total || 0,paid=invoice.paid || 0
  const left=40,right=572,width=532,bottom=740,green='#29521d'
  doc.fillColor(green).fontSize(21).text('Glimmer Grove Academy',left,40,{width:390})
  doc.fillColor('#26372b').fontSize(17).text('INVOICE',440,44,{width:132,align:'right'})
  doc.fontSize(9).text(school.address || invoiceSchoolAddress,left,76,{width:365})
  if(snapshot.show_ein && school.ein) doc.text(`EIN: ${school.ein}`,425,76,{width:147,align:'right'})
  doc.fontSize(9).text(invoiceEnglishStatus(invoice.status),440,95,{width:132,align:'right'})
  let y=125
  const room=height=>{if(y+height>bottom){doc.addPage();y=40}}
  const field=(label,value)=>{
    doc.fontSize(10)
    const text=String(value || 'Not provided'),height=Math.max(18,doc.heightOfString(text,{width:365})+5)
    room(height);doc.fillColor('#26372b').text(label,left,y,{width:140});doc.text(text,190,y,{width:382,align:'right'});y+=height
  }
  field('Invoice #',number);if(invoice.versionNumber)field('Version',invoice.versionNumber);field('Date',invoice.issuedOn || 'Not recorded');field('Student Name',name);if(student.studentNumber)field('Student ID',student.studentNumber)
  field('Grade',invoiceEnglishGrade(student.grade || invoice.studentGrade));field('Email',parent.email || invoice.parentEmail)
  field('Phone',parent.phone || invoice.parentPhone);field('Due Date',invoice.due || 'Not set');y+=16
  const columns=[{x:40,width:292},{x:332,width:125},{x:457,width:115}]
  const tableHeader=()=>{
    room(30);doc.rect(left,y,width,28).fill('#557542');doc.fillColor('white').fontSize(10)
    ;['Description','Billing Period','Amount ($)'].forEach((text,i)=>doc.text(text,columns[i].x+8,y+6,{width:columns[i].width-16,align:i===2?'right':'left'}));y+=28
  }
  tableHeader()
  const row=(values,{fill=null}={})=>{
    doc.fontSize(10)
    const height=Math.max(30,...values.map((value,i)=>doc.heightOfString(String(value),{width:columns[i].width-16})+16))
    if(y+height>bottom){doc.addPage();y=40;tableHeader()}
    if(fill) doc.rect(left,y,width,height).fill(fill)
    doc.fillColor('#26372b');values.forEach((value,i)=>doc.text(String(value),columns[i].x+8,y+8,{width:columns[i].width-16,align:i===2?'right':'left'}))
    doc.strokeColor('#c9d0c4').lineWidth(.5).moveTo(left,y+height).lineTo(right,y+height).stroke();y+=height
  }
  const visible=invoiceVisibleItems(invoice),items=visible.length ? visible : [{description:invoice.item || 'Invoice Total',amount:total}]
  for(const item of items) row([invoiceEnglishText(item.description,'Course / Transportation Charge'),invoiceEnglishText(item.billingPeriod || invoice.periodLabel || 'Full Semester','Full Semester'),money(item.amount || 0)])
  const adjustment=Math.round((total-items.reduce((sum,item)=>sum+Number(item.amount || 0),0))*100)/100
  if(adjustment) row(['Discounts, Credits and Other Adjustments','This Invoice',money(adjustment)])
  row(['Total','',money(total)]);row(['Paid','',money(paid)]);row(['Total Due','',money(invoice.status==='void'?0:Math.max(0,total-paid))],{fill:'#f8efbd'});y+=22
  field('Payment Method',`Zelle: ${school.zelle || 'glimmergroveacademy@gmail.com'}`)
  field('Payment Memo',`Please include: ${name} - ${number}`);field('School Phone',school.phone || '512-200-5002')
  if(invoice.billingNotes){room(35);doc.fontSize(10).text(`Notes: ${invoiceEnglishText(invoice.billingNotes,'Please contact the school for additional billing details.')}`,left,y+12,{width});y=doc.y+14}
  room(26);doc.fillColor(green).fontSize(11).text('Thank you for choosing Glimmer Grove Academy!',left,y+6,{width})
  doc.end();return result
}

export function emailInvoiceModel(row) {
  return {id:row.id,number:row.invoice_number,status:row.status,revision:row.revision || 1,snapshot:row.billing_snapshot || {},billingNotes:row.billing_notes || '',
    student:row.students?.full_name,studentGrade:row.students?.grade,parent:row.parent?.full_name,parentEmail:row.parent?.email,parentPhone:row.parent?.phone,
    issuedOn:row.issued_on || row.created_at?.slice(0,10),due:row.due_on,total:row.total_cents/100,paid:(row.paid_cents || 0)/100,item:row.label,
    items:(row.invoice_items || []).map(item=>({description:item.description,billingPeriod:item.billing_period,amount:item.amount_cents/100,source:item.source_snapshot || {}}))}
}

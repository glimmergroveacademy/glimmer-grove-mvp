export const creditReasonOptions=['refer bonus','sibling discount','paid credit']
export const studentCreditBalance=(entries,studentId)=>entries.filter(e=>e.student_id===studentId).reduce((n,e)=>n+e.amount_cents,0)
export function studentCreditPage(students,entries,page=0) {
 const all=students.map(student=>({...student,balance:studentCreditBalance(entries,student.id)})).filter(s=>s.balance>0).sort((a,b)=>a.name.localeCompare(b.name))
 const pages=Math.max(1,Math.ceil(all.length/10)),current=Math.max(0,Math.min(Number(page)||0,pages-1))
 return {items:all.slice(current*10,current*10+10),total:all.length,pages,page:current}
}

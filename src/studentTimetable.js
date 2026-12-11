import {parseWeekdays,weekdayLabels} from './courseSchedule.js'

export const timetableStates={submitted:'已提交',under_review:'审核中',accepted:'已通过',waitlisted:'候补',payment_open:'待付款',invoiced:'已开账单',paid:'已付款',enrolled:'已入班'}
const minutes=value=>{const m=String(value || '').match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);return m?Number(m[1])*60+Number(m[2]):null}
const clock=value=>`${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`

export function studentTimetable({applications,courses,studentId,termId}) {
 const days=weekdayLabels.slice(0,5),entries=[],unscheduled=[]
 for(const app of applications) {
   if(app.studentId!==studentId || app.termId!==termId || app.supersededAt || app.droppedAt || !Object.hasOwn(timetableStates,app.status))continue
   for(const id of app.courseIds || []) {
     const course=courses.find(c=>c.id===id)
     if(!course || course.deletedAt || course.deleted_at || course.status==='deleted' || String(course.cat || course.category).toLowerCase()==='camp')continue
     const status=Object.hasOwn(timetableStates,app.timetableStatus)?app.timetableStatus:app.status
     const weekdays=parseWeekdays(course.weekday),start=minutes(course.startsAt || course.starts_at),end=minutes(course.endsAt || course.ends_at)
     const entry={appId:app.id,courseId:id,course,status,label:timetableStates[status],days:weekdays.filter(day=>days.includes(day)),start,end}
     if(!entry.days.length || start==null || end==null || end<=start)unscheduled.push({...entry,reason:weekdays.length && !entry.days.length?'仅周末上课':!weekdays.length?'上课日期待定':'上课时间待定'})
     else entries.push(entry)
   }
 }
 const ranges=[...new Set(entries.map(e=>`${e.start}:${e.end}`))].map(key=>key.split(':').map(Number)).sort((a,b)=>a[0]-b[0] || a[1]-b[1])
 const slots=ranges.map(([start,end])=>({label:`${clock(start)}–${clock(end)}`,cells:days.map(day=>entries.filter(e=>e.start===start && e.end===end && e.days.includes(day)).map(e=>({...e,overlap:entries.some(other=>other!==e && other.days.includes(day) && other.start<e.end && other.end>e.start)})))}))
 return {days,slots,unscheduled,statuses:[...new Set([...entries,...unscheduled].map(e=>e.status))],hasOverlaps:slots.some(slot=>slot.cells.some(cell=>cell.some(e=>e.overlap)))}
}

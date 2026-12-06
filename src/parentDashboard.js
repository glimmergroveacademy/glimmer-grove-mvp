export function summarizeParentRequests(applications,transportRequests,canPay=()=>false) {
  const courses=applications.filter(item=>!item.supersededAt)
  const buses=transportRequests.filter(item=>!item.supersededAt)
  return {
    current:[...courses,...buses].filter(item=>!['withdrawn','cancelled'].includes(item.status)),
    waiting:[...courses.filter(item=>['submitted','under_review'].includes(item.status)),...buses.filter(item=>item.status==='pending')],
    paymentOpen:courses.filter(canPay)
  }
}

export function latestSchoolMessages(messages,threads,userId,limit=3) {
  const visible=new Map(threads.map(thread=>[thread.id,thread]))
  return messages.map((message,index)=>({message,index,thread:visible.get(message[0]),time:Date.parse(message[7] || '') || 0}))
    .filter(item=>item.thread && ['admin','teacher'].includes(item.message[5]) && (!userId || item.message[6]!==userId))
    .sort((left,right)=>right.time-left.time || right.index-left.index)
    .slice(0,limit)
}

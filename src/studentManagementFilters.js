const text=value=>String(value || '').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
const chineseNumbers={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10}
export function studentGradeKey(value) {
 const grade=text(value)
 if(/pre[ -]?k|学前/.test(grade))return 'PreK'
 if(/kindergar(?:ten|den)|幼儿园|^k$/.test(grade))return 'Kindergarten'
 const numeric=grade.match(/(?:grade\s*|\bg\s*)(\d{1,2})\b/) || grade.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*grade\b/) || grade.match(/(\d{1,2})\s*年级/)
 if(numeric)return 'Grade '+Number(numeric[1])
 const chinese=grade.match(/([一二三四五六七八九十]{1,3})年级/)
 if(chinese){const [tens,ones]=chinese[1].split('十');const number=ones===undefined?chineseNumbers[tens]:(chineseNumbers[tens] || 1)*10+(chineseNumbers[ones] || 0);if(number)return 'Grade '+number}
 return value || ''
}
export function chineseCourseLevel(course) {
 if(!course || !['中文','chinese'].includes(text(course.cat || course.category)))return null
 const title=String(course.title || ''),grade=studentGradeKey(title)
 return /^(PreK|Kindergarten|Grade \d+)$/.test(grade)?grade:'__unlabeled'
}
export function chineseLevelLabel(level) {
 if(level==='__none')return '暂无中文课程报名'
 if(level==='__unlabeled')return '中文课程未标注年级'
 if(level==='PreK')return '学前班'
 if(level==='Kindergarten')return '幼儿园'
 return /^Grade \d+$/.test(level)?level.slice(6)+'年级':level
}
export function studentChineseLevels(registrations,courses) {
 const catalog=new Map(courses.map(course=>[course.id,course])),levels=new Map()
 for(const {studentId,courseId} of registrations){const level=chineseCourseLevel(catalog.get(courseId));if(!level)continue;if(!levels.has(studentId))levels.set(studentId,new Set());levels.get(studentId).add(level)}
 return levels
}
export function filterStudentGroups(groups,{chineseGrade='',publicGrade='',school=''}={}) {
 return groups.filter(group=>(!chineseGrade || chineseGrade==='__none' && !group.chineseLevels?.length || group.chineseLevels?.includes(chineseGrade)) && (!publicGrade || studentGradeKey(group.publicGrade)===studentGradeKey(publicGrade)) && (!school || school==='__unfilled' && !group.publicSchool || text(group.publicSchool)===text(school)))
}

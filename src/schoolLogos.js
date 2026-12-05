const definitions=[
  ['basis-cedar-park','BASIS Cedar Park','svg',['BASIS Cedar Park','BASIS Cedar Park Primary','Basis (Cedar Park Campus)']],
  ['brushy-creek','Brushy Creek Elementary School','png',['Brushy Creek','Brushy Creek Elementary','Brushy Creek Elementary School']],
  ['cactus-ranch','Cactus Ranch Elementary School','png',['Cactus Ranch','Cactus Ranch Elementary','Cactus Ranch Elementary School']],
  ['challenger-avery-ranch','Challenger Avery Ranch','png',['Challenger','Challenger Avery Ranch','Challenger School Avery Ranch','Challenger School - Avery Ranch']],
  ['elsa-england','Elsa England Elementary School','png',['Elsa England','Elsa England Elementary','Elsa England Elementary School','England Elementary School']],
  ['fern-bluff','Fern Bluff Elementary School','png',['Fern Bluff','Fern Bluff Elementary','Fern Bluff Elementary School']],
  ['great-oaks','Great Oaks Elementary School','png',['Great Oak','Great Oaks','Great Oaks Elementary','Great Oaks Elementary School','Great Oaks Elementary Leadership Academy']],
  ['patsy-sommer','Patsy Sommer Elementary School','png',['Sommer','Sommer Elementary','Sommer Elementary School','Patsy Sommer','Patsy Sommer Elementary','Patsy Sommer Elementary School']],
  ['reagan','Reagan Elementary School','png',['Reagan','Reagan Elementary','Reagan Elementary School']],
  ['rutledge','Rutledge Elementary School','png',['Rutledge','Rutledge Elementary','Rutledge Elementary School']]
]
const key=name=>String(name || '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'')
export const schoolLogos=definitions.map(([id,name,ext,aliases])=>({id,name,src:`/school-logos/${id}.${ext}`,aliases,markOnly:['basis-cedar-park','challenger-avery-ranch'].includes(id)}))
const lookup=new Map(schoolLogos.flatMap(logo=>logo.aliases.map(alias=>[key(alias),logo])))
export const schoolLogoFor=name=>lookup.get(key(name)) || null

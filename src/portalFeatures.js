// Keep unfinished parent features available in QA/local development. Feature
// visibility is independent of teacher/admin access and preserves all data.
const deferredParentPages=new Set(['gallery','camp','messages'])
export function portalPageAvailable(page,{environment='production',role='parent'}={}) {
  return role!=='parent' || ['qa','local'].includes(environment) || !deferredParentPages.has(page)
}
export function visiblePortalNavigation(items,context) {
  return items.filter(([page])=>portalPageAvailable(page,context))
}
export function availablePortalPage(page,context) {
  return portalPageAvailable(page,context) ? page : 'home'
}

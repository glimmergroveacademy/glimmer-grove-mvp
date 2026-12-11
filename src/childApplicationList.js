const normalizedName = value => String(value || '').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase()

export function childApplicationPage(groups, { query = '', pendingOnly = true, page = 0 } = {}) {
  const search = normalizedName(query)
  const filtered = groups.filter(group => (!pendingOnly || group.pendingCount > 0) && (normalizedName(group.student).includes(search) || normalizedName(group.studentNumber).includes(search)))
  const pages = Math.max(1, Math.ceil(filtered.length / 5))
  const currentPage = Math.min(Math.max(0,page), pages-1)
  return { items: filtered.slice(currentPage*5,currentPage*5+5), total: filtered.length, page: currentPage, pages }
}

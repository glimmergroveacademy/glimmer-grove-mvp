function termStart(term) {
  const date = Date.parse(term.starts_on || term.startsOn || '')
  if (Number.isFinite(date)) return date
  const year = Number(term.year || String(term.name || '').match(/\d{4}/)?.[0])
  const season = String(term.season || term.name || '').toLowerCase()
  const month = [
    [/spring|春/, 1], [/summer|夏/, 5], [/fall|autumn|秋/, 8], [/winter|冬/, 11]
  ].find(([pattern]) => pattern.test(season))?.[1]
  return year && month != null ? Date.UTC(year, month - 1, 1) : null
}

export function copyableTermIds(terms, targetId) {
  const target = terms.find((term) => term.id === targetId)
  if (!target) return []
  const start = termStart(target)
  if (start == null) return [target.id]
  const previous = terms
    .map((term) => ({ id: term.id, start: termStart(term) }))
    .filter((term) => term.start != null && term.start < start)
    .sort((left, right) => right.start - left.start)[0]
  return previous ? [target.id, previous.id] : [target.id]
}

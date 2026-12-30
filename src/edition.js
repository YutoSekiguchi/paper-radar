// Migrate a known starter collection once. Previous IDs include removed items,
// so somebody's earlier deletions are respected even on the first upgrade.
export function mergeEdition(current, source) {
  if (
    !source?.localEdition ||
    current.localEdition ||
    !current.sourceCaption ||
    current.sourceCaption !== source.priorCaption ||
    !Array.isArray(source.previousIds)
  )
    return current
  const previous = new Set(source.previousIds)
  const unseen = (items, row) => !previous.has(row.id) && !items.some((x) => x.id === row.id)
  const next = { ...current, sourceCaption: source.sourceCaption, localEdition: source.localEdition }
  const normalize = (s) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
  const additions = source.papers.filter(
    (s) =>
      unseen(current.papers, s) &&
      !current.papers.some(
        (p) =>
          (s.doi && normalize(p.doi) === normalize(s.doi)) || normalize(p.title) === normalize(s.title),
      ),
  )
  const keep = current.papers.map((p) => {
    const row = source.papers.find((s) => s.id === p.id)
    if (!row || !previous.has(p.id) || normalize(row.title) !== normalize(p.title)) return p
    const prior = source.priorRows?.[p.id]
    const result = { ...p, collections: row.collections || p.collections }
    if (prior) {
      for (const key of ['authors', 'venue', 'url', 'note', 'citekey'])
        if (p[key] === prior[key] && row[key]) result[key] = row[key]
      if (JSON.stringify(p.tags) === JSON.stringify(prior.tags)) result.tags = row.tags
    }
    return result
  })
  return { ...next, papers: [...keep, ...additions] }
}

import { uid, safeURL } from './data.js'
export const empty = { papers: [], draft: '', queries: [] }
export const validate = (d) =>
  d &&
  Array.isArray(d.papers) &&
  d.papers.every(
    (p) =>
      p &&
      ['title', 'id', 'abstract', 'authors', 'venue', 'doi', 'note', 'status', 'year', 'url'].every(
        (k) => typeof p[k] === 'string',
      ) &&
      (p.citekey === undefined || typeof p.citekey === 'string') &&
      Array.isArray(p.tags) &&
      p.tags.every((t) => typeof t === 'string'),
  ) &&
  typeof d.draft === 'string' &&
  Array.isArray(d.queries) &&
  d.queries.every((s) => typeof s === 'string') &&
  (d.filters === undefined ||
    (Array.isArray(d.filters) &&
      d.filters.every(
        (f) =>
          f &&
          typeof f.word === 'string' &&
          typeof f.acm === 'boolean' &&
          typeof f.recent === 'boolean' &&
          (!f.since || /^\d{4}$/.test(f.since)),
      )))
export const statuses = ['未読', '読む予定', '既読', '引用候補', '資料内引用', '研究業績']
// Reading status can change while a paper remains in both source collections.
export const inStatus = (paper, key) =>
  paper.status === key ||
  (['研究業績', '資料内引用'].includes(key) &&
    Array.isArray(paper.collections) &&
    paper.collections.includes(key))
export function cleanDOI(s = '') {
  return s
    .trim()
    .replace(/^(https?:\/\/(dx\.)?doi.org\/|doi:\s*)/i, '')
    .toLowerCase()
}
export function paper(row) {
  const str = (x) => String(x ?? '').trim()
  const out = Object.fromEntries(
    ['title', 'abstract', 'authors', 'year', 'venue', 'doi', 'note', 'url'].map((k) => [k, str(row[k])]),
  )
  out.doi = cleanDOI(out.doi)
  out.tags = [
    ...new Set(
      (Array.isArray(row.tags) ? row.tags.join(',') : str(row.tags))
        .split(/[,、;；\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ]
  return {
    ...out,
    ...(Array.isArray(row.collections)
      ? { collections: row.collections.filter((t) => typeof t === 'string') }
      : {}),
    ...(typeof row.sourceRecord === 'string'
      ? { sourceRecord: row.sourceRecord, sourcePage: row.sourcePage, sourceKind: row.sourceKind }
      : {}),
    id: row.id || uid(),
    citekey: validKey(row.citekey) ? row.citekey : '',
    status: statuses.includes(row.status) ? row.status : '未読',
    added: row.added || Date.now(),
  }
}
export const demo = {
  papers: [
    [
      '再提出履歴から見る初学者のデバッグ戦略',
      'プログラミング教育におけるフィードバックとコード修正の関係を、初回から最終提出まで比較した。',
      '教育,再提出,フィードバック',
      '引用候補',
    ],
    [
      '説明の粒度はコードの修正にどう影響するか',
      '初学者のデバッグで短い指摘と説明付きのフィードバックを比較する。',
      '教育,デバッグ',
      '未読',
    ],
    [
      '画像を使ったプログラムの動作説明',
      '手描きのスケッチを使って学習者がプログラムの動きを説明する手法。',
      'スケッチ,教育',
      '未読',
    ],
    [
      'ペンの重心位置となぞり操作の精度',
      'スタイラスで曲線をなぞる課題の速度とエラーを測定。',
      'ペン,手書き',
      '読む予定',
    ],
    [
      '手描き軌跡から動く図形を作る',
      'プログラミング初学者が描いた線と実行画面の対応付けを支援する。',
      'スケッチ,プログラミング',
      '既読',
    ],
  ].map(([title, abstract, tags, status], i) =>
    paper({
      title,
      abstract,
      tags,
      status,
      venue: 'デモ研究会',
      authors: '架空の文献 ' + (i + 1),
      year: 2026 - (i % 3),
      id: String(i),
    }),
  ),
  draft:
    '1. 背景\n初学者のプログラミング教育では、フィードバックが課題の理解に重要である。\n\n2. 関連研究\n提出後のデバッグやコード修正を対象とした研究では、説明の粒度も検討されている。\n\n3. 本研究の目的\n本研究では、再提出の履歴から学習者のコード修正の過程を分析する。',
  queries: ['programming feedback', 'pen steering', 'sketch programming'],
}
const normalized = (t) => t.normalize('NFKC').toLowerCase()
export const same = (a, b) =>
  !!(a.doi && b.doi && a.doi === b.doi) ||
  normalized(a.title).replace(/[\s\p{P}]/gu, '') === normalized(b.title).replace(/[\s\p{P}]/gu, '')
function strip(txt = '') {
  return txt
    .replace(/<[^>]{0,400}>/g, ' ')
    .replaceAll('&amp;', '&')
    .replace(/\s+/g, ' ')
    .trim()
}
export function fromCrossref(x) {
  return paper({
    title: strip(x.title?.[0]),
    authors: x.author?.map((a) => [a.given, a.family || a.name].filter(Boolean).join(' ')).join(' / '),
    venue: x['container-title']?.[0] || x.publisher,
    year: x.published?.['date-parts']?.[0]?.[0],
    doi: x.DOI,
    url: safeURL(x.URL),
    abstract: strip(x.abstract),
  })
}
export async function searchWorks(query, params = {}) {
  const q = query.trim()
  const doi = cleanDOI(q)
  if (!q) throw Error('キーワードを入力してください。')
  const direct = /^10\.\d{4,9}\/\S+$/i.test(doi)
  const url = new URL('https://api.crossref.org/works' + (direct ? '/' + encodeURIComponent(doi) : ''))
  if (!direct) {
    url.searchParams.set('query.bibliographic', q)
    url.searchParams.set('rows', '20')
    const filters = []
    if (params.since) filters.push('from-pub-date:' + Number(params.since) + '-01-01')
    if (params.acm) filters.push('prefix:10.1145')
    if (filters.length) url.searchParams.set('filter', filters.join(','))
    if (params.newest) url.searchParams.set('sort', 'published')
  }
  const response = await fetch(url, {
    signal: AbortSignal.timeout(18000),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok)
    throw Error(
      response.status === 404
        ? 'このDOIはCrossrefに見つかりません。'
        : '検索が混み合っています。時間をおくか、BibTeXをご利用ください。',
    )
  const { message } = await response.json()
  return (direct ? [message] : message.items).map(fromCrossref).filter((x) => x.title)
}
export function parseImport(input) {
  const txt = input.trim().replace(/\r/g, '')
  if (/^TY  -/m.test(txt))
    return txt
      .split(/^ER  -.*$/m)
      .map((chunk) => {
        const fields = {}
        for (const line of chunk.split('\n')) {
          const m = line.match(/^([A-Z\d]{2})  - (.*)/)
          if (m) (fields[m[1]] ??= []).push(m[2])
        }
        return paper({
          title: (fields.TI || fields.T1)?.[0],
          authors: fields.AU?.join(' / '),
          doi: fields.DO?.[0],
          url: fields.UR?.[0],
          year: (fields.PY || fields.Y1)?.[0]?.slice(0, 4),
          abstract: fields.AB?.join(' '),
          venue: (fields.JO || fields.T2)?.[0],
          tags: fields.KW,
        })
      })
      .filter((x) => x.title)
  const entries = []
  const start = /@\w+\s*[{(]\s*([^,\s]+),/g
  let m
  while ((m = start.exec(txt))) {
    const fields = {}
    let i = start.lastIndex
    while (i < txt.length) {
      const name = /[\s,]*(\w+)\s*=\s*/y
      name.lastIndex = i
      const nm = name.exec(txt)
      if (!nm) break
      i = name.lastIndex
      const q = txt[i],
        quoted = q === '"',
        braces = q === '{'
      if (quoted || braces) i++
      const begin = i
      let depth = 1
      for (; i < txt.length; i++) {
        if (txt[i] === '\\') {
          i++
          continue
        }
        if (braces && txt[i] === '{') depth++
        if (
          (braces && txt[i] === '}' && --depth === 0) ||
          (quoted && txt[i] === '"') ||
          (!quoted && !braces && /[,})]/.test(txt[i]))
        )
          break
      }
      fields[nm[1].toLowerCase()] = txt
        .slice(begin, i)
        .replace(/[{}]/g, '')
        .replace(/\\([&%_#])/g, '$1')
      if (braces || quoted) i++
    }
    if (fields.title)
      entries.push(
        paper({
          ...fields,
          citekey: m[1],
          authors: fields.author?.split(' and ').join(' / '),
          venue: fields.booktitle || fields.journal || fields.howpublished || fields.publisher,
          tags: fields.keywords,
        }),
      )
    start.lastIndex = Math.max(start.lastIndex, i)
  }
  return entries
}
export function validKey(key) {
  return typeof key === 'string' && /^[\p{L}\p{N}_.:/+-]{1,160}$/u.test(key)
}
export function citeKey(p) {
  return validKey(p.citekey)
    ? p.citekey
    : 'ref' +
        String(p.id)
          .replace(/[^\w-]/g, '')
          .slice(0, 10)
}
export function uniqueKey(p, keys) {
  const base = citeKey(p)
  let key = base,
    n = 1
  while (keys.has(key)) {
    key = base.slice(0, 150) + '-' + ++n
  }
  keys.add(key)
  return { ...p, citekey: key }
}
export function bib(rows) {
  const keys = new Set()

  return rows
    .map((p) => {
      const raw = {
        title: p.title,
        author: p.authors.replaceAll(' / ', ' and '),
        year: p.year,
        howpublished: p.venue,
        doi: p.doi,
        url: p.url,
        abstract: p.abstract,
        keywords: p.tags.join(', '),
      }
      const fields = Object.entries(raw)
        .filter(([, v]) => v)
        .map(([k, v]) => '  ' + k + ' = {' + v.replace(/[{}]/g, '').replace(/([&%#])/g, '\\$1') + '}')
        .join(',\n')
      return '@misc{' + uniqueKey(p, keys).citekey + ',\n' + fields + '\n}'
    })
    .join('\n\n')
}
const stop = new Set(
  'the and for with this that are not was using from their study our these into used results how between were paper based have related work introduction user'.split(
    ' ',
  ),
)
export const glossary = [
  ['再提出', 'resubmission'],
  ['初学者', 'novice'],
  ['初学者', 'beginner'],
  ['プログラミング', 'programming'],
  ['プログラミング教育', 'programming education'],
  ['フィードバック', 'feedback'],
  ['ピアレビュー', 'peer review'],
  ['自動採点', 'automated grading'],
  ['デバッグ', 'debugging'],
  ['コード修正', 'code revision'],
  ['コード生成', 'code generation'],
  ['手書き', 'handwriting'],
  ['手描き', 'sketch'],
  ['スケッチ', 'sketch'],
  ['筆圧', 'pen pressure'],
  ['スタイラス', 'stylus'],
  ['重心', 'center of mass'],
  ['ステアリング', 'steering'],
  ['なぞり', 'tracing'],
  ['ポインティング', 'pointing'],
  ['運動時間', 'movement time'],
  ['移動時間', 'movement time'],
  ['エラー率', 'error rate'],
  ['大規模言語モデル', 'large language model'],
  ['生成AI', 'generative ai'],
]
function tokens(t, bilingual = false) {
  const tokens = normalized(t).match(/[a-z][a-z0-9-]{2,}|[\p{Script=Han}]{2,}|[ァ-ヶー]{3,}/gu) || []
  const words = new Set()
  for (const term of tokens)
    if (!stop.has(term)) {
      words.add(term)
      if (term.length >= 4 && /[\p{Script=Han}]/u.test(term)) {
        for (let j = 0; j < term.length - 1; j++) words.add(term.slice(j, j + 2))
      }
    }
  if (bilingual) {
    const clean = normalized(t)
    for (const [jp, en] of glossary)
      if (clean.includes(normalized(jp)) || new RegExp('\\b' + en + 's?\\b', 'i').test(clean))
        words.add(jp + ' / ' + en)
  }
  return words
}
export function compare(draft, papers, bilingual = false) {
  const segments = draft
    .split(/\n{2,}/)
    .flatMap((x) => x.match(/[\s\S]{1,1000}/g) || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 200)
  const list = segments.map((p, i) => ({ index: i, text: p, terms: tokens(p, bilingual) }))
  const dict = Object.create(null)
  for (const x of list) for (const term of x.terms) (dict[term] ??= []).push(x.index)
  return papers
    .map((paper) => {
      const words = tokens([paper.title, paper.abstract, ...paper.tags].join(' '), bilingual)
      const hits = new Map()
      for (const t of words)
        for (const idx of dict[t] || []) {
          if (!hits.has(idx)) hits.set(idx, [])
          hits.get(idx).push(t)
        }
      const pairs = Array.from(hits, ([i, arr]) => {
        const overlap = arr
          .sort((a, b) => b.length - a.length)
          .filter((x, k, a) => !a.slice(0, k).some((y) => y.includes(x)))
        const used = overlap.filter(
          (t) =>
            !t.includes(' / ') || !overlap.some((w) => !w.includes(' / ') && t.split(' / ').includes(w)),
        )
        return { text: list[i].text, index: i, overlap: used, score: used.length }
      }).sort((a, b) => b.score - a.score)
      return { paper, match: pairs[0], pairs }
    })
    .sort((a, b) => (b.match?.score || 0) - (a.match?.score || 0))
}

export function report(ranking) {
  return [
    '# 関連文献の検討メモ',
    '共通語を手がかりにした候補です。引用する前に原典を確認してください。',
    ...ranking
      .filter((r) => r.match)
      .map(({ paper: p, match: m }) =>
        [
          '## ' + p.title,
          '引用キー　' + citeKey(p),
          [p.authors, p.year, p.venue].filter(Boolean).join(' ・ '),
          p.doi ? 'https://doi.org/' + p.doi : p.url,
          '原稿の区間 ' + (m.index + 1) + '\n> ' + m.text.replaceAll('\n', '\n> '),
          '共通語　' + m.overlap.join('、'),
          '差分メモ　' + (p.note || '未記入'),
        ].join('\n\n'),
      ),
  ].join('\n\n')
}

// Treat aliases as a single tag within each paper. Only the suggestions are
// bounded to popular tags. A manual selection always uses the entire library.
export function topicIndex(papers) {
  const topics = new Map(),
    names = new Map(),
    groups = new Map()
  for (const paper of papers) {
    const row = new Set()
    for (const tag of paper.tags) {
      const name = tag.trim()
      if (!name) continue
      const key = normalized(name)
      if (!names.has(key)) names.set(key, name)
      row.add(names.get(key))
    }
    groups.set(paper, row)
    for (const name of row) topics.set(name, (topics.get(name) || 0) + 1)
  }
  const sorted = [...topics.keys()].sort((a, b) => topics.get(b) - topics.get(a))
  const popular = new Map(sorted.slice(0, 32).map((t, i) => [t, i]))
  const pairs = new Map()
  for (const row of groups.values()) {
    const set = [...row].filter((t) => popular.has(t)).sort((a, b) => popular.get(a) - popular.get(b))
    for (let i = 0; i < set.length; i++)
      for (let j = i + 1; j < set.length; j++) {
        const key = popular.get(set[i]) * 32 + popular.get(set[j])
        if (!pairs.has(key)) pairs.set(key, { tags: [set[i], set[j]], count: 0 })
        pairs.get(key).count++
      }
  }
  const suggestions = [...pairs.values()].sort((a, b) => b.count - a.count).slice(0, 6)
  return { topics, sorted, groups, suggestions }
}

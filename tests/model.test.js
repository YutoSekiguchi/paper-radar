import test from 'node:test'
import assert from 'node:assert/strict'
import {
  demo,
  empty,
  validate,
  parseImport,
  bib,
  same,
  compare,
  fromCrossref,
  cleanDOI,
  topicIndex,
} from '../src/model.js'
test('schema', () => {
  assert.ok(validate(demo))
  assert.ok(validate(empty))
  assert.ok(!validate({ papers: [{ title: 'one' }] }))
})
test('BibTeX supports braces, quotes and Unicode', () => {
  const p = parseImport(
    '@article{test,\n title = {A {B} 文献}, year=2024,author="John and Doe"}\n@misc{p, title="その他"}',
  )
  assert.equal(p.length, 2)
  assert.equal(p[0].year, '2024')
  assert.equal(p[0].title, 'A B 文献')
  assert.equal(parseImport(bib(p))[0].title, p[0].title)
})
test('RIS and deduplication', () => {
  const r = parseImport('TY  - JOUR\nTI  - Some Title\nAU  - Maria\nAU  - Mick\nER  - ')
  assert.equal(r[0].authors, 'Maria / Mick')
  assert.ok(bib(r).includes('Maria and Mick'))
  assert.ok(same(r[0], { title: 'some-title' }))
})
test('scoring and order', () => {
  const p = compare(demo.draft, demo.papers)
  assert.ok(p[0].match.overlap.length > 0)
  assert.equal(compare('', demo.papers)[0].match, undefined)
})
test('DOI lookup mapping', () => {
  assert.equal(cleanDOI('https://doi.org/10.1145/AB'), '10.1145/ab')
  assert.equal(fromCrossref({ title: ['A'], abstract: '<jats:p>x</jats:p>' }).abstract, 'x')
})

import { report, paper } from '../src/model.js'
test('curated cross-language matching is optional', () => {
  const p = paper({
    title: 'Code revision after feedback by novice programmers',
    venue: 'Example Journal',
  })
  const draft = '初学者がフィードバックを受けた後のコード修正'
  assert.equal(compare(draft, [p])[0].match, undefined)
  const r = compare(draft, [p], true)
  assert.ok(r[0].match.score >= 2)
  assert.ok(report(r).includes('Code revision'))
  assert.equal(parseImport(bib([p]))[0].venue, p.venue)
})

import { citeKey, uniqueKey, validKey } from '../src/model.js'
test('citation keys survive filtering, editing and export', () => {
  const [first, second] = parseImport('@article{is2026:note, title={X}}\n@misc{Y-2000, title={Y}}')
  assert.equal(citeKey(first), 'is2026:note')
  assert.equal(parseImport(bib([second, first]))[1].citekey, 'is2026:note')
  assert.ok(bib([second]).startsWith('@misc{Y-2000,'))
  assert.equal(uniqueKey(first, new Set(['is2026:note'])).citekey, 'is2026:note-2')
  assert.ok(!validKey('a}b'))
  const p = paper({ title: 'ABC' })
  assert.equal(citeKey(paper({ ...p, title: 'Q' })), citeKey(p))
})

test('theme suggestions count real joint occurrences once per article', () => {
  const papers = [
    { tags: ['Ａ', 'A', 'a', '検討', 'B'] },
    { tags: ['a', '検討'] },
    { tags: ['単独', '単独'] },
  ]
  const { topics, groups, suggestions } = topicIndex(papers)
  assert.equal(topics.get('Ａ'), 2)
  assert.equal(groups.get(papers[0]).size, 3)
  assert.deepEqual(suggestions[0], { tags: ['Ａ', '検討'], count: 2 })
  assert.equal(suggestions.length, 3)
  assert.ok(!suggestions.some((item) => item.tags.includes('単独')))
  assert.deepEqual(topicIndex([]).suggestions, [])
  const wide = topicIndex([{ tags: Array.from({ length: 200 }, (_, i) => String(i)) }])
  assert.equal(wide.topics.size, 200)
  assert.equal(wide.suggestions.length, 6)
})

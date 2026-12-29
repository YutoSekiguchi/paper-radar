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
  assert.equal(r[0].authors, 'Maria, Mick')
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

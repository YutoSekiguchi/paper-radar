import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeEdition } from '../src/edition.js'
const x = (id) => ({ id, title: id, repo: 'user/' + id, doi: 'doi/' + id, summary: 'initial' })
const start = { sourceCaption: 'before', papers: [{ ...x('a'), title: 'edited' }] }
const seed = {
  sourceCaption: 'after',
  priorCaption: 'before',
  localEdition: 'two',
  previousIds: ['a', 'b'],
  papers: [x('a'), x('b'), x('c')],
}
test('merge a local edition once without reviving deletions or overwriting edits', () => {
  const v = mergeEdition(start, seed)
  assert.deepEqual(
    v.papers.map((r) => r.title),
    ['edited', 'c'],
  )
  assert.equal(v.sourceCaption, 'after')
  const updated = { ...v, papers: [] }
  assert.equal(mergeEdition(updated, seed), updated)
  assert.equal(start.papers.length, 1)
})
test('skip work already saved with a different identifier', () => {
  const d = mergeEdition({ ...start, papers: [{ ...x('current'), doi: 'DOI/C' }] }, seed)
  assert.equal(d.papers.length, 1)
})
test('do not change a different collection or a blank profile', () => {
  const blank = { ...start, sourceCaption: '' }
  assert.equal(mergeEdition(blank, seed), blank)
  assert.equal(mergeEdition(start, null), start)
  assert.equal(mergeEdition(start, { ...seed, priorCaption: 'another' }), start)
})

test('one work can be cited in a slide and be a publication, keeping local changes', () => {
  const old = { ...x('a'), note: 'a', authors: 'short' }
  const data = { ...start, papers: [{ ...old, note: 'personal' }] }
  const src = {
    ...seed,
    priorRows: { a: old },
    papers: [{ ...old, authors: 'full', collections: ['資料内引用', '研究業績'] }],
  }
  const after = mergeEdition(data, src)
  assert.equal(after.papers.length, 1)
  assert.equal(after.papers[0].note, 'personal')
  assert.equal(after.papers[0].authors, 'full')
  assert.equal(after.papers[0].collections.length, 2)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { compareText, sentences, hintFor, words } from '../dist/engine/typing.js'
const check = (answer) => compareText(sentences[0], answer)
test('all nine prompts accept different punctuation, capitalisation and spacing', () => {
  assert.equal(new Set(sentences).size, 9)
  for (const sentence of sentences) {
    const v = compareText(sentence, '  ' + words(sentence).join(' ,  \n').toUpperCase() + '!')
    assert.equal(v.percent, 100)
    assert.deepEqual(v.changes, [])
  }
})
test('missing middle word leaves following words aligned', () => {
  const v = check('Pip carrots')
  assert.deepEqual([v.percent, v.matched, v.total], [67, 2, 3])
  assert.equal(hintFor(v.changes[0]), 'Add “picks” before “carrots”.')
})
test('word at end can be added', () =>
  assert.equal(hintFor(check('Pip picks').changes[0]), 'Add “carrots” at the end.'))
test('substitution gives a single correction', () => {
  const v = check('Pip packs carrots')
  assert.equal(v.changes.length, 1)
  assert.equal(hintFor(v.changes[0]), 'Change “packs” to “picks”.')
})
test('extra words count and repeats cannot inflate the score', () => {
  const v = check('Pip Pip picks carrots')
  assert.equal(v.percent, 75)
  assert.equal(hintFor(v.changes[0]), 'Remove the extra word “Pip” at position 2.')
  assert.equal(check('Pip Pip Pip').percent, 33)
  assert.equal(compareText(sentences[8], 'I can ask for help when need it').matched, 8)
})
test('words must be in order', () => assert.equal(check('carrots picks Pip').matched, 1))
test('blank input gives no matches', () => {
  assert.equal(check('  ...').matched, 0)
  assert.equal(compareText('', '').percent, 0)
})
test('Unicode text retains letters and combining marks', () =>
  assert.deepEqual(words('என் பெயர் Pip.'), ['என்', 'பெயர்', 'Pip']))

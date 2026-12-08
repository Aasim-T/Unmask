import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Session, present } from '../dist/engine/index.js'
const deck = JSON.parse(readFileSync('data/deck.json', 'utf8'))

// Reconstruct the Step 7 panel geometry only for this regression test.
function original(n, gap) {
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 3),
      width = Math.min(3, n - row * 3)
    return {
      x: 80 + ((i % 3) - (width - 1) / 2) * gap,
      y: 80 + (row - (Math.ceil(n / 3) - 1) / 2) * gap,
      r: 11,
    }
  })
}
function cues(dots) {
  const x = dots.map((d) => d.x),
    y = dots.map((d) => d.y)
  const span = (values) => Math.max(...values) - Math.min(...values) + 2 * dots[0].r
  return {
    height: span(y),
    width: span(x),
    rows: new Set(y).size,
    cols: new Set(x).size,
    ink: dots.reduce((a, d) => a + d.r ** 2, 0),
  }
}
function run(old, rule, tie) {
  const scores = [],
    splits = {}
  for (let k = 0; k < 16; k++)
    for (const reverse of [true, false]) {
      const seq = [(k + 0.25) / 16, reverse ? 0.25 : 0.75]
      const s = new Session(deck, { comparison: true, random: () => seq.shift() })
      s.start()
      for (let i = 0; i < 8; i++) {
        const v = s.view()
        const [a, b] = v.display.groups.map(
          (g) =>
            cues(old ? original(g.dots.length, v.access.layout === 'Usual' ? 32 : 52) : g.dots)[
              rule
            ],
        )
        s.select(a === b ? tie : a > b ? 'A' : 'B')
        s.confirm()
        s.next()
      }
      s.prefer('Decide later')
      const r = s.report()
      scores.push(r.correct)
      const { usual, moreSpace } = r.comparison.totals
      const key = usual + '/' + moreSpace
      splits[key] = (splits[key] ?? 0) + 1
    }
  return { scores, splits }
}
test('Step 7 height rule scores 7/8 across the 32 configurations', () => {
  const result = run(true, 'height', 'A')
  assert.deepEqual(result.scores, Array(32).fill(7))
  assert.deepEqual(result.splits, { '4/3': 16, '3/4': 16 })
})
test('Each scored group spans three rows and columns, equally wide and tall', () => {
  for (const item of deck.items)
    for (const layout of ['Usual', 'More space']) {
      const [a, b] = present(item, layout, 'both').groups.map((g) => cues(g.dots))
      for (const q of [a, b]) {
        assert.equal(q.height, layout === 'Usual' ? 86 : 126)
        assert.equal(q.width, q.height)
        assert.equal(q.rows, 3)
        assert.equal(q.cols, 3)
      }
    }
})
test('Fixed ties on either side yield 4/8 for each geometry rule in every sequence', () => {
  for (const rule of ['height', 'width', 'rows', 'cols'])
    for (const tie of ['A', 'B']) {
      const result = run(false, rule, tie)
      assert.deepEqual(result.scores, Array(32).fill(4))
      assert.deepEqual(result.splits, { '2/2': 32 })
    }
})
test('Known limitation: summed dot area still identifies every larger set', () => {
  assert.deepEqual(run(false, 'ink', 'A').scores, Array(32).fill(8))
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { targets, move, details } from '../dist/engine/harvest.js'
test('Teacher starts have three different playable targets', () => {
  for (const game of ['count', 'share'])
    for (let i = 1; i <= 8; i++) {
      if (game === 'share' && i % 2) {
        assert.throws(() => targets(game, i))
        continue
      }
      const goals = targets(game, i)
      assert.equal(new Set(goals).size, 3)
      assert.ok(goals.every((n) => n >= 1 && n <= 8 && (game === 'count' || !(n % 2))))
    }
})
test('Reversible count selection and bounded plots', () => {
  for (let goal = 1; goal <= 8; goal++) {
    let t = { game: 'count', goal, moves: [] }
    for (let i = 0; i < goal; i++) t = move(t, i)
    assert.equal(details(t).success, true)
    assert.equal(details(move(t, 0)).success, false)
    assert.deepEqual(move(t, 8), t)
  }
})
test('Sharing requires every carrot and equal amounts for all routes', () => {
  for (const goal of [2, 4, 6, 8])
    for (let mask = 0; mask < 2 ** goal; mask++) {
      let t = { game: 'share', goal, moves: [] },
        red = 0
      for (let i = 0; i < goal; i++) {
        assert.equal(details(t).success, false)
        const b = (mask >> i) & 1
        t = move(t, b)
        red += 1 - b
      }
      assert.equal(details(t).success, red === goal / 2)
      assert.equal(move(t, 0), t)
    }
})

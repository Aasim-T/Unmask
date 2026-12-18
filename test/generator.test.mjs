import test from 'node:test'
import assert from 'node:assert/strict'
import { answer } from '../dist/engine/deck.js'
import { generate, accepted, baseline, counterexample } from '../dist/engine/stimuli/generator.js'
import { audit, predict, validPicture } from '../dist/engine/stimuli/geometry.js'

test('U1 · both inversions of the 16 original schedules admit the three perfect rules', () => {
  for (let seed = 0; seed < 32; seed++) {
    const items = baseline(seed, 'A')
    const { scores } = audit(items)
    assert.deepEqual([scores.left, scores.area, scores.perimeter, scores.position], [4, 8, 8, 8])
    for (const q of items) {
      const changed = counterexample(q, seed)
      assert.ok(changed && validPicture(changed))
      assert.equal(changed.layout, q.layout)
      assert.equal(answer(changed), answer(q))
      assert.ok(predict(changed, 0).position)
      assert.notEqual(predict(changed, 0).position, answer(q))
    }
  }
})
test('U2 · 10,000 blocks plus 1,024 fresh seeds pass geometry and cue checks', () => {
  const check = (seed, i) => {
    const block = generate(seed, ['explore', 'confirm', 'transfer'][i % 3])
    assert.ok(accepted(block))
    assert.ok(block.attempts <= 32)
    assert.equal(block.items.filter((q) => q.a > q.b).length, 4)
    for (const layout of ['Usual', 'More space']) {
      const same = block.items.filter((q) => q.layout === layout)
      assert.equal(same.length, 4)
      assert.equal(same.filter((q) => q.a > q.b).length, 2)
    }
    for (const q of block.items)
      for (const dots of [q.A, q.B]) {
        for (const d of dots) {
          assert.ok(d.r >= 7 && Math.min(d.x, d.y, 160 - d.x, 160 - d.y) >= d.r)
          for (const other of dots)
            if (d !== other)
              assert.ok(Math.hypot(d.x - other.x, d.y - other.y) >= d.r + other.r + 4)
        }
      }
  }
  for (let i = 0; i < 10000; i++) check(i, i)
  for (let i = 0; i < 1024; i++) check((0xf31a0041 + Math.imul(i, 2654435761)) >>> 0, i)
})
test('U2 · deterministic regeneration, bounded fallback and tamper detection', () => {
  for (const stage of ['explore', 'confirm', 'transfer'])
    for (let i = 0; i < 64; i++) {
      const fixed = generate(i, stage, 0)
      assert.ok(fixed.fallback && accepted(fixed))
      assert.deepEqual(generate(i, stage), generate(i, stage))
    }
  assert.throws(() => generate(-1))
  const block = generate(12)
  for (const change of [
    (b) => b.items.reverse(),
    (b) => b.items[0].A.pop(),
    (b) => (b.items[0].A[0].x = 300),
    (b) => (b.items[0].A[0].r = 1),
    (b) => (b.items[2].B[1] = b.items[2].B[0]),
    (b) => (b.items = baseline(12, 'A')),
    (b) => (b.items[3].a = 3.3),
  ]) {
    const copy = structuredClone(block)
    change(copy)
    assert.equal(accepted(copy), false)
  }
})

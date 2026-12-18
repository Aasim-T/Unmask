import assert from 'node:assert/strict'
import { baseline, generate, accepted } from '../dist/engine/stimuli/generator.js'
import { audit, cues, heldOut, positionStress } from '../dist/engine/stimuli/geometry.js'
import { makeBlock } from '../dist/engine/investigation.js'
import { defaultPreferences } from '../dist/engine/preferences.js'
import { record } from '../dist/engine/events.js'
import { blockResult, classify } from '../dist/engine/evidence.js'

const methods = ['A', 'B', 'C', 'D'],
  rules = [...cues, 'challenge']
const n = 1024
const results = Object.fromEntries(
  methods.map((k) => [
    k,
    {
      worst: 0,
      exposed: 0,
      perfectPosition: 0,
      scores: Object.fromEntries(rules.map((c) => [c, 0])),
      failures: Object.fromEntries(rules.map((c) => [c, 0])),
    },
  ]),
)
let retries = 0,
  fallback = 0,
  ms = 0
for (let i = 0; i < n; i++) {
  const seed = (0xa1277000 + Math.imul(i, 104729)) >>> 0
  const before = performance.now()
  const block = generate(seed)
  ms += performance.now() - before
  retries += block.attempts - 1
  fallback += Number(block.fallback)
  assert.ok(accepted(block))
  for (const method of methods) {
    const items = method === 'D' ? block.items : baseline(seed, method)
    assert.deepEqual(
      items.map(({ a, b, layout }) => [a, b, layout]),
      block.items.map(({ a, b, layout }) => [a, b, layout]),
    )
    const result = results[method],
      { scores, failed } = audit(items)
    scores.challenge = items.reduce((s, q) => s + heldOut(q), 0)
    result.worst += Math.max(...cues.map((k) => Math.max(scores[k], 8 - scores[k]))) / n
    result.exposed += Number(failed.length > 0)
    result.perfectPosition += Number(positionStress(items) === 8)
    for (const rule of rules) {
      result.scores[rule] += scores[rule] / n
      result.failures[rule] += Number(Math.abs(scores[rule] - 4) > 1)
    }
  }
}
console.log('Synthetic only. Mean / 8 and number of blocks outside 3–5 of', n)
console.table(
  Object.fromEntries(
    rules.map((rule) => [
      rule,
      Object.fromEntries(
        methods.map((m) => {
          const r = results[m]
          return [m, r.scores[rule].toFixed(3) + ' · ' + r.failures[rule]]
        }),
      ),
    ]),
  ),
)
console.table(
  methods.map((m) => ({
    method: m,
    exposed: results[m].exposed,
    perfectPosition: results[m].perfectPosition,
    meanStrongest: results[m].worst,
  })),
)
console.log({ blocks: n, retries, fallback, meanMs: ms / n })
assert.equal(results.D.exposed, 0)
assert.equal(results.D.perfectPosition, 0)
assert.ok(results.D.worst < results.C.worst)
assert.equal(results.A.scores.position, 8)
for (const k of ['area', 'perimeter', 'position'])
  assert.ok(results.D.scores[k] < results.A.scores[k])

function directions(stage) {
  let block
  // Condition this null test on having passed the block-level integrity gates.
  for (let seed = 0; seed < 64; seed++) {
    block = generate(seed, stage)
    const s = block.items.reduce((a, q) => a + heldOut(q), 0)
    if (!block.fallback && s > 0 && s < 8) break
  }
  const template = makeBlock(block, defaultPreferences, true)
  const counts = new Map([
    [-1, 0],
    [0, 0],
    [1, 0],
  ])
  let different = 0,
    gap = 0
  for (let bits = 0; bits < 256; bits++) {
    const rounds = template.map((r, i) =>
      record(record(r, { type: 'select', index: (bits >> i) & 1 }), { type: 'submit' }),
    )
    const row = blockResult(block, rounds)
    different += Number(row.delta !== 0)
    gap += Number(Math.abs(row.delta) >= 2)
    counts.set(row.direction, counts.get(row.direction) + 1)
  }
  assert.equal(different, 186)
  assert.equal(gap, 74)
  console.log({ stage, seed: block.seed, different, gap, directions: Object.fromEntries(counts) })
  return counts
}
const [first, next, transfer] = ['explore', 'confirm', 'transfer'].map(directions)
for (const size of [1, 2, 3]) {
  const tally = {}
  for (const [a, x] of first)
    for (const [b, y] of next)
      for (const [c, z] of transfer) {
        const status = classify([a, b, c].slice(0, size))
        tally[status] = (tally[status] || 0) + (x * y * z) / 256 ** (3 - size)
      }
  console.log('Uniform guessing across', size, 'block(s) of 8, out of', 256 ** size, tally)
}

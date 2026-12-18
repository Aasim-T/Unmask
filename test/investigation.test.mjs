import test from 'node:test'
import assert from 'node:assert/strict'
import { start, finish, record, replay, reconstruct } from '../dist/engine/events.js'
import { generate } from '../dist/engine/stimuli/generator.js'
import { predict } from '../dist/engine/stimuli/geometry.js'
import {
  makeBlock,
  opening,
  probePair,
  suggest,
  transferTasks,
  alternative,
} from '../dist/engine/investigation.js'
import { stages, evaluate, totals, charts, uncertainty, classify } from '../dist/engine/evidence.js'
import {
  defaultPreferences as p,
  serializePreferences,
  parsePreferences,
} from '../dist/engine/preferences.js'

const doAll = (r, ...actions) =>
  actions.reduce(
    (s, a) =>
      record(
        s,
        typeof a === 'string'
          ? { type: a }
          : typeof a === 'number'
            ? { type: 'move', value: a }
            : a,
      ),
    r,
  )
const select = (index) => ({ type: 'select', index })
const change = (settings) => ({ type: 'view', settings })
const dots = { ...p, representation: 'dots' }
const share = () => start(opening('share'), p)
const six = [0, 1, 0, 1, 0, 1]

test('U3 · every step reconstructs. Finished rounds are immutable', () => {
  const r = doAll(share(), 0, 1, 1, 'undo', change(dots), 'hint', 0, 1, 0, 1, 'submit')
  assert.deepEqual(replay(r, 3).turn.moves, [0, 1, 1])
  assert.deepEqual(replay(r, 4).turn.moves, [0, 1])
  assert.deepEqual(replay(r).turn.moves, six)
  assert.ok(replay(r).helped && replay(r).changed && replay(r).correct)
  assert.equal(record(r, { type: 'undo' }), r)
  assert.equal(record(r, { type: 'submit' }), r)
  assert.deepEqual(finish([r, doAll(share(), 'skip')], p), {
    rounds: [r, doAll(share(), 'skip')],
    finished: true,
    preference: p,
  })
  assert.throws(() => finish([share()], p))
  assert.throws(() => reconstruct([{ type: 'finish', preference: null }, r.start]))
  assert.throws(() => reconstruct([{ type: 'undo' }]))
  assert.throws(() => reconstruct([r.start, { type: 'submit' }]))
})
test('U3 · one group at a time, draft changes, undo and valid selection required', () => {
  const r = makeBlock(generate(0), { ...p, input: 'sequential' }, true)[0]
  const a = doAll(r, select(1), 'submit')
  assert.equal(replay(a).status, 'open')
  const b = doAll(a, { type: 'look', side: 'B' }, change(dots))
  assert.equal(replay(b).choice, 1)
  assert.equal(replay(doAll(b, 'undo', select(2))).choice, null)
  assert.equal(replay(doAll(b, 'submit')).status, 'answered')
})
test('U4 · valid alternatives preserve totals. Transfer never mistakes correction for independent success', () => {
  const first = doAll(share(), ...six, 'submit')
  const tasks = transferTasks(first, 22)
  assert.deepEqual(
    tasks.map((t) => t.format ?? t.material),
    ['dots', 'flowers', 'equation', 'order', 'stars'],
  )
  assert.equal(tasks.at(-1).goal, 8)
  const order = tasks[3]
  assert.deepEqual(order.options[order.correct], six)
  assert.deepEqual(order.options[1 - order.correct], alternative(six))
  assert.deepEqual(alternative(six).sort(), [...six].sort())
  assert.ok(replay(doAll(start(order, p), select(order.correct), 'submit')).correct)
  assert.ok(!replay(doAll(start(order, p), select(1 - order.correct), 'submit')).correct)
  assert.throws(() => alternative([0, 0]))
  assert.ok(
    !transferTasks(doAll(share(), 0, 0, 0, 0, 0, 0, 'submit'), 22).some(
      (t) => t.format === 'order',
    ),
  )
  assert.deepEqual(transferTasks(doAll(share(), 'skip'), 9), [])
  const count = doAll(start(opening('count'), p), 0, 1, 1, 1, 2, 3, 'submit')
  assert.equal(replay(count).correct, true)
  assert.equal(transferTasks(count, 9).at(-1).goal, 7)
})

const blocks = stages.map((s) => generate(0, s))
function simulate(block, mode, prefs = p, extra = []) {
  return makeBlock(block, prefs, true).map((r, i) => {
    const q = r.start.task.picture
    const correct = q.a > q.b ? 0 : 1
    const vote = predict(q, i)
    let choice = correct
    if (mode === 'left') choice = 0
    if (mode === 'area' || mode === 'position') choice = vote[mode] === 'B' ? 1 : 0
    if (mode === 'wide' || mode === 'usual')
      choice = r.start.settings.spacing === mode ? correct : 1 - correct
    return doAll(r, select(choice), ...extra, 'submit')
  })
}
test('U4 · probes change only the intended setting, reverse sides and remain outside inference', () => {
  const rounds = simulate(blocks[0], 'wide')
  assert.equal(suggest(rounds).probe, 'spacing')
  assert.equal(suggest(simulate(blocks[0], 'wide', p, ['assistance'])).probe, 'sequence')
  for (const probe of ['sequence', 'decoration', 'switch', 'spacing']) {
    const pair = probePair(rounds, probe, p, 17)
    assert.equal(pair.length, 2)
    const [a, b] = pair.map((r) => r.start)
    assert.equal(a.task.picture.a, b.task.picture.b)
    assert.equal(a.task.picture.b, b.task.picture.a)
    assert.equal(Object.keys(p).filter((k) => a.settings[k] !== b.settings[k]).length, 1)
    assert.deepEqual(evaluate([blocks[0]], rounds), evaluate([blocks[0]], rounds.concat(pair)))
  }
})
test('U5 · require replication on distinct quantities, reverse directions conflict, preference stays separate', () => {
  const rounds = blocks.flatMap((b) => simulate(b, 'wide'))
  assert.equal(
    new Set(blocks.flatMap((b) => b.items.map((q) => [q.a, q.b].sort().join('/')))).size,
    12,
  )
  assert.equal(evaluate(blocks, rounds).status, 'Repeated observation')
  assert.equal(evaluate([blocks[0]], rounds.slice(0, 8)).status, 'Preliminary observation')
  const mixed = rounds.slice(0, 16).concat(simulate(blocks[2], 'usual'))
  assert.equal(evaluate(blocks, mixed).status, 'Conflicting observations')
  assert.equal(classify([1, 1, 0]), 'Insufficient evidence')
  assert.equal(uncertainty(0, 0), null)
  assert.equal(uncertainty(4, 0), 0.125)
  assert.equal(uncertainty(2, 2), 1)
  const result = finish(rounds, p)
  assert.equal(result.preference.spacing, 'usual')
  assert.equal(charts(rounds, p).preference[0].value, 0)
  assert.equal(charts(rounds, p).preference[1].value, 12)
  assert.deepEqual(charts(rounds, null).preference, [])
})
test('U5 · missing, changed, duplicated, biased and invalid observations fail closed', () => {
  const b = blocks[0],
    good = simulate(b, 'wide')
  const skip = doAll(makeBlock(b, p, true)[2], 'skip')
  const bad = structuredClone(b)
  bad.items[0].A[0].r = 0
  for (const rounds of [
    [],
    good.slice(1),
    good.concat(good),
    [...good.slice(0, -1), skip],
    simulate(b, 'wide', p, ['hint']),
    simulate(b, 'wide', p, ['assistance']),
    simulate(b, 'wide', p, [change(dots)]),
    simulate(b, 'left'),
    simulate(b, 'area'),
    simulate(b, 'all'),
    [...good.slice(0, 4), ...simulate(b, 'wide', dots).slice(4)],
  ])
    assert.equal(evaluate([b], rounds).status, 'Insufficient evidence')
  assert.ok(evaluate([b], simulate(b, 'left')).reasons.some((s) => s.includes('one side')))
  assert.equal(evaluate([b], simulate(b, 'position')).status, 'Insufficient evidence')
  assert.equal(evaluate([bad], good).status, 'Insufficient evidence')
  assert.equal(evaluate([generate(0, 'explore', 0)], good).status, 'Insufficient evidence')
  assert.equal(evaluate([b, b], good.concat(good)).status, 'Insufficient evidence')
  assert.equal(evaluate(blocks, good).status, 'Insufficient evidence')
  assert.deepEqual(totals([good[0], skip, simulate(b, 'wide', p, ['hint'])[0]]), {
    independent: 1,
    supported: 1,
    unfinished: 1,
  })
})
test('U6 · settings allowlist, version and size, zero history or identity', () => {
  const text = serializePreferences({ ...dots, answers: [3, 4], name: 'secret', ink: 'secret' })
  assert.deepEqual(parsePreferences(text), dots)
  assert.ok(!text.includes('secret'))
  for (const bad of [
    { ...p, version: 2 },
    { ...p, scan: -10 },
    { ...p, theme: 'auto' },
    { ...p, audio: 1 },
    { ...p, answers: [] },
    [],
    null,
    {},
    { ...p, input: undefined },
  ])
    assert.throws(() => parsePreferences(JSON.stringify(bad)))
  assert.throws(() => parsePreferences(' '.repeat(1025) + text))
  assert.throws(() => parsePreferences('{"__proto__":0,' + text.slice(1)))
})

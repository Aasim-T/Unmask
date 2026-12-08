import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validate, answer, present, Session, SwitchScan } from '../dist/engine/index.js'
const deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url)))
const sample = () => new Session(deck, { sample: true, comparison: true })
function complete(s = sample(), hook = () => {}, preference = 'More space') {
  s.start()
  for (let i = 0; i < 8; i++) {
    hook(s, i)
    if (s.view().phase === 'question') {
      s.select('B')
      s.confirm()
    }
    s.next()
  }
  s.prefer(preference)
  return s
}
test('72 unequal pairs × 2 layouts preserve quantities, containment and answer', () => {
  let total = 0
  for (let a = 1; a <= 9; a++)
    for (let b = 1; b <= 9; b++)
      if (a !== b) {
        total++
        for (const l of ['Usual', 'More space']) {
          const output = present({ a, b }, l, 'both')
          assert.deepEqual(
            output.groups.map((g) => g.dots.length),
            [a, b],
          )
          assert.equal(answer({ a, b }), a > b ? 'A' : 'B')
          for (const g of output.groups) {
            assert.deepEqual(present({ a, b }, l, 'one', g.side).groups, [g])
            for (const p of g.dots) {
              assert.ok(p.x >= p.r && p.y >= p.r && p.x + p.r <= 160 && p.y + p.r <= 160)
              assert.ok(
                g.dots.every((q) => p === q || Math.hypot(p.x - q.x, p.y - q.y) >= p.r + q.r),
              )
            }
          }
        }
      }
  assert.equal(total, 72)
})
test('invalid values fail before use', () => {
  validate(deck)
  const cases = [
    (d) => (d.items[0].a = 0),
    (d) => (d.items[0].a = 10),
    (d) => (d.items[0].a = 4.5),
    (d) => (d.items[0].a = 6),
    (d) => (d.items[0].id = '02'),
    (d) => (d.items[0].layout = 'More space'),
    (d) => (d.items[0].pair = 'IV'),
    (d) => (d.allowedOrders[0] = d.items.map((x) => x.id)),
    (d) => (d.allowedOrders[0] = d.allowedOrders[2]),
    (d) => (d.practice.scored = true),
    (d) => (d.practice.a = 6),
    (d) => d.demoOrder.reverse() && d.demoOrder.pop(),
    (d) => (d.items[0].layout = '?'),
    (d) => d.items.pop(),
    (d) => (d.version = 'old'),
  ]
  for (const f of cases) {
    const d = structuredClone(deck)
    f(d)
    assert.throws(() => new Session(d))
  }
  assert.throws(() => new Session(deck, { random: () => 1 }))
})
test('32 configurations × 256 answer strings match independent counts and chance histogram', () => {
  let evaluated = 0
  for (const [index, order] of deck.allowedOrders.entries())
    for (const reverse of [false, true]) {
      const histogram = [0, 0, 0, 0, 0]
      for (let mask = 0; mask < 256; mask++) {
        const draws = [(index + 0.5) / 16, reverse ? 0.1 : 0.9]
        const s = new Session(deck, { comparison: true, random: () => draws.shift() })
        s.start()
        let normal = 0,
          wide = 0
        for (const [i, id] of order.entries()) {
          const item = deck.items.find((x) => x.id === id),
            v = s.view()
          const w = (item.layout === 'More space') !== reverse
          assert.equal(v.id, id)
          assert.equal(v.access.layout, w ? 'More space' : 'Usual')
          const chosen = (mask >> i) & 1 ? 'B' : 'A'
          if (item.a > item.b === (chosen === 'A')) w ? wide++ : normal++
          s.select(chosen)
          assert.ok(s.confirm())
          assert.equal(s.confirm(), false)
          s.next()
        }
        s.prefer('Either')
        assert.deepEqual(s.report().comparison.totals, { usual: normal, moreSpace: wide, outOf: 4 })
        histogram[Math.abs(normal - wide)]++
        evaluated++
      }
      assert.deepEqual(histogram, [70, 112, 56, 16, 2])
    }
  assert.equal(evaluated, 8192)
})
test('practice and follow-up never add records, learner can choose lower score', () => {
  const s = sample()
  for (let i = 0; i < 2; i++) {
    s.select('B')
    s.confirm()
  }
  complete(s, (s) => {
    const v = s.view(),
      x = deck.items.find((x) => x.id === v.id)
    s.select((v.access.layout === 'Usual') === x.a > x.b ? 'A' : 'B')
    s.confirm()
  })
  const r = s.report()
  assert.deepEqual(r.comparison.totals, { usual: 4, moreSpace: 0, outOf: 4 })
  assert.equal(r.practiceCompleted, true)
  s.followUp()
  assert.equal(s.view().access.layout, 'More space')
  assert.deepEqual(
    s.view().display.groups.map((x) => x.dots.length),
    [3, 6],
  )
  s.select('B')
  s.confirm()
  assert.deepEqual(s.report().rows, r.rows)
  assert.ok(s.report().followUpCompleted)
})
test('layout change retains choice, revising is unscored until commit, and returning remains mixed', () => {
  const s = complete(sample(), (s, i) => {
    if (i) return
    s.select('A')
    s.setAccess({ layout: 'More space' })
    assert.equal(s.view().pending, 'A')
    s.setAccess({ layout: 'Usual' })
    s.select(null)
    assert.equal(s.confirm(), false)
    s.select('B')
    s.confirm()
    assert.equal(s.skip(), false)
  })
  const r = s.report()
  assert.equal(r.mixed, 1)
  assert.equal(r.answered, 8)
  assert.equal(r.rows[0].choice, 'B')
  assert.equal(r.rows[0].correct, true)
  assert.equal(r.comparison.eligible, 3)
  assert.equal(r.comparison.totals, null)
})
test('skips and changes in different pairs explain two exclusions', () => {
  const r = complete(sample(), (s, i) => {
    if (i === 0) s.setAccess({ layout: 'More space' })
    if (s.view().id === '03') s.skip()
  }).report()
  assert.equal(r.comparison.eligible, 2)
  assert.equal(r.skipped, 1)
  assert.equal(r.answered, 7)
  assert.equal(r.rows.find((x) => x.id === '03').correct, null)
})
test('help re-evaluates comparison immediately and does not mutate a snapshot', () => {
  const s = complete(),
    old = s.report()
  s.assistance('01', true)
  assert.equal(s.report().comparison.totals, null)
  assert.equal(old.comparison.eligible, 4)
  s.assistance('01', false)
  assert.deepEqual(s.report(), old)
  old.rows[0].formats.length = 0
  assert.equal(s.report().rows[0].formats.length, 1)
})
test('free choice never produces layout totals or changes layout between items', () => {
  const s = complete(new Session(deck, { access: { layout: 'More space' } }), (s) =>
    assert.equal(s.view().access.layout, 'More space'),
  )
  assert.equal(s.report().comparison, null)
})
test('sequential and nonvisual exploration are reversible and outside comparison', () => {
  const s = complete(sample(), (s, i) => {
    s.setAccess({ mode: 'one' })
    s.group('B')
    assert.equal(s.view().display.groups[0].side, 'B')
    s.setAccess({ mode: 'explore' })
    let n = 1
    while (s.moveDot(1)) n++
    assert.equal(n, deck.items.find((x) => x.id === s.view().id).b)
    assert.equal(s.view().display.label, 'Dot')
    s.group('A')
    assert.equal(s.moveDot(-1), false)
  })
  assert.equal(s.report().comparison.eligible, 0)
})
test('switching input or theme invalidates comparisons', () => {
  for (const change of [{ input: 'keyboard' }, { theme: 'dark' }]) {
    const r = complete(sample(), (s, i) => {
      if (i === 1) s.setAccess(change)
    }).report()
    assert.equal(r.comparison.totals, null)
    assert.equal(r.answered, 8)
  }
})
test('pause hides work, cancelled exit restores it and early finish cannot score it', () => {
  const s = sample()
  s.start()
  s.select('A')
  const before = s.view()
  s.pause()
  assert.deepEqual(s.view(), { phase: 'paused', sample: true })
  assert.equal(s.confirm(), false)
  assert.throws(() => s.next())
  s.resume()
  s.requestFinish()
  s.finish(false)
  assert.deepEqual(s.view(), before)
  s.requestFinish()
  s.finish(true)
  s.prefer('Decide later')
  assert.equal(s.report().answered, 0)
  assert.equal(s.report().unanswered, 8)
  assert.equal(s.report().comparison.eligible, 0)
  s.followUp()
  assert.equal(s.view().phase, 'choose')
  s.chooseOnce('Usual')
  s.skip()
  assert.equal(s.report().preference, 'Decide later')
})
test('discarded sessions cannot leak into a new learner or mutate the deck', () => {
  const d = structuredClone(deck),
    s = new Session(d, { sample: true })
  d.items[0].a = 9
  s.start()
  assert.equal(s.view().display.groups[0].dots.length, 4)
  s.clear()
  assert.equal(s.view().phase, 'closed')
  assert.throws(() => s.report())
  assert.throws(() => s.start())
  const live = new Session(deck)
  assert.equal(live.view().sample, false)
  assert.equal(live.view().pending, null)
})
test('switch requires release, old ticks cannot select, resume never activates', () => {
  const c = new SwitchScan(['A', 'B', 'pause'])
  assert.equal(c.snapshot().ms, 3000)
  assert.equal(c.press().type, 'start')
  c.release()
  const old = c.snapshot().token
  c.tick(old)
  c.tick(old)
  assert.deepEqual(c.press(), { type: 'action', id: 'B' })
  c.actions(['send', 'change', 'pause'])
  assert.equal(c.press(true).type, 'ignore')
  assert.equal(c.press().type, 'ignore')
  c.release()
  c.blur()
  assert.equal(c.press().type, 'resume')
  assert.equal(c.press().type, 'ignore')
  c.release()
  c.tick(c.snapshot().token)
  c.tick(c.snapshot().token)
  assert.equal(c.press().id, 'pause')
  assert.equal(c.snapshot().state, 'paused')
})
test('three idle cycles wait for an explicit restart', () => {
  const c = new SwitchScan(['select', 'pause'], 1700)
  c.press()
  c.release()
  for (let i = 0; i < 6; i++) c.tick(c.snapshot().token)
  assert.equal(c.snapshot().state, 'waiting')
  assert.equal(c.press().type, 'start')
  assert.throws(() => c.actions(['send']))
  assert.throws(() => c.setInterval(0))
})
test('a learner can decline further comparisons mid-item without losing work', () => {
  const s = sample()
  s.start()
  s.select('B')
  s.setAccess({ layout: 'More space' })
  s.leaveComparison()
  assert.equal(s.view().pending, 'B')
  s.confirm()
  s.next()
  s.skip()
  s.next()
  assert.equal(s.view().access.layout, 'More space')
  s.requestFinish()
  s.finish(true)
  s.prefer('Either')
  assert.equal(s.report().answered, 1)
  assert.equal(s.report().comparison, null)
})
test('switch-only activation completes a simulated flow without duplicate submissions', () => {
  const s = new Session(deck, { sample: true, access: { input: 'switch' } })
  const c = new SwitchScan(['start', 'pause'])
  c.press()
  c.release()
  function fire(menu, desired) {
    c.actions([...menu, 'pause'])
    assert.ok(menu.includes(desired) || desired === 'pause')
    while (c.snapshot().highlight !== desired) c.tick(c.snapshot().token)
    const event = c.press()
    assert.equal(event.id, desired)
    assert.equal(c.press(true).type, 'ignore')
    c.release()
    return event.id
  }
  if (fire(['start'], 'start')) s.start()
  s.select(fire(['A', 'B', 'skip'], 'A'))
  if (fire(['send', 'change'], 'pause') === 'pause') s.pause()
  assert.equal(c.press().type, 'resume')
  s.resume()
  c.release()
  assert.equal(s.view().pending, 'A')
  if (fire(['send', 'change'], 'change')) s.select(null)
  s.select(fire(['A', 'B', 'skip'], 'B'))
  if (fire(['send', 'change'], 'send')) s.confirm()
  if (fire(['next', 'finish'], 'finish')) s.requestFinish()
  s.finish(fire(['no', 'yes'], 'yes') === 'yes')
  s.prefer(fire(['Usual', 'More space', 'Either'], 'More space'))
  assert.equal(s.report().answered, 1)
  assert.equal(s.report().correct, 1)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from '../dist/src/store.js'

function harness() {
  const store = createStore()
  function run(...actions) {
    for (const a of actions) store.dispatch(a, store.read())
    return store.read()
  }
  return { ...store, run }
}
test('a stale click cannot submit or skip the next item', () => {
  const app = harness()
  let updates = 0
  const stop = app.subscribe(() => updates++)
  const draft = app.run('free', 'begin', 'pickB')
  assert.equal(app.read(), draft)
  const next = app.run('send', 'next')
  app.dispatch('send', draft)
  app.dispatch('skip', draft)
  assert.equal(app.read(), next)
  assert.equal(updates, 5)
  stop()
  assert.equal(app.run('finish', 'yes', 'pref0').report, null)
  assert.equal(app.run('show').report.answered, 1)
  assert.equal(updates, 5)
})
test('help, theme, alternate input and cancelling finish preserve the draft', () => {
  const app = harness()
  const draft = app.run('compare', 'begin', 'pickA')
  const back = app.run(
    'help',
    'finish',
    'cancel',
    'back',
    'view',
    'toggle',
    'keyboard',
    'pause',
    'resume',
  )
  assert.equal(back.view.pending, 'A')
  assert.equal(back.view.id, draft.view.id)
  assert.equal(back.view.access.input, 'keyboard')
  const { report } = app.run('send', 'finish', 'yes', 'pref1', 'show')
  assert.equal(report.mixed, 1)
  assert.equal(report.rows[0].assisted, false)
  assert.equal(report.rows[0].reason, 'Format changed')
})
test('review is absent while paused, at handover and during reset', () => {
  const app = harness()
  assert.equal(app.run('free', 'begin', 'skip', 'finish', 'yes', 'pref2').report, null)
  const review = app.run('show')
  assert.equal(review.report.skipped, 1)
  assert.equal(app.run('pause').report, null)
  assert.equal(app.run('resume', 'clear').report, null)
  const clean = app.run('wipe')
  app.dispatch('again', review)
  assert.equal(clean, app.read())
  assert.equal(clean.view, null)
  assert.equal(clean.report, null)
  app.configure({ sample: false }, clean)
  const next = app.run('free', 'finish', 'yes', 'pref3', 'show')
  assert.equal(next.report.sample, false)
  assert.equal(next.report.skipped, 0)
  assert.equal(next.report.preference, 'Decide later')
})
test('invalid data shows a recoverable setup message without a partial session', () => {
  const app = createStore({ items: [] })
  app.dispatch('free', app.read())
  assert.equal(app.read().failed, true)
  assert.equal(app.read().view, null)
  app.dispatch('restart', app.read())
  assert.equal(app.read().failed, false)
})

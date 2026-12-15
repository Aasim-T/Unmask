import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
const origin = 'http://127.0.0.1:4173'
const deck = JSON.parse(readFileSync('data/deck.json', 'utf8'))
const server = await preview({ preview: { host: '127.0.0.1', port: 4173, strictPort: true } })
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  const context = await browser.newContext({ reducedMotion: 'no-preference' })
  const page = await context.newPage()
  const errors = [],
    requests = [],
    issues = []
  page.setDefaultTimeout(4000)
  page.on('pageerror', (e) => errors.push(e.message))
  context.on('request', (req) => requests.push([req.method(), req.url()]))
  const click = async (...actions) => {
    for (const a of actions) await page.locator('[data-a="' + a + '"]').click()
  }
  const see = async (text) => page.getByText(text, { exact: true }).first().waitFor()
  const groups = () =>
    page.locator('.dots').evaluateAll((nodes) => nodes.map((n) => n.childElementCount))
  const metrics = () => page.locator('.metrics strong').allTextContents()
  const clear = async () => {
    await click('clear', 'wipe')
    await see('Sample session')
  }
  let checks = 0
  async function audit(stage) {
    await page.evaluate(() => document.fonts.ready)
    if (!(await page.evaluate(() => !!window.axe)))
      await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
    const results = await page.evaluate(async () => {
      const result = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })
      return result.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])
    })
    checks++
    if (results.length) issues.push([stage, results])
  }
  await page.goto(origin)
  await see('Offline ready')
  await context.setOffline(true)
  await page.reload()
  await see('Offline ready')
  await audit('Garden')
  await page.locator('[data-g=compare]').click()
  await audit('Setup')
  await page.locator('[data-val=switch]').click()
  await audit('Switch setup')
  await page.locator('[data-val=touch]').click()
  const baseline = requests.length
  await click('compare')
  await audit('Unscored practice')
  await click('pickB', 'send', 'begin')
  // React can reuse the primary practice button as the secondary Skip button.
  // During a background fade, its new label can briefly lose contrast.
  assert.equal(await page.locator('[data-a="skip"]').evaluate(
    el => getComputedStyle(el).transitionDuration), '0s')
  assert.deepEqual(await groups(), [4, 6])
  const geometry = () =>
    page
      .locator('.dots circle')
      .evaluateAll((nodes) => nodes.map((n) => [n.cx.baseVal.value, n.cy.baseVal.value]))
  const before = await geometry()
  await click('pickA', 'space')
  await see('Selected A · Not sent')
  assert.notDeepEqual(before, await geometry())
  assert.deepEqual(await groups(), [4, 6])
  await audit('Selected draft')
  await click('view')
  await audit('Display controls')
  await click('one', 'lookB')
  await audit('One group')
  await click('help')
  await audit('Local help')
  await click('back', 'skip')
  await audit('Confirm skip')
  await click('back', 'view', 'explore', 'lookB', 'dot', 'repeat')
  await audit('Dot exploration')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await see('Paused')
  assert.equal(await page.locator('.dots,.status,.metrics,.line,.big').count(), 0)
  await audit('Paused')
  await click('resume', 'view', 'both', 'pickB', 'send')
  await audit('Recorded answer')
  await click('next', 'skip', 'finish')
  await audit('Finish confirmation')
  await click('yes')
  await audit('Preference')
  await click('pref1')
  await audit('Handover')
  await click('show')
  assert.deepEqual(await metrics(), ['1', '1', '6', '1'])
  await see('Too few matched questions to compare layouts.')
  await audit('Review')
  await click('again')
  assert.deepEqual(await groups(), [3, 6])
  await see('Usual space')
  await audit('Follow-up')
  await click('pickA', 'send')
  assert.deepEqual(await metrics(), ['1', '1', '6', '1'])
  await click('clear')
  await audit('Clear confirmation')
  await click('wipe')
  assert.equal(requests.length, baseline, 'network traffic during activity')
  console.log(
    'PASS offline sample, help-independent review, draft, pause, skip, follow-up, clear and traffic',
  )
  await page.locator('[data-mode=classroom]').click()
  await page.locator('[data-val=keyboard]').click()
  await page.locator('#theme').click()
  await click('compare', 'begin')
  const order = []
  for (let i = 0; i < 8; i++) {
    await see('Classroom practice')
    const [a, b] = await groups()
    const item = deck.items.find((x) => x.a === a && x.b === b)
    assert(item)
    order.push(item.id)
    const wantRight = (await page.locator('[data-a=space]').innerText()) === 'More space'
    const side = b > a === wantRight ? 'B' : 'A'
    await click('pick' + side, 'send', 'next')
  }
  assert(deck.allowedOrders.some((row) => row.join() === order.join()))
  await click('pref1', 'show')
  assert.deepEqual(await metrics(), ['8', '0', '0', '0'])
  await see('Chosen for next time · More space')
  assert.match(
    await page.locator('.guide').innerText(),
    /Usual 4 of 4 correct. More space 0 of 4 correct/,
  )
  await audit('Dark classroom review')
  await click('aid' + order[0])
  await see('Too few matched questions to compare layouts.')
  assert.doesNotMatch(await page.locator('.guide').innerText(), /of 4 correct/)
  await click('again')
  await see('Usual space')
  await click('skip')
  await clear()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  await click('free', 'begin', 'finish', 'yes', 'pref3', 'show')
  assert.deepEqual(await metrics(), ['0', '0', '8', '0'])
  await click('again')
  await audit('One-time choice')
  await click('once1', 'pickB', 'send')
  await see('Chosen for next time · Decide later')
  await clear()
  console.log(
    'PASS classroom order, all eight answers, help exclusions, lower-scoring preference, deferred choice and clean handoff',
  )
  await click('free', 'begin', 'pickA')
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
  )
  await see('Start with free choice')
  await click('free', 'begin', 'pickA')
  await page.reload()
  await page.locator('[data-g=compare]').click()
  await see('Start with free choice')
  const state = await page.evaluate(async () => ({
    stored: localStorage.length + sessionStorage.length + (await indexedDB.databases()).length,
    files: await Promise.all(
      (await caches.keys()).map(async (k) =>
        (await (await caches.open(k)).keys()).map((req) => new URL(req.url).pathname),
      ),
    ),
  }))
  assert.equal(state.stored, 0)
  assert.equal(state.files.length, 1)
  assert.equal(state.files[0].length, 3)
  assert(state.files[0].every((name) => /^\/(index.html|assets\/[^/]+\.(css|js))$/.test(name)))
  assert(requests.every(([method, url]) => method === 'GET' && new URL(url).origin === origin))
  console.log(
    'PASS cache allowlist, no learner storage, simulated restored history and offline reload',
  )
  await page.goto(pathToFileURL(resolve('Unmask.html')).href)
  await see('Offline copy')
  await page.locator('[data-g=compare]').click()
  await page.locator('[data-val=switch]').click()
  await click('free')
  await page.clock.install()
  await page.keyboard.down('Space')
  await page.keyboard.down('Space')
  await page.clock.fastForward(4000)
  const scan = () => page.locator('button.scan').getAttribute('data-a')
  assert.equal(await scan(), 'pickA')
  await page.keyboard.up('Space')
  await page.clock.fastForward(3100)
  assert.equal(await scan(), 'pickB')
  await page.keyboard.press('Space')
  await see('Selected B · Not sent')
  await page.keyboard.press('Escape')
  await see('Paused')
  await page.keyboard.press('Space')
  await see('Selected B · Not sent')
  await page.reload()
  await page.locator('[data-g=compare]').click()
  await see('Start with free choice')
  assert.deepEqual(errors, [])
  console.log('PASS offline portable file, Space latch, scan timing and deliberate resume')
  if (issues.length) console.dir(issues, { depth: 8 })
  assert.equal(issues.length, 0)
  console.log('PASS axe-core checks on ' + checks + ' rendered states')
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  server.httpServer.close()
}

import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { parsePreferences, defaultPreferences } from '../dist/engine/preferences.js'
import { generate } from '../dist/engine/stimuli/generator.js'
import { audit, positionStress } from '../dist/engine/stimuli/geometry.js'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
let server
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const p = await ctx.newPage(),
    errors = [],
    issues = [],
    traffic = []
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.message))
  ctx.on('request', (req) => {
    if (/^https?:/.test(req.url())) traffic.push(req.url())
  })
  await ctx.setOffline(true)
  const launch = pathToFileURL(resolve('Unmask-Investigation.html')).href
  const button = (name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
  const hit = async (...names) => {
    for (const name of names) await button(name).click()
  }
  const see = async (text) =>
    p
      .getByText(text, { exact: typeof text === 'string' })
      .first()
      .waitFor()
  const game = (id) => p.locator('[data-lab="' + id + '"]').tap()
  const g = async (...ids) => {
    for (const id of ids) await p.locator('[data-g="' + id + '"]').click()
  }
  const checkWidth = async (name) => {
    await p.evaluate(() => document.fonts.ready)
    const failures = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.lab button,.lab table,.lab input,.lab .lab-sheet,.lab .lab-groups',
        ),
      ]
        .filter(
          (el) =>
            el.offsetWidth > 0 &&
            (el.getBoundingClientRect().right > innerWidth + 1 ||
              el.getBoundingClientRect().left < -1 ||
              el.scrollWidth > el.clientWidth + 2),
        )
        .map((el) => el.tagName + ' ' + el.textContent.slice(0, 60)),
    )
    if (failures.length) issues.push([name, 'overflow', failures])
  }
  async function check(name) {
    await checkWidth(name)
    if (!(await p.evaluate(() => !!window.axe)))
      await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
    const result = await p.evaluate(async () => {
      const res = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })
      return res.violations.map((v) => [
        v.id,
        v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
      ])
    })
    if (result.length) issues.push([name, result])
  }
  await p.goto(launch)
  await check('Launcher')
  await hit('Investigate visual shortcuts', 'Generate a counterexample', 'Show all rules')
  await see(/shortcut chooses A/)
  await check('Counterexample')
  await hit('Go back', 'Settings')
  const upload = async (data) =>
    p.locator('input[type=file]').setInputFiles({
      name: 'settings.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await upload({ ...defaultPreferences, answers: [1] })
  await see(/Cannot load/)
  await upload({ padding: 'x'.repeat(1200) })
  await see(/Cannot load/)
  const prefs = { ...defaultPreferences, theme: 'dark', motion: 'reduced', input: 'sequential' }
  await upload(prefs)
  await see(/Settings loaded/)
  await check('Preferences')
  const saving = p.waitForEvent('download')
  await hit('Export settings')
  const file = await saving
  assert.deepEqual(parsePreferences(readFileSync(await file.path(), 'utf8')), prefs)
  await hit('Apply settings')
  await check('Dark launcher')
  await game('compare')
  await hit('Try both spacings')
  assert.ok(await button('Choose A').isDisabled())
  assert.ok(await p.locator('.lab .goal img').isVisible())
  const promptBounds = await p.locator('.lab-dots').boundingBox()
  await hit('Show B', 'Choose B', 'Settings', 'More space', 'Simple dots', 'Apply settings')
  assert.ok(!(await p.locator('.lab .goal img').isVisible()))
  assert.deepEqual(await p.locator('.lab-dots').boundingBox(), promptBounds)
  assert.equal(await button('Choose B').getAttribute('aria-pressed'), 'true')
  await hit('Pause')
  assert.equal(await p.locator('.lab-dots').count(), 0)
  await hit(
    'Resume',
    'Hint',
    'Submit',
    'Skip',
    'Finish early',
    'Finish now',
    'Decide later',
    'Open review',
  )
  await see('Insufficient evidence')
  await see('Help or a hint was used')
  await see('A display or control changed mid-question')
  await hit(
    'Explain this observation',
    'View evidence limitations',
    'Replay solution',
    'Start replay',
    'Next step',
  )
  await check('Dark report')
  await hit(
    'Investigate visual shortcuts',
    'Generate a counterexample',
    'Go back',
    'Clear session',
    'Clear everything',
  )
  await check('Cleared')
  assert.equal(await p.locator('.lab-report').count(), 0)
  await hit('Settings', '2 seconds', 'Apply settings')
  await p.keyboard.press('Space')
  await p.locator('button.scan').waitFor()
  await p.keyboard.press('Space')
  await p.reload()
  await game('share')
  await g('Red', 'Red')
  await hit('Undo', 'Settings', 'Simple dots', 'Apply settings')
  await g('Blue', 'Red', 'Blue', 'Red', 'Blue')
  await p.keyboard.press('Escape')
  await see('Take a break')
  await hit(
    'Resume',
    'Submit',
    'Replay my solution',
    'Start replay',
    'Next step',
    'Show alternative representation',
  )
  await see('1 = 1 + 0')
  await check('Replay')
  await hit('Try transfer activities')
  await check('Equal dots')
  await p.locator('.lab-answers button').first().click()
  await hit('Submit')
  await see('Share 6 flowers equally')
  await g('Red', 'Blue', 'Red', 'Blue', 'Red', 'Blue')
  await hit('Submit', /6 = 3 \+ 3/, 'Submit')
  await see('Which order did you use?')
  await p.locator('.lab-answers button').first().click()
  await hit('Submit')
  await see('Share 8 stars equally')
  await g('Red', 'Blue', 'Red', 'Blue', 'Red', 'Blue', 'Red', 'Blue')
  await hit(
    'Submit',
    'Choose settings and finish',
    'More space',
    'Choose these settings',
    'Open review',
  )
  await see(/6\. Share 8 stars/)
  await p.emulateMedia({ media: 'print' })
  assert.equal(await p.locator('button:visible').count(), 0)
  assert.ok((await p.pdf({ format: 'A4' })).length > 10000)
  await p.emulateMedia({ media: 'screen' })
  await hit('Keep summary and play again')
  await see(/summary kept/)
  await game('count')
  await g('plot1', 'plot0', 'plot2', 'plot3')
  await hit('Submit', 'Try transfer activities', 'Skip')
  await see('Pick 4 flowers')
  await hit('Skip', 'Skip', 'Choose settings and finish', 'Decide later', 'Open review')
  await see('Sessions kept in this tab')
  await hit('Clear all and exit', 'Clear everything')
  assert.equal(await p.getByText(/summary kept/).count(), 0)
  await game('share')
  await g('Red', 'Blue')
  await hit('Settings', 'Simple dots', 'One at a time', 'Keep for the rest of the activity')
  await g('Red', 'Blue', 'Red', 'Blue')
  await hit('Submit', 'Try transfer activities', 'Show B')
  assert.equal(await p.locator('.lab-answers > button').count(), 1)
  await p.locator('.lab-answers > button').click()
  await hit('Submit')
  await see('Share 6 dots equally')
  await hit('Clear', 'Clear everything')
  console.log(
    'PASS portable settings, offline transfers, support, pause, replay, print, opt-in history and clear',
  )

  // Lock random selection in this test only. The browser must expose the very same SVG geometry.
  await p.addInitScript(() => {
    crypto.getRandomValues = (buf) => buf.fill(0)
  })
  await p.reload()
  await game('compare')
  await hit('Try both spacings')
  for (const stage of ['explore', 'confirm', 'transfer']) {
    const block = generate(0, stage),
      rendered = []
    for (const [i, item] of block.items.entries()) {
      const width = [320, 390, 1280, 1024][i % 4]
      await p.setViewportSize({ width, height: 900 })
      await p.evaluate(
        (z) => (document.documentElement.style.zoom = String(z)),
        i % 4 === 3 ? 2 : 1,
      )
      await checkWidth(stage + i)
      const groups = await p.locator('.lab-dots').evaluateAll((nodes) =>
        nodes.map((el) => {
          const bounds = el.getBoundingClientRect()
          return {
            size: bounds.width,
            height: bounds.height,
            ink: getComputedStyle(el).color,
            dots: Array.from(el.querySelectorAll('circle'), (c) => {
              const b = c.getBoundingClientRect()
              return {
                x: Math.round(((b.left + b.width / 2 - bounds.left) * 160) / bounds.width),
                y: Math.round(((b.top + b.height / 2 - bounds.top) * 160) / bounds.height),
                r: Math.round((b.width * 80) / bounds.width),
                inside:
                  b.left >= bounds.left &&
                  b.top >= bounds.top &&
                  b.bottom <= bounds.bottom &&
                  b.right <= bounds.right,
                visible: b.width > 9 && b.height > 9,
              }
            }),
          }
        }),
      )
      assert.equal(groups.length, 2)
      assert.equal(groups[0].ink, groups[1].ink)
      for (const [j, group] of groups.entries()) {
        assert.ok(Math.abs(group.size - group.height) < 1)
        assert.ok(group.dots.every((d) => d.visible && d.inside))
        group.dots = group.dots.map(({ x, y, r }) => ({ x, y, r }))
        assert.deepEqual(group.dots, j ? item.B : item.A)
      }
      rendered.push({ ...item, A: groups[0].dots, B: groups[1].dots })
      const isA = item.a > item.b === (item.layout === 'More space')
      await hit(isA ? 'Choose A' : 'Choose B', 'Submit')
    }
    assert.deepEqual(audit(rendered).failed, [])
    assert.ok(positionStress(rendered) < 8)
    if (stage === 'explore') {
      await hit('Together and one at a time')
      for (let j = 0; j < 2; j++) {
        if (await button('Show B').isVisible()) await hit('Show B')
        await hit('Choose A', 'Submit')
      }
      await hit('Try confirmation questions')
    } else if (stage === 'confirm') await hit('Try unfamiliar quantities')
  }
  await hit('Choose settings and finish', 'Choose these settings', 'Open review')
  await see('Repeated observation')
  await see(/Optional pair · Together and one at a time/)
  await check('Zoomed matched report')
  await p.setViewportSize({ width: 320, height: 850 })
  await p.evaluate(() => {
    document.documentElement.style.zoom = '1'
    document.documentElement.style.fontSize = '200%'
  })
  await checkWidth('Narrow 200%')
  await p.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
  )
  await see('Garden investigations')
  assert.equal(await p.locator('.lab-report').count(), 0)
  assert.deepEqual(
    await p.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      (await indexedDB.databases()).length,
    ]),
    [0, 0, 0],
  )
  assert.deepEqual(traffic, [])
  console.log(
    'PASS 24 rendered questions, 3 matched blocks, optional pair, 320px, 200% zoom, restored history and offline privacy',
  )

  if (issues.length) console.dir(issues, { depth: 9 })
  server = await preview({ preview: { host: '127.0.0.1', port: 4176, strictPort: true } })
  const web = await browser.newPage()
  web.on('pageerror', (e) => errors.push(e.message))
  await web.goto('http://127.0.0.1:4176/#investigate')
  await web.getByText(/Offline ready/).waitFor({ timeout: 12000 })
  await web.waitForFunction(() => !!navigator.serviceWorker.controller)
  await web.context().setOffline(true)
  await web.reload()
  await web.getByText('Garden investigations').waitFor()
  await web.getByRole('button', { name: 'Pip’s Garden' }).click()
  await web.locator('[data-g=teacher]').waitFor()
  assert.deepEqual(errors, [])
  assert.equal(issues.length, 0)
  console.log('PASS investigations service worker, original Garden, reflow and axe-core')
} finally {
  await browser.close()
  server?.httpServer.closeAllConnections()
  server?.httpServer.close()
}

import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const file = pathToFileURL(resolve('Unmask.html')).href
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 450 } })
  page.setDefaultTimeout(4000)
  await page.goto(file)
  await page.locator('[data-g=compare]').click()
  await page.locator('h1').waitFor()
  const press = (key) => page.keyboard.press(key)
  const focus = () =>
    page.evaluate(
      () =>
        document.activeElement.dataset.a ||
        document.activeElement.dataset.val ||
        document.activeElement.tagName,
    )
  async function key(target) {
    const answer = await page.evaluate((id) => {
      const nodes = [...document.querySelectorAll('button,select')].filter(
        (n) => n.getClientRects().length,
      )
      return [
        nodes.indexOf(document.activeElement),
        nodes.findIndex((n) => (n.dataset.a || n.dataset.val) === id),
      ]
    }, target)
    assert(answer[1] >= 0, 'missing target ' + target)
    const backwards = answer[0] > answer[1]
    for (let i = 0; i <= 25; i++) {
      if ((await focus()) === target) break
      await press(backwards ? 'Shift+Tab' : 'Tab')
    }
    assert.equal(await focus(), target)
    assert(
      await page.evaluate(() => {
        const el = document.activeElement,
          r = el.getBoundingClientRect(),
          style = getComputedStyle(el)
        return (
          style.outlineStyle !== 'none' &&
          parseFloat(style.outlineWidth) >= 2 &&
          r.top >= -1 &&
          r.bottom <= innerHeight + 1 &&
          el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        )
      }),
      'focus missing or obscured on ' + target,
    )
    await press('Enter')
  }
  const status = () => page.locator('#say').innerText()
  for (const a of ['keyboard', 'free', 'begin']) await key(a)
  const tree = await page.locator('#app').ariaSnapshot()
  assert.match(tree, /img "Group A dot pattern.*Explore dots/)
  assert.match(tree, /img "Group B dot pattern.*Explore dots/)
  assert.doesNotMatch(tree, /4 dots|6 dots|correct|answer key|score:/i)
  await key('pickA')
  await key('view')
  await key('explore')
  assert.equal(await focus(), 'repeat')
  assert.equal(await status(), 'Group A. Dot. First.')
  await key('dot')
  assert.equal(await status(), 'Group A. Dot.')
  await page.evaluate(() => {
    window.repeated = 0
    const ob = new MutationObserver(() => {
      window.repeated++
    })
    ob.observe(document.getElementById('say'), { childList: true, subtree: true })
  })
  await key('repeat')
  assert.equal(await status(), 'Group A. Dot.')
  assert(await page.evaluate(() => window.repeated > 0))
  await key('view')
  await key('explore')
  assert.equal(await status(), 'Group A. Dot.')
  await key('dot')
  await key('dot')
  assert.equal(await status(), 'Group A. Dot. Last.')
  assert.equal(await focus(), 'repeat')
  await key('lookB')
  assert.equal(await status(), 'Group B. Dot. First. A still selected.')
  await key('help')
  await key('back')
  assert.equal(await focus(), 'help')
  await press('Escape')
  assert.equal(await page.locator('h1').innerText(), 'Paused')
  assert.doesNotMatch(
    await page.locator('body').ariaSnapshot(),
    /Selected A|Choose A|Group B|First dot/,
  )
  await key('resume')
  assert.equal(await focus(), 'help')
  for (const a of ['pickB', 'send', 'next', 'skip', 'finish', 'yes', 'pref1', 'show']) await key(a)
  assert.deepEqual(await page.locator('.metrics strong').allTextContents(), ['1', '1', '6', '1'])
  await key('pause')
  assert.doesNotMatch(
    await page.locator('body').ariaSnapshot(),
    /More space|Teacher review|submitted|Chose B/,
  )
  for (const a of ['resume', 'again', 'skip', 'clear', 'wipe']) await key(a)
  assert.equal(
    await page
      .locator('h1')
      .innerText()
      .then((t) => t.replace(/\s+/g, ' ')),
    'Let’s play with dots.',
  )
  console.log(
    'PASS keyboard-only journey, visible focus, accessibility tree, repeated status updates, paused content hidden',
  )
  const touch = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await touch.goto(file)
  await touch.locator('[data-g=compare]').click()
  for (const a of [
    'free',
    'begin',
    'pickA',
    'space',
    'pickB',
    'send',
    'finish',
    'yes',
    'pref1',
    'show',
  ])
    await touch.locator('[data-a="' + a + '"]').tap()
  assert.deepEqual(await touch.locator('.metrics strong').allTextContents(), ['1', '0', '7', '1'])
  await touch.locator('[data-a=clear]').tap()
  await touch.locator('[data-a=wipe]').tap()
  await touch.locator('[data-mode=sample]').waitFor()
  console.log('PASS emulated touch response, spacing, review and reset')
} finally {
  await browser.close()
}

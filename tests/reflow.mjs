import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const file = pathToFileURL(resolve(process.argv[2] || 'Unmask.html')).href
const cases = [
  [320, 568, 'base', ''],
  [640, 450, 'text200', 'html {font-size:200%!important}'],
  [
    320,
    568,
    'spacing',
    '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} p{margin-bottom:2em!important}',
  ],
  [1280, 900, 'cssZoom', 'html{zoom:2}'],
  [320, 568, 'narrow200', 'html{font-size:200%!important}'],
]
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(3500)
  const failures = []
  for (const [width, height, label, style] of cases) {
    await page.setViewportSize({ width, height })
    await page.goto(file)
    await page.reload()
    await page.locator('[data-g=compare]').click()
    await page.locator('h1').waitFor()
    if (style) await page.addStyleTag({ content: style })
    await page.evaluate(() => document.fonts.ready)
    const actions = [
      'setup',
      'switchPicker',
      'touchPicker',
      'compare',
      'begin',
      'pickA',
      'space',
      'view',
      'explore',
      'lookB',
      'dot',
      'help',
      'back',
      'pause',
      'resume',
      'skip',
      'back',
      'pickB',
      'send',
      'next',
      'skip',
      'finish',
      'yes',
      'pref3',
      'show',
      'aid01',
      'again',
      'once1',
      'skip',
      'clear',
      'wipe',
    ]
    const misses = new Set()
    for (const action of actions) {
      if (action.endsWith('Picker'))
        await page.locator('[data-val="' + action.slice(0, -6) + '"]').click()
      else if (action !== 'setup') await page.locator('[data-a="' + action + '"]').click()
      const errs = await page.evaluate(() => {
        let errors = []
        if (document.documentElement.scrollWidth > innerWidth + 1) errors.push('horizontal scroll')
        for (const el of document.querySelectorAll(
          'h1,h2,legend,p,button,select,.intro,.tiles,.metrics>div,.line,footer,.brand,.tag,small,.status,.guide',
        )) {
          if (!el.getClientRects().length) continue
          if (
            (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) ||
            (el.offsetHeight > 0 &&
              ['hidden', 'clip', 'scroll', 'auto'].includes(getComputedStyle(el).overflowY) &&
              el.scrollHeight > el.clientHeight + 2)
          )
            errors.push(
              'overflow ' +
                (el.dataset.a ?? el.className ?? el.tagName) +
                ' ' +
                el.textContent.slice(0, 15),
            )
        }
        return errors
      })
      for (const err of errs) misses.add(err)
    }
    if (misses.size) failures.push([label, ...misses])
    console.log(label, actions.length, 'views', misses.size, 'overflow types')
  }
  if (failures.length) console.log(JSON.stringify(failures))
  assert.equal(failures.length, 0)
} finally {
  await browser.close()
}

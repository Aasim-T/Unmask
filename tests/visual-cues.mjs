import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  const page = await browser.newPage()
  await page.goto(pathToFileURL(resolve(process.argv[2] || 'Unmask.html')).href)
  page.setDefaultTimeout(3500)
  const click = (a) => page.locator('[data-a="' + a + '"]').click()
  for (const layout of ['Usual', 'More space']) {
    await page.reload()
    await page.locator('[data-g=compare]').click()
    await page.locator('[data-val="' + layout + '"]').click()
    await click('free')
    await click('begin')
    let ties = 0,
      heights = []
    for (let i = 0; i < 8; i++) {
      const [a, b] = await page
        .locator('svg.dots')
        .evaluateAll((groups) => groups.map((g) => g.getBBox().height))
      assert(a > 0 && b > 0)
      heights.push([a, b])
      if (a === b) ties++
      await click(a >= b ? 'pickA' : 'pickB')
      await click('send')
      await click('next')
    }
    await click('pref2')
    await click('show')
    const text = await page.locator('#app p').filter({ hasText: 'correct out of' }).innerText()
    console.log(JSON.stringify({ layout, heights, ties, summary: text }))
    if (!process.argv[2]) {
      assert.equal(ties, 8)
      assert.match(text, /^4 correct out of 8/)
    }
  }
} finally {
  await browser.close()
}

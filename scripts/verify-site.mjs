// Run after the build. A new public file needs deliberate review.
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const dir = process.argv[2] || 'site'
const load = f => readFileSync(dir + '/' + f)
const html = load('index.html').toString()
const worker = load('sw.js').toString()
const js = html.match(/src="\/(assets\/index-[\w-]+\.js)"/)?.[1]
const css = html.match(/href="\/(assets\/index-[\w-]+\.css)"/)?.[1]
assert.ok(js && css, 'Missing local bundle')
const files = ['index.html', ...[js, css].sort()]
assert.deepEqual(readdirSync(dir).sort(), ['assets','index.html','sw.js'])
assert.deepEqual(readdirSync(dir+'/assets').sort(),files.slice(1).map(x=>x.slice(7)))
assert.ok(worker.includes(JSON.stringify(files)))
assert.doesNotMatch(html, /(?:src|href)="https?:/i)
const hash = createHash('sha256')
for (const f of files) hash.update(f).update(load(f))
assert.ok(worker.includes(hash.digest('hex').slice(0,20)), 'Stale cache identifier')
let raw=0, compressed=0
for (const f of [...files,'sw.js']) {
  const bytes=load(f)
  raw+=bytes.length
  compressed+=gzipSync(bytes).length
  console.log(createHash('sha256').update(bytes).digest('hex'),f)
}
console.log('Total bytes including service worker',raw,'Local gzip estimate',compressed)
assert.ok(compressed < 900 * 1024, 'Review bundle size before releasing')
console.log('PASS file allowlist, offline manifest, version, and size budget')

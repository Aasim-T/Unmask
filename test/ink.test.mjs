import test from 'node:test'
import assert from 'node:assert/strict'
import { example } from '../src/ink/example.js'
import { recognize } from '../src/ink/recognize.js'

// Draw simple test marks into a local pixel buffer. These paths and all
// variants are synthetic. They are not used to estimate performance on children.
function makeImage(paths, r = 5, shade = 33, shift = 0) {
  const width = 1040,
    height = 300
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (const path of paths)
    for (let j = 1; j < path.length; j++) {
      const [x, y] = path[j - 1],
        [a, b] = path[j],
        n = Math.max(1, Math.abs(a - x), Math.abs(b - y))
      for (let k = 0; k <= n; k++) {
        const cx = Math.round(x + ((a - x) * k) / n) + shift,
          cy = Math.round(y + ((b - y) * k) / n)
        for (let i = -r; i <= r; i++)
          for (let m = -r; m <= r; m++) {
            if (i * i + m * m > r * r) continue
            const idx = ((cy + i) * width + cx + m) * 4
            data.fill(shade, idx, idx + 3)
          }
      }
    }
  return { data, width, height }
}
const hi = [
  [
    [141, 71],
    [139, 199],
  ],
  [
    [221, 73],
    [215, 197],
  ],
  [
    [138, 132],
    [220, 132],
  ],
  [
    [260, 76],
    [320, 73],
  ],
  [
    [291, 74],
    [289, 197],
  ],
  [
    [260, 197],
    [319, 195],
  ],
]
const digits = [
  [
    [146, 95],
    [155, 80],
    [178, 71],
    [200, 70],
    [223, 79],
    [226, 101],
    [214, 123],
    [153, 192],
    [221, 192],
  ],
  [
    [280, 71],
    [243, 148],
    [323, 148],
  ],
  [
    [311, 84],
    [311, 194],
  ],
]
const get = (img, mode) =>
  recognize(img, mode)
    .words.map((w) => w.value)
    .join(' ')
test('new image distinct from the sample has an independent reading', () => {
  assert.equal(get(makeImage(hi), 'capitals'), 'HI')
  assert.equal(get(makeImage(example), 'capitals'), 'HELP')
  assert.equal(get(makeImage(example, 3, 155, 42), 'letters'), 'help')
})
test('digit model reads handwritten numerals', () =>
  assert.equal(get(makeImage(digits), 'numbers'), '24'))
test('one line with a wide gap produces separate words and character choices', () => {
  const image = makeImage([...hi, ...example.map((path) => path.map(([x, y]) => [x + 148, y]))])
  const words = recognize(image, 'capitals').words
  assert.deepEqual(
    words.map((w) => w.value),
    ['HI', 'HELP'],
  )
  assert.equal(words[1].alternatives.length, 4)
})
test('a near example can be suggested but never silently replaces recognition', () => {
  const { sample } = recognize(makeImage(example), 'capitals')
  const memory = [{ mode: 'capitals', sample, value: 'I want help' }]
  const b = makeImage(example, 4, 85, 40)
  const out = recognize(b, 'capitals', memory)
  assert.deepEqual(out.personal, ['I want help'])
  assert.equal(out.words[0].value, 'HELP')
  assert.deepEqual(recognize(makeImage(hi), 'capitals', memory).personal, [])
  assert.deepEqual(recognize(b, 'capitals', []).personal, [])
})
test('blank pages and excess rows do not produce messages', () => {
  assert.throws(() => recognize(makeImage([])), /find writing/)
  const compressed = hi.map((p) => p.map(([x, y]) => [x, Math.round(y / 2)]))
  assert.throws(
    () =>
      recognize(
        makeImage([...compressed, ...compressed.map((p) => p.map(([x, y]) => [x, y + 150]))]),
      ),
    /more than one row/,
  )
})
test('a joined shape can be remembered while automatic transcription abstains', () => {
  const img = makeImage([
    [
      [51, 167],
      [120, 76],
      [146, 169],
      [242, 81],
      [260, 155],
      [390, 78],
    ],
  ])
  const o = recognize(img)
  assert.equal(o.joined, true)
  assert.deepEqual(o.words, [])
  assert.deepEqual(
    recognize(img, 'letters', [{ mode: 'letters', value: 'my symbol', sample: o.sample }]).personal,
    ['my symbol'],
  )
})

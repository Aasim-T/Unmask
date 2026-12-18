import deck from '../../data/deck.json' with { type: 'json' }
import { answer, flip, validate, type Item } from '../deck.js'
import {
  audit,
  draw,
  original,
  predict,
  positionStress,
  validPicture,
  type Picture,
} from './geometry.js'

export type Stage = 'explore' | 'confirm' | 'transfer'
export type Block = {
  seed: number
  stage: Stage
  items: Picture[]
  attempts: number
  fallback: boolean
}
const pairs = ['I', 'II', 'III', 'IV']
const quantities = {
  explore: [
    [4, 6],
    [4, 7],
    [3, 5],
    [5, 8],
  ],
  confirm: [
    [3, 4],
    [4, 5],
    [5, 7],
    [6, 8],
  ],
  transfer: [
    [5, 6],
    [6, 7],
    [7, 8],
    [3, 6],
  ],
}
let checked = false
export function schedule(seed: number, stage: Stage): Item[] {
  if (!checked) {
    validate(deck)
    checked = true
  }
  const order = deck.allowedOrders[seed % 16]!
  return order.map((id) => {
    const item = deck.items.find((x) => x.id === id)! as Item
    const [lo, hi] = quantities[stage][pairs.indexOf(item.pair)]!
    const high = item.a > item.b
    const mirror = !!(seed & 32)
    return {
      ...item,
      a: high !== mirror ? hi! : lo!,
      b: high !== mirror ? lo! : hi!,
      layout: seed & 16 ? flip(item.layout) : item.layout,
    }
  })
}
export function random(seed: number) {
  let t = seed >>> 0
  return (max: number) => {
    t = (t + 0x6d2b79f5) >>> 0
    let n = Math.imul(t ^ (t >>> 15), 1 | t)
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n)
    return Math.floor((((n ^ (n >>> 14)) >>> 0) / 4294967296) * max)
  }
}
const masks = Array.from({ length: 512 }, (_, mask) =>
  Array.from({ length: 9 }, (_, n) => n).filter((n) => mask & (1 << n)),
)
const full = masks.filter(
  (m) =>
    new Set(m.map((i) => i % 3)).size === 3 && new Set(m.map((i) => Math.floor(i / 3))).size === 3,
)
type Cells = [number[], number[]]
const pool = new Map<string, Cells[]>()
function candidates(lo: number, hi: number, controlled: boolean) {
  const key = [lo, hi, controlled].join('/')
  let options = pool.get(key)
  if (options) return options
  options = []
  const source = controlled ? full : masks
  for (const a of source.filter((m) => m.length === lo)) {
    for (const b of source) if (b.length === hi) options.push([a, b])
  }
  pool.set(key, options)
  return options
}
const fallbackCells = {
  explore: [
    ['2347', '012458'],
    ['0378', '0134567'],
    ['246', '23467'],
    ['02578', '01234567'],
  ],
  confirm: [
    ['048', '0567'],
    ['2346', '23456'],
    ['01257', '0123468'],
    ['012358', '12345678'],
  ],
  transfer: [
    ['23678', '034568'],
    ['023478', '1234567'],
    ['0134568', '02345678'],
    ['048', '123567'],
  ],
}
// Pre-index stencil votes. The independent final check uses the SVG coordinates.
function profile(cells: Cells) {
  const [small, big] = cells
  const delta = Array.from(
    { length: 9 },
    (_, i) => Number(big.includes(i)) - Number(small.includes(i)),
  )
  const mirror = (m: number[]) => Number(m.every((n) => m.includes(n + 2 - 2 * (n % 3))))
  const diff = [
    delta[1]! + delta[8]!,
    delta[0]! + delta[7]!,
    delta[2]! + delta[3]!,
    delta[0]! + delta[2]! + delta[6]! + delta[8]!,
    mirror(big) - mirror(small),
  ].map(Math.sign)
  // Two bitsets store all 45 winning single and double position rules.
  let low = 0,
    high = 0,
    index = 0
  for (let i = 0; i < 9; i++)
    for (let j = i; j < 9; j++) {
      if (delta[i]! + delta[j]! > 0) {
        if (index < 24) low |= 1 << index
        else high |= 1 << (index - 24)
      }
      index++
    }
  return { cells, diff, low, high }
}
const indexed = new Map<Stage, ReturnType<typeof profile>[][]>()
function search(stage: Stage, rand: ReturnType<typeof random>) {
  let bank = indexed.get(stage)
  if (!bank) {
    bank = quantities[stage].map(([a, b]) =>
      candidates(a!, b!, true)
        .map(profile)
        .filter((v) => v.diff.reduce((s, n) => s + n, 0) < 2),
    )
    indexed.set(stage, bank)
  }
  const pick = (i: number) => bank[i]![rand(bank[i]!.length)]!
  for (let i = 0; i < 512; i++) {
    const a = pick(0),
      b = pick(1),
      c = pick(2),
      d = pick(3)
    if (a.low & b.low & c.low & d.low || a.high & b.high & c.high & d.high) continue
    if (a.diff.some((n, k) => Math.abs(n + b.diff[k]! + c.diff[k]! + d.diff[k]!) > 1)) continue
    return [a.cells, b.cells, c.cells, d.cells]
  }
  return null
}
function propose(
  items: Item[],
  rand: ReturnType<typeof random>,
  method: 'B' | 'C' | 'D',
  presets?: Cells[],
) {
  const shapes = new Map<string, Cells>()
  const large = new Set<string>()
  for (const side of ['A', 'B']) {
    const group = items.filter((q) => q.layout === 'Usual' && answer(q) === side)
    large.add(group[rand(2)]!.pair)
  }
  return items.map((q) => {
    const lo = Math.min(q.a, q.b),
      hi = Math.max(q.a, q.b)
    let cells = shapes.get(q.pair)
    if (!cells) {
      const options = candidates(lo, hi, method !== 'B')
      cells = presets?.[pairs.indexOf(q.pair)] ?? options[rand(options.length)]!
      shapes.set(q.pair, cells)
    }
    const i = q.a < q.b ? 0 : 1
    const bigA = large.has(q.pair) === q.a > q.b
    const radius = hi === 2 * lo ? 14 : 13
    return {
      ...q,
      A: draw(cells[i], method === 'B' ? 11 : bigA ? radius : 7, q.layout),
      B: draw(cells[1 - i]!, method === 'B' ? 11 : bigA ? 7 : radius, q.layout),
    }
  })
}
export function baseline(seed: number, method: 'A' | 'B' | 'C') {
  const items = schedule(seed, 'explore')
  return method === 'A' ? items.map(original) : propose(items, random(seed), method)
}
export function accepted(block: Block) {
  const { items, seed, stage } = block
  if (
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    items.length !== 8 ||
    !Object.hasOwn(quantities, stage)
  )
    return false
  const expected = schedule(seed, stage)
  const seen = new Map<string, Picture>()
  for (const [i, q] of items.entries()) {
    const x = expected[i]!
    if (
      !q ||
      q.id !== x.id ||
      q.pair !== x.pair ||
      q.layout !== x.layout ||
      q.a !== x.a ||
      q.b !== x.b ||
      !validPicture(q)
    )
      return false
    const prev = seen.get(q.pair)
    if (prev) {
      for (const [a, b] of [
        [prev.A, q.B],
        [prev.B, q.A],
      ] as const) {
        if (
          a.some(
            (d, j) =>
              d.r !== b[j]!.r ||
              Math.sign(d.x - 80) !== Math.sign(b[j]!.x - 80) ||
              Math.sign(d.y - 80) !== Math.sign(b[j]!.y - 80),
          )
        )
          return false
      }
    }
    seen.set(q.pair, q)
  }
  return !audit(items).failed.length && positionStress(items) < items.length
}
export function generate(seed: number, stage: Stage = 'explore', budget = 32): Block {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw Error('Expected a 32-bit seed')
  const plan = schedule(seed, stage),
    rand = random(seed)
  const max = Math.max(0, Math.min(32, Math.floor(budget) || 0))
  for (let i = 1; i <= max; i++) {
    const shapes = search(stage, rand)
    if (!shapes) continue
    const block = {
      seed,
      stage,
      items: propose(plan, rand, 'D', shapes),
      attempts: i,
      fallback: false,
    }
    if (accepted(block)) return block
  }
  const masks = fallbackCells[stage].map((pair) => pair.map((m) => Array.from(m, Number)) as Cells)
  const fixed = {
    seed,
    stage,
    items: propose(plan, () => 0, 'D', masks),
    attempts: max,
    fallback: true,
  }
  if (!accepted(fixed)) throw Error('No suitable question block')
  return fixed
}

// Keep quantities, dot size, spacing and answer side. Move dots until the
// two-position shortcut actively predicts the smaller group.
export function counterexample(source: Picture, seed: number) {
  const i = source.a < source.b ? 0 : 1
  const options = candidates(Math.min(source.a, source.b), Math.max(source.a, source.b), true)
  const start = random(seed)(options.length)
  for (let j = 0; j < options.length; j++) {
    const pair = options[(start + j) % options.length]!
    const q = {
      ...source,
      A: draw(pair[i], source.A[0]!.r, source.layout),
      B: draw(pair[1 - i]!, source.B[0]!.r, source.layout),
    }
    const vote = predict(q, 0).position
    if (vote && vote !== answer(q) && validPicture(q)) return q
  }
  return null
}

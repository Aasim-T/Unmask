import { answer, present, type Item, type Layout, type Side } from '../deck.js'

export type Dot = { x: number; y: number; r: number }
export interface Picture extends Item {
  A: Dot[]
  B: Dot[]
}
export const keys = {
  area: 'Filled area',
  perimeter: 'Perimeter',
  density: 'Ink density',
  width: 'Outer width',
  height: 'Outer height',
  position: 'Top middle + bottom right',
  opposite: 'Top left + bottom middle',
  adjacent: 'Top right + middle left',
  brightness: 'Total ink contrast',
  pattern: 'Mirror pattern',
  corners: 'Occupied corners',
  left: 'Always A',
  alternating: 'Alternate A and B',
}
export type Cue = keyof typeof keys
export const cues = Object.keys(keys) as Cue[]
export const gap = (layout: Layout) => (layout === 'Usual' ? 32 : 52)
export function draw(cells: number[], radius: number, layout: Layout): Dot[] {
  return cells.map((n) => ({
    x: 80 + ((n % 3) - 1) * gap(layout),
    y: 80 + (Math.floor(n / 3) - 1) * gap(layout),
    r: radius,
  }))
}
export function respace(q: Picture, layout: Layout): Picture {
  const scale = (ds: Dot[]) =>
    ds.map((d) => ({
      x: 80 + ((d.x - 80) * gap(layout)) / gap(q.layout),
      y: 80 + ((d.y - 80) * gap(layout)) / gap(q.layout),
      r: d.r,
    }))
  return { ...q, layout, A: scale(q.A), B: scale(q.B) }
}
export function original(item: Item): Picture {
  const v = present(item, item.layout, 'both')
  if (v.kind !== 'visual') throw Error('Expected visual groups')
  return { ...item, A: v.groups[0]!.dots, B: v.groups[1]!.dots }
}

export function validPicture(q: Picture) {
  if (!['Usual', 'More space'].includes(q.layout) || q.a === q.b) return false
  for (const side of ['A', 'B'] as const) {
    const ds = q[side]
    if (ds.length !== (side === 'A' ? q.a : q.b) || ds.length < 3 || ds.length > 8) return false
    const cells = new Set<number>()
    for (const { x, y, r } of ds) {
      const col = 1 + (x - 80) / gap(q.layout),
        row = 1 + (y - 80) / gap(q.layout)
      if (
        ![col, row].every((n) => Number.isInteger(n) && n >= 0 && n <= 2) ||
        !Number.isFinite(r) ||
        r < 7 ||
        r > 14 ||
        r !== ds[0]!.r ||
        Math.min(x, y, 160 - x, 160 - y) < r ||
        cells.has(row * 3 + col)
      )
        return false
      // A distinct grid cell guarantees at least 32 - 2*14 = 4 units of clearance.
      cells.add(row * 3 + col)
    }
    if (![new Set(ds.map((d) => d.x)), new Set(ds.map((d) => d.y))].every((s) => s.size === 3))
      return false
  }
  return true
}

// These rules inspect the visible dots only. Constants such as pi cancel in comparisons.
// Both groups have the same foreground and background, so integrated contrast scales with area.
function features(ds: Dot[]) {
  let left = 160,
    right = 0,
    top = 160,
    bottom = 0,
    area = 0,
    perimeter = 0,
    mask = 0
  for (const { x, y, r } of ds) {
    left = Math.min(left, x - r)
    right = Math.max(right, x + r)
    top = Math.min(top, y - r)
    bottom = Math.max(bottom, y + r)
    area += r * r
    perimeter += r
    mask |= 1 << ((Math.sign(y - 80) + 1) * 3 + Math.sign(x - 80) + 1)
  }
  const has = (i: number) => (mask >> i) & 1
  const width = right - left,
    height = bottom - top
  return {
    area,
    perimeter,
    width,
    height,
    density: area / (width * height),
    brightness: area,
    position: has(1) + has(8),
    opposite: has(0) + has(7),
    adjacent: has(2) + has(3),
    corners: has(0) + has(2) + has(6) + has(8),
    pattern: Number(has(0) === has(2) && has(3) === has(5) && has(6) === has(8)),
  }
}
export function predict(q: Picture, index: number) {
  const a = features(q.A),
    b = features(q.B)
  const votes = { left: 'A', alternating: index % 2 ? 'B' : 'A' } as Record<Cue, Side | null>
  for (const k of Object.keys(a) as (keyof typeof a)[]) {
    votes[k] = a[k] === b[k] ? null : a[k] > b[k] ? 'A' : 'B'
  }
  return votes
}
export function audit(items: Picture[]) {
  const scores = Object.fromEntries(cues.map((k) => [k, 0])) as Record<Cue, number>
  const ties = { ...scores }
  items.forEach((q, i) => {
    const guesses = predict(q, i),
      correct = answer(q)
    for (const k of cues) {
      const vote = guesses[k]
      scores[k] += vote === null ? 0.5 : Number(vote === correct)
      if (vote === null) ties[k]++
    }
  })
  const failed = cues.filter((k) => Math.abs(scores[k] - items.length / 2) > 1)
  return { scores, ties, failed }
}

export function positionStress(items: Picture[]) {
  const scores = Array<number>(45).fill(0)
  for (const q of items) {
    const diff = Array<number>(9).fill(0)
    for (const s of ['A', 'B'] as const) {
      const sign = answer(q) === s ? 1 : -1
      for (const d of q[s]) {
        const cell = 3 * (Math.sign(d.y - 80) + 1) + Math.sign(d.x - 80) + 1
        diff[cell] = diff[cell]! + sign
      }
    }
    let index = 0
    for (let i = 0; i < 9; i++)
      for (let j = i; j < 9; j++) {
        scores[index] = scores[index]! + 0.5 + 0.5 * Math.sign(diff[i]! + diff[j]!)
        index++
      }
  }
  return Math.max(...scores, ...scores.map((s) => items.length - s))
}
// Half-turn symmetry is held out from generation.
export function heldOut(q: Picture) {
  const score = (ds: Dot[]) =>
    Number(ds.every((d) => ds.some((o) => o.x === 160 - d.x && o.y === 160 - d.y)))
  const diff = score(q.A) - score(q.B)
  return !diff ? 0.5 : Number(diff > 0 === q.a > q.b)
}

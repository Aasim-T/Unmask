export type Side = 'A' | 'B'
export type Layout = 'Usual' | 'More space'
export type Mode = 'both' | 'one' | 'explore'
export interface Counts {
  a: number
  b: number
}
export interface Item extends Counts {
  id: string
  pair: string
  layout: Layout
}
export interface Deck {
  version: string
  question: string
  items: Item[]
  demoOrder: string[]
  allowedOrders: string[][]
  practice: Counts & { scored: false }
  followUp: Counts & { scored: false }
}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error('Invalid deck: ' + message)
}
export function answer(c: Counts): Side {
  check(
    c && [c.a, c.b].every((n) => Number.isInteger(n) && n >= 1 && n <= 9) && c.a !== c.b,
    'counts',
  )
  return c.a > c.b ? 'A' : 'B'
}
export function flip(l: Layout): Layout {
  return l === 'Usual' ? 'More space' : 'Usual'
}
const key = (c: Counts) => [c.a, c.b].sort().join('/')
/** Version-specific checks. This rejects arbitrary or silently altered deck structures. */
export function validate(data: unknown): asserts data is Deck {
  const d = data as Deck
  check(
    d && d.version === '0.2-proposed' && typeof d.question === 'string' && d.question.trim(),
    'header',
  )
  check(Array.isArray(d.items) && d.items.length === 8, 'eight items')
  const ids = new Map<string, Item>(),
    pairs = new Map<string, Item[]>()
  for (const x of d.items) {
    answer(x)
    check(typeof x.id === 'string' && /^0[1-8]$/.test(x.id) && !ids.has(x.id), 'id')
    check(
      typeof x.pair === 'string' && x.pair.trim() && ['Usual', 'More space'].includes(x.layout),
      'item',
    )
    ids.set(x.id, x)
    pairs.set(x.pair, [...(pairs.get(x.pair) ?? []), x])
  }
  check(pairs.size === 4, 'four pairs')
  const seen = new Set<string>()
  for (const t of [d.practice, d.followUp]) {
    answer(t)
    check(t.scored === false && !seen.has(key(t)), 'unscored examples')
    seen.add(key(t))
  }
  for (const group of pairs.values()) {
    const [x, y] = group
    check(
      group.length === 2 && x && y && x.a === y.b && x.b === y.a && x.layout !== y.layout,
      'reversed pair',
    )
    check(!seen.has(key(x)), 'duplicate quantity pair')
    seen.add(key(x))
  }
  check(Array.isArray(d.allowedOrders) && d.allowedOrders.length === 16, 'orders')
  const orders = new Set<string>()
  for (const order of d.allowedOrders) {
    check(
      Array.isArray(order) &&
        order.length === 8 &&
        new Set(order).size === 8 &&
        order.every((id) => ids.has(id)),
      'permutation',
    )
    const tag = JSON.stringify(order)
    check(!orders.has(tag), 'duplicate order')
    orders.add(tag)
    const rows = order.map((id) => ids.get(id)!)
    for (const [x, y] of pairs.values()) {
      check(Math.abs(order.indexOf(x!.id) - order.indexOf(y!.id)) >= 3, 'pair separation')
    }
    const sides = rows.map(answer)
    check(
      sides.filter((v, i) => v === 'ABABABAB'[i]).length === 4 && !/AAA|BBB/.test(sides.join('')),
      'answer pattern',
    )
    for (const layout of ['Usual', 'More space']) {
      const group = rows.filter((x) => x.layout === layout)
      check(
        group.length === 4 && group.filter((x) => answer(x) === 'A').length === 2,
        'side balance',
      )
      check(
        group.reduce((s, x) => s + order.indexOf(x.id) + 1, 0) === 18 &&
          group.filter((x) => order.indexOf(x.id) < 4).length === 2,
        'position balance',
      )
    }
  }
  check(Array.isArray(d.demoOrder) && orders.has(JSON.stringify(d.demoOrder)), 'demo order')
}

// The scored items all have 3–8 dots. Every such stencil occupies all three
// rows and columns. A placement stays stable on revisits and scales about (80,80).
// This controls the extent cue only. More dots still mean more filled area.
const positions: Record<number, readonly number[]> = {
  1: [4],
  2: [3, 5],
  3: [0, 5, 7],
  4: [1, 3, 5, 7],
  5: [0, 2, 4, 6, 8],
  6: [0, 1, 3, 5, 7, 8],
  7: [0, 1, 3, 4, 5, 7, 8],
  8: [0, 1, 2, 3, 5, 6, 7, 8],
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
}

/** No answer or totals in the render model. The view layer owns focus and announcements. */
export function present(c: Counts, layout: Layout, mode: Mode, side: Side = 'A', cursor = 0) {
  answer(c)
  if (
    !['Usual', 'More space'].includes(layout) ||
    !['both', 'one', 'explore'].includes(mode) ||
    !['A', 'B'].includes(side)
  )
    throw new Error('Unknown presentation')
  const gap = layout === 'Usual' ? 32 : 52
  if (mode === 'explore') {
    const n = side === 'A' ? c.a : c.b
    if (!Number.isInteger(cursor) || cursor < 0 || cursor >= n) throw new RangeError('Dot cursor')
    return {
      kind: 'explore' as const,
      side,
      label: 'Dot',
      atStart: cursor === 0,
      atEnd: cursor === n - 1,
    }
  }
  const groups: { side: Side; dots: { x: number; y: number; r: number }[] }[] = []
  for (const s of ['A', 'B'] as const) {
    if (mode === 'one' && s !== side) continue
    const n = s === 'A' ? c.a : c.b
    const dots = positions[n]!.map((slot) => ({
      x: 80 + ((slot % 3) - 1) * gap,
      y: 80 + (Math.floor(slot / 3) - 1) * gap,
      r: 11,
    }))
    groups.push({ side: s, dots })
  }
  return { kind: 'visual' as const, size: 160, groups }
}

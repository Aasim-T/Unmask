export type Game = 'count' | 'share'
export type Move = number
// Count moves identify a particular root. Share moves identify a basket.
export type Turn = { game: Game; goal: number; moves: Move[] }
export function targets(game: Game, start: number) {
  if (!Number.isInteger(start) || start < 1 || start > 8 || (game === 'share' && start % 2))
    throw Error('Invalid starting quantity')
  const step = game === 'share' ? 2 : 1
  return [start, start + step, start - step, start + 2 * step, start - 2 * step]
    .filter((n) => n > 0 && n <= 8)
    .slice(0, 3)
}
export function move(t: Turn, n: number) {
  if (!Number.isInteger(n) || n < 0) return t
  if (t.game === 'share') {
    if (n > 1 || t.moves.length >= t.goal) return t
    return { ...t, moves: [...t.moves, n] }
  }
  if (n >= Math.min(t.goal + 2, 8)) return t
  return { ...t, moves: t.moves.includes(n) ? t.moves.filter((k) => k !== n) : [...t.moves, n] }
}
export function details(t: Turn) {
  const total = t.moves.length,
    a = t.moves.filter((m) => !m).length,
    b = total - a,
    delta = t.goal - total
  if (t.game === 'count')
    return {
      a,
      b,
      total,
      success: delta === 0,
      summary: total + ' picked',
      hint:
        delta === 0
          ? 'That matches the goal.'
          : delta > 0
            ? 'Pick ' + delta + ' more.'
            : 'Put back ' + -delta + '.',
    }
  const left = delta > 0 ? delta + ' left to share. ' : ''
  const tip =
    Math.max(a, b) > t.goal / 2
      ? 'Use Undo until both baskets hold ' + t.goal / 2 + ' or fewer.'
      : a === b
        ? 'Give one to each basket.'
        : 'Give the next one to ' + (a > b ? 'Blue.' : 'Red.')
  return {
    a,
    b,
    total,
    success: delta === 0 && a === b,
    summary: a + ' red · ' + b + ' blue',
    hint: delta === 0 && a === b ? 'Both baskets have the same amount.' : left + tip,
  }
}

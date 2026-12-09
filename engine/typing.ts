export const sentences = [
  'Pip picks carrots.',
  'Bees visit flowers.',
  'I need a break.',
  'The rabbit likes apples.',
  'Please give me more time.',
  'A yellow chick finds Pip.',
  'We share the carrots with friends.',
  'Two little bees fly over the garden.',
  'I can ask for help when I need it.',
] as const

export function words(text: string): string[] {
  return text.normalize('NFKC').match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
}

type Change = { kind: 'add' | 'extra' | 'replace'; at: number; word: string; expected: string }
export type Match = { matched: number; total: number; percent: number; changes: Change[] }

// Align whole words in order. One more match outweighs any number of edits.
// Among equally good matches prefer the alignment with the fewest edits.
export function compareText(prompt: string, response: string): Match {
  const target = words(prompt),
    input = words(response)
  const n = target.length,
    m = input.length,
    weight = n + m + 1
  const grid = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  function step(i: number, j: number) {
    if (i === n) return { action: 'extra', value: j - m }
    if (j === m) return { action: 'add', value: i - n }
    if (target[i]!.toLowerCase() === input[j]!.toLowerCase())
      return { action: 'match', value: grid[i + 1]![j + 1]! + weight }
    const replace = grid[i + 1]![j + 1]! - 1,
      add = grid[i + 1]![j]! - 1,
      extra = grid[i]![j + 1]! - 1
    const value = Math.max(replace, add, extra)
    return { action: replace === value ? 'replace' : add === value ? 'add' : 'extra', value }
  }
  for (let i = n; i >= 0; i--) for (let j = m; j >= 0; j--) grid[i]![j] = step(i, j).value
  let i = 0,
    j = 0,
    matched = 0
  const changes: Change[] = []
  while (i < n || j < m) {
    const { action } = step(i, j)
    if (action === 'match') matched++
    else if (action === 'replace' || action === 'add' || action === 'extra') {
      changes.push({ kind: action, at: j + 1, word: input[j] ?? '', expected: target[i] ?? '' })
    }
    if (action !== 'extra') i++
    if (action !== 'add') j++
  }
  const total = Math.max(m, n)
  return { matched, total, percent: total ? Math.round((matched * 100) / total) : 0, changes }
}

export function hintFor(c: Change) {
  if (c.kind === 'add')
    return c.word
      ? 'Add “' + c.expected + '” before “' + c.word + '”.'
      : 'Add “' + c.expected + '” at the end.'
  if (c.kind === 'extra') return 'Remove the extra word “' + c.word + '” at position ' + c.at + '.'
  return 'Change “' + c.word + '” to “' + c.expected + '”.'
}

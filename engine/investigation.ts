import { flip } from './deck.js'
import {
  replay,
  start,
  type ActionTask,
  type ChoiceTask,
  type Probe,
  type Round,
  type Task,
} from './events.js'
import { random, type Block } from './stimuli/generator.js'
import { respace } from './stimuli/geometry.js'
import type { Preferences } from './preferences.js'

export const stageNames = {
  explore: 'First comparison',
  confirm: 'Confirmation',
  transfer: 'Unfamiliar quantities',
  probe: 'Optional pair',
}
export const probeNames = {
  spacing: 'Usual and wide spacing',
  decoration: 'Garden and simple dots',
  sequence: 'Together and one at a time',
  switch: 'Regular controls and Space scanning',
}
export function makeBlock(block: Block, p: Preferences, matched: boolean) {
  return block.items.map((picture) =>
    start(
      { kind: 'compare', stage: block.stage, picture },
      { ...p, spacing: matched ? (picture.layout === 'Usual' ? 'usual' : 'wide') : p.spacing },
    ),
  )
}
export function suggest(rounds: Round[]): { probe: Probe; reason: string } {
  const trials = rounds.filter(
    (r) => r.start.task.kind === 'compare' && r.start.task.stage === 'explore',
  )
  const missed = trials.filter((r) => replay(r).correct !== true)
  if (missed.some((r) => replay(r).helped || replay(r).status === 'skipped'))
    return {
      probe: 'sequence',
      reason: 'Some questions were skipped or used support. Try looking at one group at a time.',
    }
  if (missed.some((r) => r.start.settings.spacing === 'usual'))
    return {
      probe: 'spacing',
      reason:
        'A question with usual spacing was difficult. Try the same amounts with a different gap.',
    }
  if (trials.some((r) => replay(r).changed))
    return {
      probe: 'switch',
      reason: 'A view changed during a question. You can explore the controls separately.',
    }
  return {
    probe: 'decoration',
    reason: missed.length
      ? 'Try a simpler background with the same amounts.'
      : 'You can try the same amounts with and without the garden scene.',
  }
}
export function probePair(rounds: Round[], probe: Probe, p: Preferences, seed: number) {
  const source =
    rounds.find((r) => r.start.task.kind === 'compare' && replay(r).correct !== true) ?? rounds[0]
  if (source?.start.task.kind !== 'compare') return []
  const picture = source.start.task.picture
  const changes: Record<Probe, [Partial<Preferences>, Partial<Preferences>]> = {
    spacing: [{ spacing: 'usual' }, { spacing: 'wide' }],
    decoration: [{ representation: 'garden' }, { representation: 'dots' }],
    sequence: [{ input: 'together' }, { input: 'sequential' }],
    switch: [{ scan: 0 }, { scan: p.scan || 2000 }],
  }
  const initial = respace(picture, p.spacing === 'wide' ? 'More space' : 'Usual')
  const rand = random(seed),
    reversed = rand(2)
  return [0, 1].map((i) => {
    const view = { ...p, ...changes[probe][(i + reversed) % 2] }
    const q =
      i === 0 ? initial : { ...initial, a: initial.b, b: initial.a, A: initial.B, B: initial.A }
    const stimulus =
      probe === 'spacing' && view.spacing !== p.spacing ? respace(q, flip(q.layout)) : q
    return start({ kind: 'compare', stage: 'probe', probe, picture: stimulus }, view)
  })
}
export function opening(game: 'share' | 'count'): ActionTask {
  return { kind: 'act', game, goal: game === 'share' ? 6 : 4, material: 'carrots' }
}
// Swapping two distinct moves gives another valid order with identical totals.
export function alternative(moves: number[]) {
  const at = moves.findIndex((m) => m !== moves[0])
  if (at < 1) throw Error('Need two baskets')
  const copy = [...moves]
  copy[0] = moves[at]!
  copy[at] = moves[0]!
  return copy
}
export function transferTasks(first: Round, seed: number): Task[] {
  const task = first.start.task,
    f = replay(first),
    rand = random(seed)
  if (task.kind !== 'act' || f.status !== 'answered') return []
  function choose(format: ChoiceTask['format'], correct: number[], other: number[][]): ChoiceTask {
    const index = rand(other.length + 1)
    const options = [...other]
    options.splice(index, 0, correct)
    return { kind: 'choice', format, options, correct: index }
  }
  if (task.game === 'count')
    return [
      choose('number', [4], [[3], [5]]),
      { kind: 'act', game: 'count', goal: 4, material: 'flowers' },
      { kind: 'act', game: 'count', goal: 7, material: 'stars' },
    ]
  const tasks: Task[] = [
    choose(
      'dots',
      [3, 3],
      [
        [4, 2],
        [1, 5],
      ],
    ),
    { kind: 'act', game: 'share', goal: 6, material: 'flowers' },
    choose(
      'equation',
      [3, 3],
      [
        [2, 4],
        [5, 1],
      ],
    ),
  ]
  if (f.correct) tasks.push(choose('order', f.turn.moves, [alternative(f.turn.moves)]))
  tasks.push({ kind: 'act', game: 'share', goal: 8, material: 'stars' })
  return tasks
}
export function nameOf(task: Task) {
  if (task.kind === 'compare')
    return task.probe ? probeNames[task.probe] : stageNames[task.stage] + ' · ' + task.picture.id
  if (task.kind === 'choice')
    return {
      dots: 'Equal groups of dots',
      equation: 'Matching equation',
      order: 'Original order',
      number: 'Matching number',
    }[task.format]
  return (task.game === 'share' ? 'Share ' : 'Pick ') + task.goal + ' ' + task.material
}
export function representation(round: Round) {
  const task = round.start.task,
    f = replay(round)
  if (f.changed) return 'Changed view'
  if (task.kind === 'choice')
    return { dots: 'Dots', number: 'Numbers', order: 'Order', equation: 'Numbers' }[task.format]
  if (f.view.representation === 'dots') return 'Simple dots'
  if (task.kind === 'compare') return 'Garden dots'
  return { carrots: 'Carrots', flowers: 'Flowers', stars: 'Stars' }[task.material]
}
export function unfamiliar(t: Task) {
  return (
    (t.kind === 'compare' && t.stage === 'transfer') || (t.kind === 'act' && t.material === 'stars')
  )
}

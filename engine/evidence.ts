import { replay, type Round } from './events.js'
import { accepted, type Block, type Stage } from './stimuli/generator.js'
import { cues, heldOut, predict } from './stimuli/geometry.js'
import { sameSettings, type Preferences } from './preferences.js'
import { representation, unfamiliar } from './investigation.js'

export const stages: Stage[] = ['explore', 'confirm', 'transfer']
export type Observation =
  | 'Repeated observation'
  | 'Preliminary observation'
  | 'Conflicting observations'
  | 'Insufficient evidence'
export type Row = { label: string; value: number; total: number }
export function tally(rounds: Round[], label: string): Row {
  const frames = rounds.map((r) => replay(r)).filter((f) => f.status === 'answered' && !f.helped)
  return { label, value: frames.filter((f) => f.correct).length, total: frames.length }
}
export function totals(rounds: Round[]) {
  const frames = rounds.map((r) => replay(r))
  const independent = frames.filter((f) => f.status === 'answered' && !f.helped).length
  const supported = frames.filter((f) => f.status === 'answered' && f.helped).length
  return { independent, supported, unfinished: rounds.length - independent - supported }
}
export function summary(rounds: Round[]) {
  const main = rounds.filter(
    (r) => r.start.task.kind !== 'compare' || r.start.task.stage !== 'probe',
  )
  const activity = rounds[0]?.start.task
  const label =
    activity?.kind === 'act' ? (activity.game === 'count' ? 'Counting' : 'Sharing') : 'Comparing'
  return tally(main, label)
}
export function charts(rounds: Round[], pref: Preferences | null) {
  const { independent, supported, unfinished } = totals(rounds)
  const names = Array.from(new Set(rounds.map(representation)))
  const routines = rounds.filter(
    (r) => r.start.task.kind !== 'compare' || r.start.task.stage !== 'probe',
  )
  return {
    view: names.map((name) =>
      tally(
        rounds.filter((r) => representation(r) === name),
        name,
      ),
    ),
    support: [
      { label: 'Independent', value: independent },
      { label: 'With help', value: supported },
      { label: 'Unfinished', value: unfinished },
    ].map((row) => ({ ...row, total: rounds.length })),
    transfer: [
      tally(
        routines.filter((r) => !unfamiliar(r.start.task)),
        'Earlier tasks',
      ),
      tally(
        routines.filter((r) => unfamiliar(r.start.task)),
        'New quantities',
      ),
    ],
    preference: pref
      ? [true, false].map((match) =>
          tally(
            rounds.filter((r) => {
              const f = replay(r)
              return (
                !f.changed && r.start.task.kind !== 'choice' && sameSettings(f.view, pref) === match
              )
            }),
            match ? 'Chosen settings' : 'Other settings',
          ),
        )
      : [],
  }
}
// Two-sided exact sign test. Equal outcomes carry no directional information.
export function uncertainty(positive: number, negative: number) {
  const n = positive + negative
  if (!n) return null
  let tail = 1,
    coefficient = 1
  for (let i = 1; i <= Math.min(positive, negative); i++) {
    coefficient = (coefficient * (n - i + 1)) / i
    tail += coefficient
  }
  return Math.min(1, (2 * tail) / 2 ** n)
}
export function blockResult(block: Block, rounds: Round[]) {
  const trials = rounds.filter(
    (r) => r.start.task.kind === 'compare' && r.start.task.stage === block.stage,
  )
  const frames = trials.map((r) => replay(r))
  const reasons = new Set<string>()
  if (!accepted(block))
    return {
      stage: block.stage,
      n: 0,
      usual: 0,
      wide: 0,
      delta: 0,
      positive: 0,
      negative: 0,
      reference: undefined,
      challenge: null,
      reasons: ['Question checks failed'],
      sign: null,
      direction: 0,
    }
  if (block.fallback) reasons.add('Fallback examples used')
  const challenge = block.items.reduce((acc, q) => acc + heldOut(q), 0)
  if (challenge === 8 || challenge === 0)
    reasons.add('An extra symmetry rule or its inverse is perfect')
  if (trials.length !== 8 || frames.some((f) => f.status !== 'answered'))
    reasons.add('Missing or skipped answers')
  if (frames.some((f) => f.helped)) reasons.add('Help or a hint was used')
  if (frames.some((f) => f.changed)) reasons.add('A display or control changed mid-question')
  const reference = frames[0]?.view
  const pairs = new Map<string, Partial<Record<'Usual' | 'More space', boolean>>>()
  const choices = frames.map((f) => (f.status !== 'answered' ? null : f.choice === 0 ? 'A' : 'B'))
  trials.forEach((r, i) => {
    const q = block.items[i],
      f = frames[i]!,
      t = r.start.task
    if (!q || t.kind !== 'compare' || JSON.stringify(t.picture) !== JSON.stringify(q)) {
      reasons.add('Questions are missing, duplicated or out of order')
      return
    }
    if (
      !reference ||
      !sameSettings(reference, f.view, true) ||
      (f.view.spacing === 'wide') !== (q.layout === 'More space')
    ) {
      reasons.add('Settings did not match the planned conditions')
      return
    }
    if (f.status === 'answered' && !f.helped && !f.changed) {
      const pair = pairs.get(q.pair) ?? {}
      pair[q.layout] = !!f.correct
      pairs.set(q.pair, pair)
    }
  })
  if (choices.length === 8 && choices.every((x) => x && x === choices[0]))
    reasons.add('All choices were on one side')
  if (choices.length === 8 && choices.every(Boolean) && block.items.length === 8) {
    const votes = block.items.map(predict)
    if (
      cues.some(
        (k) =>
          votes.every((v) => v[k] !== null) &&
          (votes.every((v, i) => v[k] === choices[i]) ||
            votes.every((v, i) => v[k] !== choices[i])),
      )
    )
      reasons.add('Responses match a simple visual or order rule')
  }
  let usual = 0,
    wide = 0,
    positive = 0,
    negative = 0,
    n = 0
  for (const p of pairs.values()) {
    if (p.Usual === undefined || p['More space'] === undefined) continue
    n++
    usual += Number(p.Usual)
    wide += Number(p['More space'])
    positive += Number(p['More space'] && !p.Usual)
    negative += Number(p.Usual && !p['More space'])
  }
  if (n !== 4) reasons.add('Fewer than four complete independent pairs')
  const delta = wide - usual
  return {
    stage: block.stage,
    n,
    usual,
    wide,
    delta,
    positive,
    negative,
    reference,
    challenge,
    reasons: [...reasons],
    sign: uncertainty(positive, negative),
    direction: reasons.size === 0 && Math.abs(delta) >= 2 ? Math.sign(delta) : 0,
  }
}
export function classify(directions: number[]): Observation {
  if (!directions.length || directions.includes(0)) return 'Insufficient evidence'
  if (new Set(directions).size > 1) return 'Conflicting observations'
  return directions.length === 3 ? 'Repeated observation' : 'Preliminary observation'
}
export function evaluate(blocks: Block[], rounds: Round[]) {
  const rows = blocks.map((b) => blockResult(b, rounds))
  const first = rows[0]?.reference
  const reasons = new Set(rows.flatMap((b) => b.reasons))
  if (
    rows.some(
      (r, i) =>
        r.stage !== stages[i] || !first || !r.reference || !sameSettings(first, r.reference, true),
    )
  )
    reasons.add('Block order or settings differ')
  const matched = rounds.filter(
    (r) => r.start.task.kind === 'compare' && r.start.task.stage !== 'probe',
  )
  if (
    matched.some(
      (r, i) =>
        r.start.task.kind === 'compare' && r.start.task.stage !== blocks[Math.floor(i / 8)]?.stage,
    )
  )
    reasons.add('Unexpected or repeated questions')
  const status: Observation = reasons.size
    ? 'Insufficient evidence'
    : classify(rows.map((r) => r.direction))
  const stronger = rows[0]?.direction === 1 ? 'more space' : 'usual spacing'
  const message = !blocks.length
    ? 'These activities show how one solution was represented. They do not compare spacing.'
    : status === 'Insufficient evidence'
      ? reasons.size
        ? 'Some observations cannot be compared. See the checks below.'
        : 'At least one block had a tie or a difference smaller than two answers.'
      : status === 'Conflicting observations'
        ? 'The direction changed between blocks.'
        : 'More independent answers were correct with ' +
          stronger +
          ' in ' +
          rows.length +
          (rows.length === 1 ? ' block.' : ' blocks.') +
          (status === 'Preliminary observation' ? ' A fresh check is still missing.' : '')
  return { rows, reasons: [...reasons], status, message }
}

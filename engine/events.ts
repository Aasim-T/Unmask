import { answer, type Side } from './deck.js'
import { details, move, type Game, type Turn } from './harvest.js'
import { sameSettings, type Preferences } from './preferences.js'
import type { Picture } from './stimuli/geometry.js'
import type { Stage } from './stimuli/generator.js'

export type Probe = 'decoration' | 'sequence' | 'switch' | 'spacing'
export type DotTask = {
  kind: 'compare'
  picture: Picture
  stage: Stage | 'probe'
  probe?: Probe
}
export type ActionTask = {
  kind: 'act'
  game: Game
  goal: number
  material: 'carrots' | 'flowers' | 'stars'
}
export type ChoiceTask = {
  kind: 'choice'
  format: 'dots' | 'equation' | 'order' | 'number'
  options: number[][]
  correct: number
}
export type Task = DotTask | ActionTask | ChoiceTask
export type Action =
  | { type: 'move'; value: number }
  | { type: 'undo' }
  | { type: 'hint' }
  | { type: 'assistance' }
  | { type: 'view'; settings: Preferences }
  | { type: 'inspect'; index: number }
  | { type: 'look'; side: Side }
  | { type: 'select'; index: number }
  | { type: 'submit' }
  | { type: 'skip' }
export type Start = { type: 'start'; task: Task; settings: Preferences }
export type Round = { start: Start; actions: Action[] }
export type Frame = {
  view: Preferences
  changed: boolean
  turn: Turn
  choice: number | null
  helped: boolean
  hint: boolean
  shown: Side
  seenBoth: boolean
  option: number
  status: 'open' | 'skipped' | 'answered'
  correct: boolean | null
}
export function start(task: Task, settings: Preferences): Round {
  return { start: { type: 'start', task, settings }, actions: [] }
}
export function ready(task: Task, f: Frame) {
  if (f.status !== 'open') return false
  if (task.kind === 'act')
    return task.game === 'share' ? f.turn.moves.length === task.goal : f.turn.moves.length > 0
  return f.choice !== null && (task.kind !== 'compare' || f.seenBoth)
}
function step(task: Task, f: Frame, a: Action): Frame {
  if (f.status !== 'open') return f
  switch (a.type) {
    case 'move': {
      if (task.kind !== 'act') return f
      const turn = move(f.turn, a.value)
      return turn === f.turn ? f : { ...f, turn }
    }
    case 'undo':
      if (task.kind !== 'act') return f.choice === null ? f : { ...f, choice: null }
      return !f.turn.moves.length
        ? f
        : { ...f, turn: { ...f.turn, moves: f.turn.moves.slice(0, -1) } }
    case 'assistance':
      return f.helped ? f : { ...f, helped: true }
    case 'hint':
      return f.hint ? f : { ...f, helped: true, hint: true }
    case 'view':
      return sameSettings(f.view, a.settings)
        ? f
        : {
            ...f,
            view: a.settings,
            changed: true,
            seenBoth: f.seenBoth || a.settings.input === 'together',
          }
    case 'look':
      return task.kind === 'compare' && a.side !== f.shown
        ? { ...f, shown: a.side, seenBoth: true }
        : f
    case 'inspect':
      return task.kind === 'choice' &&
        f.view.input === 'sequential' &&
        Number.isInteger(a.index) &&
        a.index >= 0 &&
        a.index < task.options.length &&
        a.index !== f.option
        ? { ...f, option: a.index }
        : f
    case 'select':
      if (
        task.kind === 'act' ||
        !Number.isInteger(a.index) ||
        a.index < 0 ||
        a.index >= (task.kind === 'choice' ? task.options.length : 2) ||
        a.index === f.choice
      )
        return f
      return { ...f, choice: a.index }
    case 'skip':
      return { ...f, status: 'skipped' }
    case 'submit': {
      if (!ready(task, f)) return f
      const correct =
        task.kind === 'act'
          ? details(f.turn).success
          : task.kind === 'choice'
            ? task.correct === f.choice
            : answer(task.picture) === (f.choice === 0 ? 'A' : 'B')
      return { ...f, status: 'answered', correct }
    }
  }
}
export function replay(r: Round, through = r.actions.length): Frame {
  const { task, settings } = r.start
  const initial: Frame = {
    view: settings,
    changed: false,
    choice: null,
    helped: false,
    hint: false,
    turn: {
      game: task.kind === 'act' ? task.game : 'share',
      goal: task.kind === 'act' ? task.goal : 0,
      moves: [],
    },
    shown: 'A',
    seenBoth: settings.input === 'together',
    option: 0,
    status: 'open',
    correct: null,
  }
  return r.actions.slice(0, through).reduce((f, a) => step(task, f, a), initial)
}
export function record(round: Round, a: Action): Round {
  const f = replay(round)
  return step(round.start.task, f, a) === f ? round : { ...round, actions: [...round.actions, a] }
}
export type SessionEvent = Start | Action | { type: 'finish'; preference: Preferences | null }
export function reconstruct(log: SessionEvent[]) {
  const rounds: Round[] = []
  let finished = false,
    preference: Preferences | null = null
  for (const e of log) {
    const current = rounds.at(-1)
    if (finished) throw Error('Session already finished')
    if (e.type === 'start' || e.type === 'finish') {
      if (current && replay(current).status === 'open')
        throw Error('Submit or skip the open question')
      if (e.type === 'start') rounds.push(start(e.task, e.settings))
      else {
        finished = true
        preference = e.preference
      }
    } else {
      if (!current) throw Error('Missing question')
      const next = record(current, e)
      if (next === current) throw Error('Invalid event')
      rounds[rounds.length - 1] = next
    }
  }
  return { rounds, finished, preference }
}
export function finish(rounds: Round[], preference: Preferences | null) {
  const log: SessionEvent[] = rounds.flatMap((r) => [r.start, ...r.actions])
  log.push({ type: 'finish', preference })
  return reconstruct(log)
}

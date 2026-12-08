import { answer, flip, present, validate } from './deck.js'
import type { Deck, Item, Counts, Layout, Side, Mode } from './deck.js'

export type Access = {
  layout: Layout
  mode: Mode
  input: 'touch' | 'keyboard' | 'switch'
  theme: 'dark' | 'light'
  language: 'en'
}
export const defaults: Readonly<Access> = Object.freeze({
  layout: 'Usual',
  mode: 'both',
  input: 'touch',
  theme: 'light',
  language: 'en',
})
export type Preference = Layout | 'Either' | 'Decide later'
type Phase =
  | 'practice'
  | 'question'
  | 'recorded'
  | 'finish?'
  | 'preference'
  | 'review'
  | 'choose'
  | 'followUp'
  | 'closed'
type Trial = {
  offered: Access
  formats: string[]
  changed: boolean
  status: 'answered' | 'skipped'
  choice: Side | null
  assisted: boolean
}
export type Options = {
  sample?: boolean
  comparison?: boolean
  access?: Partial<Access>
  /** Test injection. Production callers may omit. */
  random?: () => number
}
function assert(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Error(msg)
}
const format = (a: Access) => [a.layout, a.mode, a.input, a.theme, a.language].join(' / ')
const validAccess = (a: Access) => {
  assert(
    ['Usual', 'More space'].includes(a.layout) &&
      ['both', 'one', 'explore'].includes(a.mode) &&
      ['touch', 'keyboard', 'switch'].includes(a.input) &&
      ['light', 'dark'].includes(a.theme) &&
      a.language === 'en' &&
      Object.keys(a).every((k) => Object.hasOwn(defaults, k)),
    'Unsupported settings',
  )
}
function sameContext(a: Access, b: Access) {
  return a.input === b.input && a.theme === b.theme && a.language === b.language
}
const draw = (rng: () => number) => {
  const n = rng()
  assert(n >= 0 && n < 1, 'Invalid random draw')
  return n
}

/** Create a fresh instance for each learner. No network, storage or timing data. */
export class Session {
  #deck: Deck
  #plan: Item[]
  #sample: boolean
  #comparison: boolean
  #phase: Phase = 'practice'
  #beforeFinish: Phase = 'practice'
  #paused = false
  #index = 0
  #access: Access
  #offered: Access
  #used = new Set<string>()
  #records = new Map<string, Trial>()
  #side: Side = 'A'
  #cursor = 0
  #pending: Side | null = null
  #preference: Preference | null = null
  #saved: Access | null = null
  #practiceDone = false
  #followDone = false
  constructor(data: unknown, options: Options = {}) {
    validate(data)
    this.#deck = structuredClone(data)
    this.#sample = options.sample === true
    this.#comparison = options.comparison === true
    this.#access = { ...defaults, ...options.access }
    validAccess(this.#access)
    this.#offered = { ...this.#access }
    const rng = options.random ?? Math.random
    const order = this.#sample
      ? this.#deck.demoOrder
      : this.#deck.allowedOrders[Math.floor(draw(rng) * 16)]!
    const reverse = !this.#sample && this.#comparison && draw(rng) < 0.5
    this.#plan = order.map((id) => {
      const item = this.#deck.items.find((x) => x.id === id)!
      return { ...item, layout: reverse ? flip(item.layout) : item.layout }
    })
    this.#resetTrial()
  }
  #expect(...phases: Phase[]) {
    assert(!this.#paused && phases.includes(this.#phase), 'Action unavailable')
  }
  #resetTrial() {
    this.#pending = null
    this.#cursor = 0
    this.#side = 'A'
    this.#offered = { ...this.#access }
    this.#used = new Set([format(this.#access)])
  }
  #begin() {
    this.#phase = 'question'
    if (this.#comparison) this.#access.layout = this.#plan[this.#index]!.layout
    this.#resetTrial()
  }
  #active() {
    return ['practice', 'question', 'followUp'].includes(this.#phase)
  }
  /** Return a detached learner view. Never bind the teacher report into the question UI. */
  view() {
    const sample = this.#sample
    if (this.#phase === 'closed') return { phase: 'closed' as const, sample }
    if (this.#paused) return { phase: 'paused' as const, sample }
    const base = {
      sample,
      phase: this.#phase,
      comparison: this.#comparison,
      access: { ...this.#access },
    }
    if (!this.#active()) return base
    const current = this.#plan[this.#index]
    const item: Counts =
      this.#phase === 'practice'
        ? this.#deck.practice
        : this.#phase === 'followUp'
          ? this.#deck.followUp
          : current!
    return {
      ...base,
      question: this.#deck.question,
      id: this.#phase === 'question' ? current!.id : this.#phase,
      pending: this.#pending,
      practiceDone: this.#phase === 'practice' && this.#practiceDone,
      display: present(item, this.#access.layout, this.#access.mode, this.#side, this.#cursor),
    }
  }
  /** Opt out while keeping the current question and draft. No automatic re-entry. */
  leaveComparison() {
    this.#expect('practice', 'question', 'recorded')
    this.#comparison = false
  }
  setAccess(patch: Partial<Access>) {
    this.#expect('question', 'practice', 'followUp')
    const next = { ...this.#access, ...patch }
    validAccess(next)
    if (next.mode !== this.#access.mode) this.#cursor = 0
    this.#access = next
    this.#used.add(format(next))
  }
  group(side: Side) {
    this.#expect('question', 'practice', 'followUp')
    assert(side === 'A' || side === 'B', 'Unknown side')
    this.#side = side
    this.#cursor = 0
  }
  moveDot(delta: -1 | 1) {
    const v = this.view()
    assert(
      'display' in v && v.display?.kind === 'explore' && (delta === -1 || delta === 1),
      'Exploration unavailable',
    )
    if (delta === 1 ? v.display.atEnd : v.display.atStart) return false
    this.#cursor += delta
    return true
  }
  select(side: Side | null) {
    this.#expect('question', 'practice', 'followUp')
    assert(side === null || side === 'A' || side === 'B', 'Unknown answer')
    this.#pending = side
  }
  confirm() {
    // Stale events, key repeats and duplicate confirmations cannot add responses.
    if (this.#paused || !this.#active() || this.#pending === null) return false
    if (this.#phase === 'practice') {
      this.#practiceDone = true
      this.#resetTrial()
    } else if (this.#phase === 'followUp') {
      this.#followDone = true
      this.#phase = 'review'
      this.#resetTrial()
    } else this.#lock(this.#pending)
    return true
  }
  start() {
    this.#expect('practice')
    this.#begin()
  }
  #lock(choice: Side | null) {
    const id = this.#plan[this.#index]!.id
    assert(!this.#records.has(id), 'Item already recorded')
    this.#records.set(id, {
      offered: { ...this.#offered },
      formats: [...this.#used],
      changed: this.#used.size > 1,
      status: choice === null ? 'skipped' : 'answered',
      choice,
      assisted: false,
    })
    this.#phase = 'recorded'
    this.#pending = null
  }
  skip() {
    if (this.#paused || !this.#active()) return false
    if (this.#phase === 'practice') this.start()
    else if (this.#phase === 'followUp') {
      this.#phase = 'review'
      this.#resetTrial()
    } else this.#lock(null)
    return true
  }
  next() {
    this.#expect('recorded')
    if (++this.#index === this.#plan.length) this.#phase = 'preference'
    else this.#begin()
  }
  pause() {
    if (this.#phase !== 'closed') this.#paused = true
  }
  resume() {
    this.#paused = false
  }
  requestFinish() {
    this.#expect('practice', 'question', 'recorded', 'followUp', 'choose')
    this.#beforeFinish = this.#phase
    this.#phase = 'finish?'
  }
  finish(yes: boolean) {
    this.#expect('finish?')
    if (!yes) {
      this.#phase = this.#beforeFinish
      return
    }
    this.#pending = null
    this.#phase = ['choose', 'followUp'].includes(this.#beforeFinish) ? 'review' : 'preference'
  }
  prefer(choice: Preference) {
    this.#expect('preference', 'review')
    assert(['Usual', 'More space', 'Either', 'Decide later'].includes(choice), 'Unknown preference')
    this.#preference = choice
    this.#saved =
      choice === 'Usual' || choice === 'More space' ? { ...this.#access, layout: choice } : null
    this.#phase = 'review'
  }
  followUp() {
    this.#expect('review')
    if (!this.#saved) {
      this.#phase = 'choose'
      return
    }
    this.chooseOnce(this.#saved.layout)
  }
  chooseOnce(layout: Layout) {
    this.#expect('choose', 'review')
    assert(layout === 'Usual' || layout === 'More space', 'Unknown layout')
    this.#access = { ...(this.#saved ?? this.#access), layout }
    this.#phase = 'followUp'
    this.#resetTrial()
  }
  assistance(id: string, assisted: boolean) {
    this.#expect('review')
    const t = this.#records.get(id)
    assert(t && t.status === 'answered' && typeof assisted === 'boolean', 'No confirmed answer')
    t.assisted = assisted
  }
  report() {
    this.#expect('review')
    const rows = this.#plan.map((item) => {
      const t = this.#records.get(item.id)
      const correct = t?.choice ? answer(item) === t.choice : null
      const reason = !t
        ? 'Unanswered'
        : t.status === 'skipped'
          ? 'Skipped'
          : t.assisted
            ? 'Answer assistance'
            : t.changed
              ? 'Format changed'
              : t.offered.mode !== 'both'
                ? 'Separate access mode'
                : null
      return {
        id: item.id,
        pair: item.pair,
        status: t?.status ?? 'unanswered',
        correct,
        reason,
        offered: t?.offered ?? null,
        formats: t?.formats ?? [],
        choice: t?.choice ?? null,
        assisted: t?.assisted ?? false,
      }
    })
    const pairs = [...new Set(rows.map((x) => x.pair))].map((pair) => {
      const group = rows.filter((x) => x.pair === pair)
      const reasons = group.flatMap((r) => (r.reason ? [r.id + ' · ' + r.reason] : []))
      if (!reasons.length && !sameContext(group[0]!.offered!, group[1]!.offered!))
        reasons.push('Different access settings')
      return { pair, reasons }
    })
    const eligible = pairs.filter((p) => !p.reasons.length).length
    // Even four matching pairs cannot be pooled across different input methods or themes.
    const consistent =
      eligible === 4 && rows.every((r) => sameContext(rows[0]!.offered!, r.offered!))
    const counts = (layout: Layout) =>
      rows.filter((r) => r.offered?.layout === layout && r.correct === true).length
    const comparison = !this.#comparison
      ? null
      : {
          eligible,
          pairs,
          message:
            eligible < 4
              ? 'Too few matched questions to compare layouts.'
              : !consistent
                ? 'Access settings differed across pairs.'
                : 'Observations from one short activity.',
          totals: consistent
            ? { usual: counts('Usual'), moreSpace: counts('More space'), outOf: 4 }
            : null,
        }
    return structuredClone({
      sample: this.#sample,
      version: this.#deck.version,
      preference: this.#preference,
      answered: rows.filter((x) => x.status === 'answered').length,
      correct: rows.filter((x) => x.correct === true).length,
      skipped: rows.filter((x) => x.status === 'skipped').length,
      unanswered: rows.filter((x) => x.status === 'unanswered').length,
      mixed: rows.filter((x) => x.formats.length > 1).length,
      practiceCompleted: this.#practiceDone,
      followUpCompleted: this.#followDone,
      rows,
      comparison,
    })
  }
  clear() {
    this.#records.clear()
    this.#used.clear()
    this.#plan = []
    this.#saved = null
    this.#pending = null
    this.#preference = null
    this.#access = { ...defaults }
    this.#offered = { ...defaults }
    this.#index = this.#cursor = 0
    this.#side = 'A'
    this.#comparison = this.#paused = this.#practiceDone = this.#followDone = this.#sample = false
    this.#phase = 'closed'
    this.#beforeFinish = 'practice'
  }
}

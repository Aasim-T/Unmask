import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Pause,
  Settings2,
  ShieldCheck,
  Trash2,
  ScanSearch,
  Sprout,
} from 'lucide-react'
import { defaultPreferences, describe, type Preferences } from '../../engine/preferences'
import {
  finish,
  record,
  replay,
  start,
  type Action,
  type Probe,
  type Round,
} from '../../engine/events'
import {
  makeBlock,
  opening,
  probeNames,
  probePair,
  stageNames,
  suggest,
  transferTasks,
} from '../../engine/investigation'
import { generate, type Block, type Stage } from '../../engine/stimuli/generator'
import { summary, type Row } from '../../engine/evidence'
import type { Picture } from '../../engine/stimuli/geometry'
import { Logo } from '../garden/Home'
import { useScanning } from '../garden/support'
import pip from '../garden/pip.webp'
import basket from '../garden/basket.webp'
import carrot from '../garden/pick.webp'
import compare from '../garden/compare.webp'
import { Settings } from './Settings'
import { Activity } from './Activity'
import { Replay } from './Replay'
import { Audit } from './Audit'
import { Report } from './Report'
import './investigation.css'

type Page = 'home' | 'intro' | 'play' | 'next' | 'choice' | 'handoff' | 'report' | 'audit'
type Popup = 'settings' | 'clear' | 'stop' | 'pause' | null
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]!
const defaults = (): Preferences => ({
  ...defaultPreferences,
  motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full',
})
const games = [
  ['compare', 'Compare groups', 'Check how spacing changes a question', compare],
  ['share', 'Share fairly', 'Replay a solution in different ways', basket],
  ['count', 'Count objects', 'Find the same number in a new form', carrot],
] as const
const probes = Object.keys(probeNames) as Probe[]
export function Investigation({ offline, exit }: { offline: string; exit: () => void }) {
  const [page, open] = useState<Page>('home'),
    [popup, overlay] = useState<Popup>(null)
  const [p, change] = useState(defaults),
    [chosen, choose] = useState<Preferences | null>(null)
  const [history, keep] = useState<Row[]>([])
  const [blocks, setBlocks] = useState<Block[]>([])
  const [rounds, save] = useState<Round[]>([]),
    [queue, schedule] = useState<Round[]>([])
  const [size, setSize] = useState(0)
  const [matched, setMatched] = useState(true)
  const [inspect, setInspect] = useState<Picture | null>(null)
  const [previous, setPrevious] = useState<Page>('home')
  const [preview, toggle] = useState(false)
  const [stopped, setStopped] = useState(false)
  const current = queue[0],
    first = rounds[0]
  const active = page === 'play' && !!current
  const settings = active ? replay(current).view : p
  const key = popup ?? page + (active ? rounds.length : '')
  const container = useRef<HTMLElement>(null)
  const inSession = !!(current || first)
  const nextStage = blocks.length === 1 ? 'confirm' : 'transfer'
  const couldExtend =
    !stopped &&
    (blocks.length > 0
      ? blocks.length < 3
      : rounds.length === 1 && !!first && replay(first).status === 'answered')
  const suggestion = suggest(rounds)
  const hasProbe = rounds.some(
    (r) => r.start.task.kind === 'compare' && r.start.task.stage === 'probe',
  )

  function reset(retain = false) {
    keep(retain ? [...history, summary(rounds)] : [])
    change(retain ? (chosen ?? p) : defaults())
    choose(null)
    setBlocks([])
    save([])
    schedule([])
    setSize(0)
    setMatched(true)
    setInspect(null)
    setPrevious('home')
    toggle(false)
    setStopped(false)
    overlay(null)
    open('home')
  }
  useLayoutEffect(() => {
    document.body.dataset.screen = 'garden'
    document.documentElement.dataset.theme = settings.theme
    document.title = 'Investigations · Unmask'
    return () => {
      document.title = 'Pip’s Garden • Unmask'
    }
  }, [settings.theme])
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    container.current?.querySelector<HTMLElement>('h1')?.setAttribute('tabindex', '-1')
    container.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [key])
  useScanning(settings.scan, key, true)
  useEffect(() => {
    function pause() {
      if (!popup && (active || page === 'next' || page === 'handoff' || page === 'choice'))
        overlay('pause')
    }
    function hidden() {
      if (document.hidden) pause()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.repeat) {
        if (popup) overlay(null)
        else if (active) pause()
        else if (page === 'audit') open(previous)
        else if (inSession) overlay('clear')
        else open('home')
      }
    }
    const clear = () => reset()
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) clear()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('blur', pause)
    window.addEventListener('pagehide', clear)
    window.addEventListener('pageshow', restore)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', pause)
      window.removeEventListener('pagehide', clear)
      window.removeEventListener('pageshow', restore)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [popup, page, active, inSession, previous])
  function run(plan: Round[]) {
    if (!plan.length) return
    schedule(plan)
    setSize(plan.length)
    toggle(false)
    open('play')
  }
  function compareBlock(stage: Stage, paired = matched) {
    const block = generate(seed(), stage)
    setBlocks([...blocks, block])
    setMatched(paired)
    run(makeBlock(block, p, paired))
  }
  function extend() {
    if (blocks.length) compareBlock(nextStage)
    else if (first) run(transferTasks(first, seed()).map((t) => start(t, p)))
  }
  function action(a: Action) {
    if (!current) return
    const r = record(current, a)
    if (replay(r).status === 'open') schedule([r, ...queue.slice(1)])
    else {
      save([...rounds, r])
      schedule(queue.slice(1))
      if (queue.length === 1) open('next')
    }
  }
  function preferences(next: Preferences | null) {
    choose(next)
    open('handoff')
  }
  function audit(q: Picture | null) {
    setInspect(q)
    setPrevious(page)
    open('audit')
  }
  function review() {
    const result = finish(rounds, chosen)
    save(result.rounds)
    open('report')
  }
  function render() {
    if (popup === 'settings' || (page === 'choice' && !popup))
      return (
        <Settings
          initial={popup ? settings : (chosen ?? p)}
          active={active}
          choice={!popup}
          defer={() => preferences(null)}
          save={(value, rest) => {
            if (!popup) preferences(value)
            else {
              if (active && rest) {
                const fixedSpacing = value.spacing !== settings.spacing
                change({ ...value, spacing: fixedSpacing ? value.spacing : p.spacing })
                if (fixedSpacing) setMatched(false)
                schedule([
                  record(current, { type: 'view', settings: value }),
                  ...queue
                    .slice(1)
                    .map((r) =>
                      start(r.start.task, {
                        ...value,
                        spacing: fixedSpacing ? value.spacing : r.start.settings.spacing,
                      }),
                    ),
                ])
              } else if (active) action({ type: 'view', settings: value })
              else change(value)
              overlay(null)
            }
          }}
          cancel={() => (popup ? overlay(null) : open('next'))}
        />
      )
    if (popup)
      return (
        <section className="lab-sheet lab-compact">
          <h1>
            {popup === 'pause'
              ? 'Take a break'
              : popup === 'clear'
                ? 'Clear everything?'
                : 'Finish this activity?'}
          </h1>
          <p>
            {popup === 'pause'
              ? 'Your progress is here when you are ready.'
              : popup === 'clear'
                ? 'This removes answers, settings and all kept summaries from the tab. Downloaded files stay on your device.'
                : 'This question will be marked unfinished. Remaining questions will stay unstarted.'}
          </p>
          <div className="lab-tools">
            <button className="solid" data-first="yes" onClick={() => overlay(null)}>
              {popup === 'pause' ? 'Resume' : 'Go back'}
            </button>
            {popup === 'clear' && (
              <button className="danger" onClick={() => reset()}>
                Clear everything
              </button>
            )}
            {popup === 'stop' && (
              <button
                onClick={() => {
                  if (current) save([...rounds, record(current, { type: 'skip' })])
                  schedule([])
                  setStopped(true)
                  open('choice')
                  overlay(null)
                }}
              >
                Finish now
              </button>
            )}
          </div>
        </section>
      )
    if (page === 'audit') return <Audit source={inspect} back={() => open(previous)} />
    if (page === 'intro')
      return (
        <section className="lab-sheet lab-compact">
          <p className="lab-eyebrow">Compare groups · 8 questions</p>
          <h1>Which group has more?</h1>
          <p>
            Count the dots in A and B. Dots can be different sizes. Choose once, then submit. You
            can skip, ask for help or stop.
          </p>
          <p>
            Try both spacings to compare the same amounts, or use your own spacing throughout.
            Changes during a question are always allowed.
          </p>
          <div className="lab-tools">
            <button className="solid" onClick={() => compareBlock('explore', true)}>
              Try both spacings
            </button>
            <button onClick={() => compareBlock('explore', false)}>Use my spacing</button>
            <button onClick={() => open('home')}>Back</button>
          </div>
        </section>
      )
    if (active)
      return (
        <Activity
          round={current}
          send={action}
          progress={size - queue.length + 1 + ' of ' + size}
          finish={() => overlay('stop')}
        />
      )
    if (page === 'next' && first)
      return (
        <section className="lab-sheet lab-compact">
          <p className="lab-eyebrow">Your choice · {rounds.length} started</p>
          <h1>{couldExtend ? 'Want to try another way?' : 'Ready to finish?'}</h1>
          {!blocks.length && (
            <>
              <p>
                {replay(first).correct
                  ? 'You reached the first goal.'
                  : replay(first).status === 'skipped'
                    ? 'You skipped the first question.'
                    : 'The first answer was different from the goal.'}
              </p>
              <button onClick={() => toggle(!preview)} aria-expanded={preview}>
                {preview ? 'Close replay' : 'Replay my solution'}
              </button>
              {preview && <Replay round={first} />}
            </>
          )}
          {couldExtend && (
            <div className="lab-callout">
              <h2>{blocks.length ? stageNames[nextStage] : 'Try new objects'}</h2>
              <p>
                {blocks.length
                  ? 'Eight questions with new amounts. Each pair uses the same spacing plan as before.'
                  : 'Look for the same idea using other objects and numbers. Then try a new amount.'}
              </p>
              <button className="solid" onClick={extend}>
                {blocks.length === 1
                  ? 'Try confirmation questions'
                  : blocks.length
                    ? 'Try unfamiliar quantities'
                    : 'Try transfer activities'}
                <ArrowRight />
              </button>
            </div>
          )}
          {blocks.length > 0 && !hasProbe && !stopped && (
            <div className="lab-callout">
              <h2>Explore one change</h2>
              <p>
                {suggestion.reason} Each choice adds two optional questions. These stay separate
                from the comparison.
              </p>
              <div className="lab-tools">
                {[suggestion.probe, ...probes.filter((k) => k !== suggestion.probe)].map((k, i) => (
                  <button key={k} onClick={() => run(probePair(rounds, k, p, seed()))}>
                    {i === 0 && <Sprout />}
                    {probeNames[k]}
                  </button>
                ))}
              </div>
              <p>For Space scanning, press Space once to start and again to choose.</p>
            </div>
          )}
          <div className="lab-tools">
            <button className="start" onClick={() => open('choice')}>
              {couldExtend ? 'Finish without more questions' : 'Choose settings and finish'}
            </button>
          </div>
        </section>
      )
    if (page === 'handoff')
      return (
        <section className="lab-sheet lab-compact">
          <p className="lab-eyebrow">Your review</p>
          <h1>Share this screen?</h1>
          <p>{chosen ? describe(chosen) : 'You can decide on settings later.'}</p>
          <p>
            Only open the review if you want to show your answers and moves to the person with you.
            Anyone using this tab can see it.
          </p>
          <div className="lab-tools">
            <button className="solid" onClick={review}>
              Open review
            </button>
            <button onClick={() => open('choice')}>Change my choice</button>
            <button onClick={() => overlay('clear')}>Clear without sharing</button>
          </div>
        </section>
      )
    if (page === 'report')
      return (
        <Report
          rounds={rounds}
          blocks={blocks}
          pref={chosen}
          history={history}
          retain={() => reset(true)}
          clear={() => overlay('clear')}
          inspect={audit}
          canContinue={couldExtend}
          more={() => {
            open('next')
            toggle(false)
          }}
        />
      )
    return (
      <div className="lab-home">
        <div className="lab-hero">
          <div>
            <p className="lab-eyebrow">For teachers · Unmask 2.0</p>
            <h1>Garden investigations</h1>
            <p>
              Try the same maths in different ways. See what changed, replay each step and let the
              learner choose what felt right.
            </p>
            <button className="start" onClick={() => audit(null)}>
              <ScanSearch />
              Investigate visual shortcuts
            </button>
          </div>
          <img src={pip} alt="" />
        </div>
        <div className="lab-cards">
          {games.map(([id, label, text, img]) => (
            <button
              key={id}
              data-lab={id}
              onClick={() => {
                if (id === 'compare') open('intro')
                else run([start(opening(id), p)])
              }}
            >
              <img src={img} alt="" />
              <span>
                <b>{label}</b>
                {text}
              </span>
              <ArrowRight />
            </button>
          ))}
        </div>
        <div className="lab-foot">
          <ShieldCheck />
          <span>Answers stay in this tab. Refresh or close to clear. · {offline}</span>
        </div>
        {history.length > 0 && (
          <div className="lab-callout">
            <p>
              {history.length} {history.length === 1 ? 'summary' : 'summaries'} kept for this
              learner. Clear before a new learner starts.
            </p>
            <button onClick={() => overlay('clear')}>Clear kept summaries</button>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className={'garden lab' + (settings.motion === 'reduced' ? ' still' : '')}>
      <nav className="topline" aria-label="Investigations">
        <Logo />
        {!popup && (
          <div className="lab-tools">
            {!inSession && page === 'home' && (
              <button onClick={exit}>
                <ArrowLeft />
                Pip’s Garden
              </button>
            )}
            {page === 'audit' && (
              <button onClick={() => open(previous)}>
                <ArrowLeft />
                Go back
              </button>
            )}
            {['home', 'intro', 'play'].includes(page) && (
              <button onClick={() => overlay('settings')}>
                <Settings2 />
                Settings
              </button>
            )}
            {(active || page === 'next') && (
              <button onClick={() => overlay('pause')}>
                <Pause />
                Pause
              </button>
            )}
            {inSession && (
              <button onClick={() => overlay('clear')}>
                <Trash2 />
                Clear
              </button>
            )}
          </div>
        )}
      </nav>
      {!!settings.scan && <div className="scanbar">Space to scan · Space again to choose</div>}
      <main ref={container}>{render()}</main>
    </div>
  )
}

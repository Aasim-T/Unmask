import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import {
  Check,
  Home as House,
  Settings2,
  Play,
  Pause,
  Undo2,
  Volume2,
  Printer,
  Lightbulb,
  Eye,
  EyeOff,
  MoveHorizontal,
  BookOpen,
  Focus,
} from 'lucide-react'
import { details, move, targets, type Game, type Turn } from '../../engine/harvest'
import { store } from '../store'
import { Home, Logo } from './Home'
import Sprout from './Sprout'
import { Typing } from './Typing'
import { Reader } from '../ink/Reader'
import Bloom from './Bloom'
import Island from './Island'
import { Board } from './Board'
import { tone, useScanning } from './support'
import pip from './pip.webp'
type Page =
  | 'home'
  | 'teacher'
  | 'play'
  | 'options'
  | 'help'
  | 'choice'
  | 'handoff'
  | 'review'
  | 'clear'
  | 'compare'
  | 'bloom'
  | 'island'
  | 'reader'
  | 'typing'
type Prefs = {
  quiet: boolean
  wide: boolean
  one: boolean
  still: boolean
  dark: boolean
  scan: number
}
const standard: Prefs = {
  quiet: false,
  wide: false,
  one: false,
  still: false,
  dark: false,
  scan: 0,
}
const defaultTurn: Turn = { game: 'count', goal: 3, moves: [] }
const description = (p: Prefs) =>
  [
    p.quiet ? 'Quiet mode' : 'Garden',
    p.one ? 'One at a time' : 'All together',
    p.wide ? 'More space' : 'Usual spacing',
    p.scan ? 'Switch' : 'Touch or keyboard',
    p.still ? 'Still' : '',
    p.dark ? 'Dark' : '',
  ]
    .filter(Boolean)
    .join(' · ')
const title = (game: Game) => (game === 'count' ? 'Count carrots' : 'Share fairly')
const text = (t: Turn) =>
  t.game === 'count'
    ? 'Pick ' + t.goal + (t.goal === 1 ? ' carrot' : ' carrots')
    : 'Share ' + t.goal + ' carrots equally'
type RecordItem = {
  turn: Turn
  views: string[]
  tries: string[]
  hint: boolean
  sounds: boolean
  result: string
}
export function Garden({ offline, compare }: { offline: string; compare: () => void }) {
  const [page, go] = useState<Page>('home'),
    [back, setBack] = useState<Page>('home')
  const [p, set] = useState(standard),
    [paused, pause] = useState(false),
    [turn, setTurn] = useState(defaultTurn)
  const [goals, plan] = useState([3, 4, 2]),
    [history, save] = useState<RecordItem[]>([]),
    [tries, attempt] = useState<string[]>([])
  const [used, markUsed] = useState(false),
    [sounds, heard] = useState(false)
  const [message, say] = useState(''),
    [views, log] = useState<string[]>([]),
    [hint, help] = useState(false)
  const [prefer, choosePref] = useState(''),
    [counts, countStart] = useState({ count: 3, share: 6 }),
    [correct, mark] = useState(false)
  const [beat, pulse] = useState(0),
    timer = useRef(0),
    [printing, print] = useState(false)
  const [past, record] = useState<Turn[]>([])
  const [previousClear, askClear] = useState<Page>('play')
  const route = paused ? 'paused' : page
  const active =
    !['home', 'teacher', 'help'].includes(page) && !(page === 'options' && back !== 'play')
  const info = details(turn),
    game = turn.game,
    index = history.length
  const stop = () => {
    window.clearInterval(timer.current)
    pulse(0)
  }
  const reset = () => {
    stop()
    set((cur) => ({ ...standard, scan: cur.scan }))
    record([])
    pause(false)
    save([])
    setTurn(defaultTurn)
    attempt([])
    log([])
    help(false)
    markUsed(false)
    heard(false)
    mark(false)
    say('')
    choosePref('')
    go('home')
    setBack('home')
    countStart({ count: 3, share: 6 })
  }
  function configure(q: Partial<Prefs>) {
    const next = { ...p, ...q }
    set(next)
    if (page === 'play' || (page === 'options' && back === 'play')) {
      if (description(next) !== description(p))
        log((list) => [...list, description(next)].slice(-24))
      say('View updated. ' + info.summary + '.')
    }
  }
  const toggle = () => configure({ quiet: !p.quiet })
  function open(next: Page) {
    stop()
    if (next === 'compare') {
      const st = store.read()
      store.configure(
        {
          quiet: p.quiet,
          ms: p.scan || 3000,
          access: {
            ...st.settings.access,
            input: p.scan ? 'switch' : 'touch',
            layout: p.wide ? 'More space' : 'Usual',
            mode: p.one ? 'one' : 'both',
            theme: p.dark ? 'dark' : 'light',
          },
        },
        st,
      )
      compare()
      return
    }
    if (next === 'options') {
      setBack(page)
    }
    if (next === 'clear') askClear(page === 'clear' ? previousClear : page)
    go(next)
  }
  function begin(g: Game, goal: number, settings = p) {
    record([])
    setTurn({ game: g, goal, moves: [] })
    log([description(settings)])
    say('')
    attempt([])
    help(false)
    markUsed(false)
    heard(false)
    mark(false)
    go('play')
  }
  function start(g: Game, initial = p) {
    save([])
    choosePref('')
    plan(targets(g, counts[g]))
    begin(g, counts[g], initial)
  }
  function step(skip: boolean) {
    stop()
    const item = {
      turn,
      views,
      tries,
      hint: used,
      sounds,
      result: correct ? 'Completed' : skip ? 'Skipped' : 'Stopped',
    }
    save([...history, item])
    if (index < 2) begin(game, goals[index + 1]!)
    else go('choice')
  }
  function change(t: Turn) {
    stop()
    if (correct || t === turn) return
    record((prev) => [...prev, turn])
    setTurn(t)
    say(details(t).summary + '. ' + (hint ? details(t).hint : ''))
  }
  function undo() {
    const previous = past.at(-1)
    if (!previous || correct) return
    stop()
    setTurn(previous)
    record((old) => old.slice(0, -1))
    say('Last move undone. ' + details(previous).summary + '.')
  }
  function check() {
    stop()
    attempt([
      ...tries,
      info.summary +
        ' (' +
        [
          p.quiet ? 'Quiet' : 'Garden',
          p.one ? 'one at a time' : '',
          p.wide ? 'more space' : '',
          hint ? 'guide' : '',
        ]
          .filter(Boolean)
          .join(', ') +
        ')',
    ])
    mark(info.success)
    if (info.success)
      say(
        game === 'count'
          ? 'You picked exactly ' + turn.goal + '!'
          : 'Equal shares! Each basket has ' + info.a + '.',
      )
    else
      say(
        (game === 'share' && info.total === turn.goal
          ? 'These shares are different. '
          : 'Try again. ') + info.hint,
      )
  }
  function beatGoal() {
    if (beat) {
      stop()
      say('Counting stopped.')
      return
    }
    heard(true)
    let n = 1
    pulse(n)
    const audio = tone(n)
    say(
      'Count along to ' +
        turn.goal +
        '.' +
        (audio ? '' : ' Sound unavailable. Follow the numbers.'),
    )
    timer.current = window.setInterval(() => {
      if (n >= turn.goal) {
        stop()
        say('Goal · ' + turn.goal + '.')
        return
      }
      n++
      pulse(n)
      tone(n)
    }, 715)
  }
  const prior = useRef<string | undefined>(undefined)
  function pauseNow() {
    prior.current = (document.activeElement as HTMLElement | null)?.dataset.g
    stop()
    pause(true)
  }
  function resume() {
    pause(false)
    const k = prior.current
    if (k)
      requestAnimationFrame(() =>
        Array.from(document.querySelectorAll<HTMLButtonElement>('.garden button'))
          .find((b) => b.dataset.g === k)
          ?.focus(),
      )
  }
  function stopRound() {
    stop()
    save((h) => [
      ...h,
      { turn, views, tries, hint: used, sounds, result: correct ? 'Completed' : 'Stopped' },
    ])
    go('choice')
  }
  function escape() {
    if (paused) return
    if (page === 'options') {
      go(back)
    } else if (page === 'clear') go(previousClear)
    else if (page === 'help' || page === 'teacher') go('home')
    else if (active) pauseNow()
  }
  useScanning(p.scan, route + index + correct, true)
  useLayoutEffect(() => {
    document.body.dataset.screen = 'garden'
    document.body.classList.remove('quiet')
    document.documentElement.dataset.theme = p.dark ? 'dark' : 'light'
  }, [p])
  useLayoutEffect(() => {
    Array.from(document.querySelectorAll<HTMLElement>('.garden h1'))
      .find((el) => !!el.offsetWidth)
      ?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [route, index])
  useEffect(() => {
    const onBlur = () => {
      if (active && !printing && page !== 'reader') pauseNow()
    }
    const hide = () => {
      if (document.hidden && active && !printing) pauseNow()
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.repeat && !e.isComposing) escape()
      if (e.target instanceof HTMLTextAreaElement) return
      if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault()
    }
    window.addEventListener('blur', onBlur)
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('keydown', key)
    }
  })
  useEffect(() => {
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) reset()
    }
    window.addEventListener('pagehide', reset)
    window.addEventListener('pageshow', restore)
    return () => {
      clearInterval(timer.current)
      window.removeEventListener('pagehide', reset)
      window.removeEventListener('pageshow', restore)
    }
  }, [])
  useEffect(() => {
    if (!printing) return
    const t = setTimeout(() => {
      try {
        window.print()
      } finally {
        print(false)
      }
    }, 50)
    return () => clearTimeout(t)
  }, [printing])
  const toy = page === 'island' || page === 'bloom' || page === 'reader' || page === 'typing'
  const tools = (
    <div className="navtools">
      {toy && (
        <button aria-label="Pause" data-g="pause" onClick={pauseNow}>
          <Pause /> Pause
        </button>
      )}
      {page === 'play' && (
        <>
          <button aria-label="Pause" data-g="pause" onClick={pauseNow}>
            <Pause />
            Pause
          </button>
          <button aria-label="Settings" data-g="settings" onClick={() => open('options')}>
            <Settings2 />
          </button>
        </>
      )}
      <button
        className="close"
        aria-label={page === 'reader' ? 'Clear & exit' : active && !toy ? 'Finish' : 'Home'}
        onClick={() => (active && !toy ? open('clear') : go('home'))}
      >
        <House />
        {page === 'reader' ? 'Clear & exit' : active && !toy ? 'Finish' : 'Home'}
      </button>
    </div>
  )
  const h = (v: string) => <h1 tabIndex={-1}>{v}</h1>
  const changeSettings = (
    <div className="rack controls">
      <button data-g="quiet" aria-pressed={p.quiet} onClick={toggle}>
        {p.quiet ? <Eye /> : <EyeOff />}Quiet mode
      </button>
      <button data-g="one" aria-pressed={p.one} onClick={() => configure({ one: !p.one })}>
        <Focus />
        One at a time
      </button>
      <button data-g="spread" aria-pressed={p.wide} onClick={() => configure({ wide: !p.wide })}>
        <MoveHorizontal />
        More space
      </button>
    </div>
  )
  const choice = (v: string) => {
    choosePref(v)
    go('handoff')
  }
  const stay = <button onClick={() => go(previousClear)}>Keep going</button>
  const scanText = p.scan ? (
    <div className="scanbar">Switch on · Press Space to scan, then Space to choose.</div>
  ) : null
  return (
    <main
      className={
        'garden' +
        (p.still ? ' still' : '') +
        (p.quiet ? ' calm' : '') +
        (page === 'home' ? ' atHome' : '')
      }
    >
      {scanText}
      {route === 'home' ? (
        <Home
          start={start}
          night={p.dark}
          toggleDay={() => configure({ dark: !p.dark })}
          open={open}
          plain={p.quiet}
          quiet={toggle}
          still={p.still}
          offline={offline}
        />
      ) : (
        <>
          <nav className="topline">
            <Logo />
            {!paused &&
              !['options', 'clear', 'handoff', 'review', 'choice'].includes(page) &&
              tools}
          </nav>
          {page === 'island' && (
            <div hidden={paused}>
              <Island quiet={p.quiet} still={p.still} paused={paused} home={() => go('home')} />
            </div>
          )}
          {page === 'bloom' && (
            <div hidden={paused}>
              <Bloom quiet={p.quiet} still={p.still} paused={paused} onHome={() => go('home')} />
            </div>
          )}
          {page === 'reader' && (
            <div hidden={paused}>
              <Reader home={() => go('home')} quiet={p.quiet} paused={paused} />
            </div>
          )}
          {page === 'typing' && (
            <div hidden={paused}>
              <Typing quiet={p.quiet} wide={p.wide} scanning={!!p.scan} paused={paused} />
            </div>
          )}
          {(!toy || paused) && (
            <section className={'panel ' + (route === 'options' ? 'play-settings' : route)}>
              {route === 'paused' ? (
                <>
                  {h('Paused')}
                  <p>Your place is saved in this tab.</p>
                  <div className="rack">
                    <button className="start" data-g="resume" onClick={resume}>
                      <Play />
                      Resume
                    </button>
                    <button
                      onClick={() => {
                        pause(false)
                        if (toy) go('home')
                        else open('clear')
                      }}
                    >
                      {page === 'reader' ? 'Clear and go home' : 'Finish'}
                    </button>
                  </div>
                </>
              ) : route === 'clear' ? (
                <>
                  {h('Finish this session?')}
                  <p>Clearing removes the activity and choices from this tab.</p>
                  <div className="rack">
                    {stay}
                    {previousClear === 'play' && <button onClick={stopRound}>Review so far</button>}
                    <button className="danger" data-g="clear" onClick={reset}>
                      Clear and go home
                    </button>
                  </div>
                </>
              ) : route === 'help' ? (
                <>
                  {h('How to play')}
                  <p>
                    <b>Typing practice.</b> Copy a sentence at your own pace. Type it or choose
                    words in order. Check your words for a hint, then edit or try another sentence.
                    The percentage shows how closely the words match. It cannot assess a health
                    condition.
                  </p>
                  <p>
                    <b>Handwriting reader.</b> Choose a close photo of one line or write on the pad.
                    Select letters or digits. Check the suggested words, then confirm to show the
                    message in large type. Keep an example only if you want it used again during
                    this visit.
                  </p>
                  <p>
                    <b>Count carrots.</b> Choose a carrot to pick it. Choose its check mark to put
                    it back. After a correct answer, turn the pot to find a ladybird.
                  </p>
                  <p>
                    <b>Share fairly.</b> Give one carrot at a time to the red or blue basket. Try to
                    make their amounts equal.
                  </p>
                  <p>
                    <b>Compare groups.</b> Choose the group with more dots. You can explore dots one
                    by one before sending an answer.
                  </p>
                  <p>
                    <b>Bee garden.</b> Choose the order the flowers open, then play the tune you
                    made. Follow the numbers with or without sound.
                  </p>
                  <p>
                    <b>Explore in 3D.</b> Turn the island and find three chicks. Find one points the
                    camera towards a chick. List view offers the same choices without the scenery.
                  </p>
                  <p>
                    Use touch, or Tab and Enter. In Settings, you can turn on a single switch mapped
                    to Space. You can pause, change your view or finish early.
                  </p>
                  <div className="rack">
                    <button className="start" onClick={() => start('count')}>
                      Start playing
                    </button>
                    <button onClick={() => open('options')}>Settings</button>
                  </div>
                </>
              ) : route === 'options' ? (
                <>
                  {h('Play settings')}
                  <p>
                    Change the display without changing your answer. Quiet mode replaces the artwork
                    with simple dots.
                  </p>
                  {changeSettings}
                  <div className="rack controls">
                    <button aria-pressed={p.still} onClick={() => configure({ still: !p.still })}>
                      Stop motion
                    </button>
                    <button aria-pressed={p.dark} onClick={() => configure({ dark: !p.dark })}>
                      Dark mode
                    </button>
                  </div>
                  <h2>Controls</h2>
                  <div className="rack controls">
                    {[0, 1500, 3000, 5000].map((ms) => (
                      <button
                        key={ms}
                        aria-pressed={p.scan === ms}
                        onClick={() => configure({ scan: ms })}
                      >
                        {ms ? 'Switch · ' + ms / 1000 + 's' : 'Touch or keyboard'}
                      </button>
                    ))}
                  </div>
                  <p>
                    Switch mode scans buttons. Press Space to start and again to choose. Release
                    between presses. Escape pauses a round.
                  </p>
                  <div className="rack">
                    <button className="start" data-g="done" onClick={escape}>
                      <Check />
                      Done
                    </button>
                  </div>
                </>
              ) : route === 'teacher' ? (
                <>
                  <div className="kicker">
                    <BookOpen />
                    For teachers
                  </div>
                  {h('Plan a short activity')}
                  <p>
                    Choose a starting amount. Counting and sharing each have three rounds. Change
                    the display anytime, then ask the learner what worked for them.
                  </p>
                  {(['count', 'share'] as const).map((g) => (
                    <div className="plan" key={g}>
                      <h2>{title(g)}</h2>
                      <div className="rack controls">
                        {(g === 'count' ? [1, 2, 3, 4, 5, 6, 7, 8] : [2, 4, 6, 8]).map((n) => (
                          <button
                            key={n}
                            aria-label={'Start ' + g + ' with ' + n}
                            aria-pressed={counts[g] === n}
                            onClick={() => countStart({ ...counts, [g]: n })}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <p>Rounds · {targets(g, counts[g]).join(', ')}</p>
                      <button className="solid" onClick={() => start(g)}>
                        Start {g === 'count' ? 'counting' : 'sharing'}
                      </button>
                    </div>
                  ))}
                  <div className="plan">
                    <h2>Compare groups</h2>
                    <p>
                      Try the same quantity pairs with different spacing. Review layout choices and
                      any help given across eight questions.
                    </p>
                    <button className="solid" onClick={() => open('compare')}>
                      Set up comparison
                    </button>
                  </div>
                  <p>
                    Activity records stay in this tab. They describe a session and cannot measure a
                    child’s ability or diagnose a condition.
                  </p>
                  <div className="rack">
                    <button onClick={() => open('options')}>Play settings</button>
                    <button onClick={() => go('home')}>Home</button>
                  </div>
                </>
              ) : route === 'play' ? (
                <>
                  <div className="roundLine">
                    <span>{title(game)}</span>
                    <span>Round {index + 1} of 3</span>
                  </div>
                  <div className="goal">
                    {!p.quiet && <img src={pip} alt="" />}
                    {h(text(turn))}
                  </div>
                  <p>
                    {game === 'count'
                      ? p.one
                        ? 'Pick or put back one at a time.'
                        : p.quiet
                          ? 'Each dot is a carrot. Pick a dot or choose a tick to put it back.'
                          : 'Choose a carrot to pick it. Choose its tick to put it back.'
                      : p.quiet
                        ? 'Each dot is a carrot. Give one to a basket until both have the same amount.'
                        : 'Give one to a basket until both have the same amount.'}
                  </p>
                  <div className="rack assist">
                    <button data-g="hear" onClick={beatGoal}>
                      <Volume2 />
                      {beat ? 'Stop · ' + beat : 'Hear the goal'}
                    </button>
                    <button
                      data-g="hint"
                      aria-pressed={hint}
                      onClick={() => {
                        stop()
                        markUsed(true)
                        help(!hint)
                        say(hint ? 'Guide hidden.' : info.hint)
                      }}
                    >
                      <Lightbulb />
                      {hint ? 'Hide guide' : 'Hint'}
                    </button>
                  </div>
                  <div className={correct ? 'solved' : ''} inert={correct || undefined}>
                    <Board
                      guide={hint}
                      turn={turn}
                      choose={(n) => change(move(turn, n))}
                      plain={p.quiet}
                      one={p.one}
                      wide={p.wide}
                      still={p.still}
                    />
                  </div>
                  <div
                    className={'feedback' + (correct ? ' success' : '')}
                    role="status"
                    aria-atomic="true"
                  >
                    {beat
                      ? 'Count along · ' + beat
                      : message || (game === 'count' ? '0 picked' : turn.goal + ' left to share')}
                  </div>
                  {correct && !p.quiet && (
                    <Sprout
                      stage={1 + history.filter((r) => r.result === 'Completed').length}
                      still={p.still}
                    />
                  )}
                  {correct ? (
                    <div className="rack">
                      <button className="start" autoFocus data-g="next" onClick={() => step(false)}>
                        {index === 2 ? 'Choose my view' : 'Next round'}
                      </button>
                    </div>
                  ) : (
                    <div className="rack">
                      <button data-g="undo" disabled={!past.length} onClick={undo}>
                        <Undo2 />
                        Undo
                      </button>
                      <button
                        data-g="check"
                        data-first={info.total === turn.goal ? 'yes' : 'no'}
                        className="start"
                        onClick={check}
                      >
                        <Check />
                        Check
                      </button>
                      <button data-g="skip" onClick={() => step(true)}>
                        Skip
                      </button>
                    </div>
                  )}
                  {!correct && changeSettings}
                </>
              ) : route === 'choice' ? (
                <>
                  {h('What would you like next time?')}
                  <p>Your choice comes first. You can change it next time.</p>
                  <div className="rack">
                    {[
                      'Garden',
                      'Quiet mode',
                      'One at a time',
                      'More space',
                      'Keep my current setup',
                      'Decide later',
                    ].map((v) => (
                      <button key={v} onClick={() => choice(v)}>
                        {v}
                      </button>
                    ))}
                  </div>
                  <div className="rack">
                    <button onClick={() => open('clear')}>Clear session</button>
                  </div>
                </>
              ) : route === 'handoff' ? (
                <>
                  {h('Ready to share?')}
                  <p>Show this session to your teacher on this device, or clear it now.</p>
                  <div className="rack">
                    <button data-g="review" className="solid" onClick={() => go('review')}>
                      Open review
                    </button>
                    <button onClick={() => go('choice')}>Change my choice</button>
                    <button onClick={() => open('clear')}>Clear session</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="kicker">
                    <BookOpen />
                    Teacher review
                  </div>
                  {h('My maths card')}
                  <div className="preference">
                    Next time I’d like <b>{prefer}</b>
                  </div>
                  <p>
                    {title(game)} · {history.filter((x) => x.result === 'Completed').length}{' '}
                    completed · {history.filter((x) => x.hint).length} with a hint ·{' '}
                    {3 - history.length} unstarted
                  </p>
                  {history.map((r, i) => (
                    <article key={i} className="history">
                      <h2>
                        {text(r.turn)} · {r.result}
                      </h2>
                      <p>
                        {r.tries.length ? 'Checks · ' + r.tries.join(' / ') : 'No answers checked'}
                        {r.hint ? ' · Hint opened' : ''}
                        {r.sounds ? ' · Count-along requested' : ''}
                      </p>
                      <p>Views used · {[...new Set(r.views)].join(' → ')}</p>
                      {r.turn.game === 'share' && r.turn.moves.length > 0 && (
                        <p>
                          Basket order after undo ·{' '}
                          {r.turn.moves.map((x) => (x ? 'Blue' : 'Red')).join(', ')}
                        </p>
                      )}
                    </article>
                  ))}
                  <p>
                    Ask the learner which change helped. A single session cannot show what caused a
                    result. Only print with their agreement.
                  </p>
                  <div className="rack">
                    <button
                      className="solid"
                      onClick={() => {
                        const next = ['Decide later', 'Keep my current setup'].includes(prefer)
                          ? p
                          : {
                              ...p,
                              quiet:
                                prefer === 'Garden' ? false : p.quiet || prefer === 'Quiet mode',
                              wide: p.wide || prefer === 'More space',
                              one: p.one || prefer === 'One at a time',
                            }
                        set(next)
                        start(game, next)
                      }}
                    >
                      Play again with this choice
                    </button>
                    <button onClick={() => print(true)}>
                      <Printer />
                      Print card
                    </button>
                    <button onClick={() => go('choice')}>Change choice</button>
                    <button onClick={() => open('clear')}>Clear session</button>
                  </div>
                </>
              )}
            </section>
          )}
        </>
      )}
    </main>
  )
}

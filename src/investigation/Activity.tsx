import { ArrowRight, Check, HandHelping, Lightbulb, Undo2 } from 'lucide-react'
import { details } from '../../engine/harvest'
import {
  ready,
  replay,
  type Action,
  type ChoiceTask,
  type Frame,
  type Round,
  type Task,
} from '../../engine/events'
import { stageNames } from '../../engine/investigation'
import { respace, gap, type Dot, type Picture } from '../../engine/stimuli/geometry'
import { Board } from '../garden/Board'
import { tone } from '../garden/support'
import scenery from '../garden/compare.webp'

export function Dots({ dots, highlight }: { dots: Dot[]; highlight?: number }) {
  return (
    <svg className="lab-dots" viewBox="0 0 160 160" aria-hidden="true">
      {dots.map(({ x, y, r }, i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="currentColor" />
      ))}
      {highlight &&
        [
          [80, 80 - highlight],
          [80 + highlight, 80 + highlight],
        ].map(([x, y], i) => (
          <rect
            key={i}
            x={x! - 16}
            y={y! - 16}
            width="32"
            height="32"
            rx="7"
            fill="none"
            stroke="var(--focus)"
            strokeWidth="3"
            strokeDasharray="5 2"
          />
        ))}
    </svg>
  )
}
export function Illustration({ q, highlight = false }: { q: Picture; highlight?: boolean }) {
  return (
    <div className="lab-groups">
      {(['A', 'B'] as const).map((s) => (
        <div key={s} className="lab-picture">
          <Dots dots={q[s]} highlight={highlight ? gap(q.layout) : 0} />
          <b>
            {s} · {q[s].length} dots
          </b>
        </div>
      ))}
    </div>
  )
}
export function Steps({ moves }: { moves: number[] }) {
  return (
    <span className="lab-order">
      {moves.map((n, i) => (
        <span key={i} className={n ? 'lab-blue' : 'lab-red'}>
          {n ? 'Blue' : 'Red'}
        </span>
      ))}
    </span>
  )
}
export function Option({ task, index }: { task: ChoiceTask; index: number }) {
  const values = task.options[index]!
  if (task.format === 'order') return <Steps moves={values} />
  if (task.format === 'dots')
    return (
      <span className="lab-option" aria-label={values.join(' and ')} role="img">
        {values.map((n, i) => (
          <span key={i} aria-hidden="true">
            {'●'.repeat(n)}
          </span>
        ))}
      </span>
    )
  if (task.format === 'number') return <span className="lab-number">{values[0]}</span>
  return <span className="lab-number">6 = {values.join(' + ')}</span>
}
function Compare({ picture, f, send }: { picture: Picture; f: Frame; send: (a: Action) => void }) {
  const layout = f.view.spacing === 'wide' ? 'More space' : 'Usual'
  const q = respace(picture, layout)
  const one = f.view.input === 'sequential'
  const both = ['A', 'B'] as const
  return (
    <>
      <p>
        {layout} · {one ? 'Look at both groups, then choose.' : 'Choose A or B, then submit.'}
      </p>
      <div className="lab-groups" role="group" aria-label="Compare groups">
        {both
          .filter((s) => !one || f.shown === s)
          .map((s) => (
            <div className="lab-picture" key={s}>
              <Dots dots={q[s]} />
              <strong>Group {s}</strong>
              <span className="lab-sr">{'Dot. '.repeat(q[s].length)}</span>
              {f.hint && <span>{q[s].length} dots</span>}
            </div>
          ))}
      </div>
      {one && (
        <div className="lab-tools">
          {both.map((side) => (
            <button
              key={side}
              aria-pressed={f.shown === side}
              onClick={() => send({ type: 'look', side })}
            >
              Show {side}
            </button>
          ))}
        </div>
      )}
      <div className="lab-tools">
        {both.map((side, i) => (
          <button
            key={side}
            className="lab-pick"
            disabled={!f.seenBoth}
            aria-pressed={f.choice === i}
            onClick={() => send({ type: 'select', index: i })}
          >
            Choose {side}
          </button>
        ))}
      </div>
    </>
  )
}
function title(task: Task, f: Frame) {
  if (task.kind === 'compare') return 'Which group has more dots?'
  if (task.kind === 'choice')
    return {
      dots: 'Which groups share six equally?',
      equation: 'Which equation shows equal shares?',
      order: 'Which order did you use?',
      number: 'Which number did you try to pick?',
    }[task.format]
  const object = f.view.representation === 'dots' ? 'dots' : task.material
  return (
    (task.game === 'count' ? 'Pick ' : 'Share ') +
    task.goal +
    ' ' +
    object +
    (task.game === 'share' ? ' equally' : '')
  )
}
function hint(task: Task, f: Frame) {
  if (task.kind === 'compare') return 'Compare the two counts. Which number is bigger?'
  if (task.kind === 'act') return details(f.turn).hint
  return {
    dots: 'Count each side. Look for the same number.',
    equation: 'Find two equal numbers after the equals sign.',
    order: 'Think about the first basket you used.',
    number: 'The first goal was four.',
  }[task.format]
}
export function Activity({
  round,
  send,
  progress,
  finish,
}: {
  round: Round
  send: (a: Action) => void
  progress: string
  finish: () => void
}) {
  const task = round.start.task,
    f = replay(round),
    p = f.view
  const act = (action: Action) => {
    if (p.audio) tone(action.type === 'move' ? action.value * 2 : 4)
    send(action)
  }
  const info = details(f.turn)
  const token =
    p.representation === 'dots'
      ? 'dot'
      : task.kind !== 'act' || task.material === 'carrots'
        ? undefined
        : task.material === 'flowers'
          ? 'flower'
          : 'star'
  const description =
    task.kind === 'act'
      ? info.summary
      : (task.kind === 'compare' && p.input === 'sequential' ? 'Showing ' + f.shown + '. ' : '') +
        (f.choice === null
          ? 'No selection yet.'
          : 'Selected ' + String.fromCharCode(65 + f.choice) + '.')
  return (
    <section className="lab-sheet lab-play">
      <p className="lab-eyebrow">
        {task.kind === 'compare' ? stageNames[task.stage] : 'Representations'} · {progress}
      </p>
      <div className="goal">
        {task.kind === 'compare' && (
          <img
            alt=""
            src={scenery}
            style={{ visibility: p.representation === 'garden' ? 'visible' : 'hidden' }}
          />
        )}
        <h1>{title(task, f)}</h1>
      </div>
      {task.kind === 'compare' ? (
        <Compare picture={task.picture} f={f} send={act} />
      ) : task.kind === 'act' ? (
        <Board
          turn={f.turn}
          choose={(value) => act({ type: 'move', value })}
          guide={f.hint}
          plain={!!token}
          token={token}
          one={p.input === 'sequential'}
          still={p.motion === 'reduced'}
          wide={p.spacing === 'wide'}
        />
      ) : (
        <div className={'lab-answers ' + (p.spacing === 'wide' ? 'lab-wide' : '')}>
          {task.format === 'order' && <p>Both end with equal shares. Think about each move.</p>}
          {p.input === 'sequential' && (
            <div className="lab-tools">
              {task.options.map((_, index) => (
                <button
                  key={index}
                  aria-pressed={f.option === index}
                  onClick={() => act({ type: 'inspect', index })}
                >
                  Show {String.fromCharCode(65 + index)}
                </button>
              ))}
            </div>
          )}
          {task.options.map((_, index) =>
            p.input === 'sequential' && f.option !== index ? null : (
              <button
                key={index}
                aria-pressed={f.choice === index}
                onClick={() => act({ type: 'select', index })}
              >
                <span>{String.fromCharCode(65 + index)}</span>
                <Option task={task} index={index} />
              </button>
            ),
          )}
        </div>
      )}
      <div className="lab-feedback" role="status" aria-atomic="true">
        {description} {f.helped && 'Help recorded.'} {f.changed && 'View changed.'}
        {f.hint && <p>{hint(task, f)}</p>}
      </div>
      <div className="lab-tools">
        <button
          disabled={!f.turn.moves.length && f.choice === null}
          onClick={() => act({ type: 'undo' })}
        >
          <Undo2 />
          Undo
        </button>
        <button
          className="solid"
          disabled={!ready(task, f)}
          onClick={() => act({ type: 'submit' })}
        >
          <Check />
          Submit
        </button>
      </div>
      <div className="lab-tools lab-secondary">
        <button disabled={f.hint} onClick={() => act({ type: 'hint' })}>
          <Lightbulb />
          Hint
        </button>
        <button disabled={f.helped} onClick={() => act({ type: 'assistance' })}>
          <HandHelping />I had help
        </button>
        <button onClick={() => send({ type: 'skip' })}>
          Skip
          <ArrowRight />
        </button>
        <button onClick={finish}>Finish early</button>
      </div>
    </section>
  )
}

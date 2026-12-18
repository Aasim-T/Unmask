import { useState } from 'react'
import { ArrowLeft, ArrowRight, Carrot, Layers, RotateCcw, Sparkles } from 'lucide-react'
import { replay, type Action, type Round } from '../../engine/events'
import { details, type Turn } from '../../engine/harvest'
import { nameOf } from '../../engine/investigation'
import { describe } from '../../engine/preferences'
import { respace, type Picture } from '../../engine/stimuli/geometry'
import { Dots, Illustration, Option, Steps } from './Activity'

const views = ['Original', 'Dots', 'Flowers', 'Numbers'] as const
function Tokens({ n, style }: { n: number; style: string }) {
  return (
    <span className="lab-token" aria-hidden="true">
      {Array.from({ length: n }, (_, i) =>
        style === 'carrots' ? (
          <Carrot key={i} />
        ) : (
          <span key={i}>{style === 'flowers' ? '✿' : style === 'stars' ? '★' : '●'}</span>
        ),
      )}
    </span>
  )
}
export function MovePicture({ turn, style }: { turn: Turn; style: string }) {
  const info = details(turn)
  const share = turn.game === 'share'
  return (
    <>
      <div className="lab-groups">
        {(share ? [info.a, info.b] : [info.total]).map((count, k) => (
          <div key={k} className="lab-picture">
            {style !== 'numbers' && <Tokens n={count} style={style} />}
            <b>
              {share ? (k ? 'Blue' : 'Red') : 'Picked'} · {count}
            </b>
          </div>
        ))}
      </div>
      {share ? (
        <>
          <div className="lab-number">
            {info.total} = {info.a} + {info.b}
          </div>
          <Steps moves={turn.moves} />
        </>
      ) : (
        <p>Picked positions · {turn.moves.map((n) => n + 1).join(', ') || 'None yet'}</p>
      )}
    </>
  )
}
function label(a: Action, share: boolean) {
  switch (a.type) {
    case 'move':
      return share ? 'Give to ' + (a.value ? 'Blue' : 'Red') : 'Toggle item ' + (a.value + 1)
    case 'select':
      return 'Choose ' + String.fromCharCode(65 + a.index)
    case 'look':
      return 'Look at ' + a.side
    case 'inspect':
      return 'Show ' + String.fromCharCode(65 + a.index)
    case 'view':
      return 'Change view'
    case 'assistance':
      return 'Help recorded'
    case 'hint':
      return 'Request hint'
    case 'skip':
      return 'Skip'
    case 'undo':
      return 'Undo'
    case 'submit':
      return 'Submit'
  }
}
export function Replay({ round, inspect }: { round: Round; inspect?: (q: Picture) => void }) {
  const [step, go] = useState(round.actions.length)
  const [view, change] = useState(0)
  const f = replay(round, step),
    task = round.start.task
  const style =
    view === 0
      ? f.view.representation === 'dots'
        ? 'dots'
        : task.kind === 'act'
          ? task.material
          : 'dots'
      : views[view]!.toLowerCase()
  const q =
    task.kind === 'compare'
      ? respace(task.picture, f.view.spacing === 'wide' ? 'More space' : 'Usual')
      : null
  const last = round.actions[step - 1]
  return (
    <div className="lab-replay">
      <p className="lab-eyebrow">
        {nameOf(task)} · {views[view]}
      </p>
      <div role="status" aria-atomic="true">
        <b>
          Step {step} of {round.actions.length} ·{' '}
          {last ? label(last, f.turn.game === 'share') : 'Start'}
        </b>
        {task.kind === 'act' ? (
          <MovePicture turn={f.turn} style={style} />
        ) : q ? (
          view === 0 ? (
            f.view.input === 'sequential' ? (
              <div className="lab-groups">
                <div className="lab-picture">
                  <Dots dots={q[f.shown]} />
                  <b>
                    {f.shown} · {q[f.shown].length} dots
                  </b>
                </div>
              </div>
            ) : (
              <Illustration q={q} />
            )
          ) : (
            <div className="lab-groups">
              {[q.a, q.b].map((n, i) => (
                <div key={i} className="lab-picture">
                  {style !== 'numbers' && <Tokens n={n} style={style} />}
                  <b>
                    {i ? 'B' : 'A'} · {n}
                  </b>
                </div>
              ))}
            </div>
          )
        ) : task.kind === 'choice' && (f.choice !== null || f.view.input === 'sequential') ? (
          <Option
            task={task}
            index={last?.type === 'inspect' ? f.option : (f.choice ?? f.option)}
          />
        ) : null}
        <p>
          {f.choice !== null ? 'Selected ' + String.fromCharCode(65 + f.choice) + ' · ' : ''}
          {f.status === 'skipped'
            ? 'Skipped'
            : f.correct === null
              ? 'In progress'
              : f.correct
                ? 'Correct'
                : 'Different answer'}
          {f.helped ? ' · With help' : ''}
          {f.hint ? ' · Hint' : ''}
        </p>
        <p>{describe(f.view)}</p>
      </div>
      <div className="lab-tools">
        <button disabled={!step} onClick={() => go(0)}>
          <RotateCcw />
          Start replay
        </button>
        <button disabled={!step} onClick={() => go(step - 1)}>
          <ArrowLeft />
          Previous step
        </button>
        <button disabled={step === round.actions.length} onClick={() => go(step + 1)}>
          Next step
          <ArrowRight />
        </button>
      </div>
      <div className="lab-tools">
        {task.kind !== 'choice' && (
          <button onClick={() => change((view + 1) % views.length)}>
            <Layers />
            Show alternative representation
          </button>
        )}
        {q && inspect && (
          <button onClick={() => inspect(q)}>
            <Sparkles />
            Investigate visual shortcuts
          </button>
        )}
      </div>
    </div>
  )
}

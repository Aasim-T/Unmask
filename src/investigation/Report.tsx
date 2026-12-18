import { useState } from 'react'
import { ChevronDown, Download, Printer, History, Trash2, BookOpenCheck } from 'lucide-react'
import { charts, evaluate, summary, totals, tally, type Row } from '../../engine/evidence'
import { replay, type Round } from '../../engine/events'
import { nameOf, stageNames } from '../../engine/investigation'
import { describe, type Preferences } from '../../engine/preferences'
import type { Block } from '../../engine/stimuli/generator'
import type { Picture } from '../../engine/stimuli/geometry'
import { Quality } from './Audit'
import { Replay } from './Replay'
import { exportSettings } from './Settings'

function probeRow(r: Round, i: number): Row {
  const t = r.start.task,
    f = replay(r),
    p = f.view
  const label =
    t.kind !== 'compare' || f.changed
      ? 'Changed view'
      : t.probe === 'switch'
        ? p.scan
          ? 'Space scanning'
          : 'Regular controls'
        : t.probe === 'decoration'
          ? p.representation === 'garden'
            ? 'Garden'
            : 'Simple dots'
          : t.probe === 'sequence'
            ? p.input === 'sequential'
              ? 'One at a time'
              : 'Together'
            : p.spacing === 'wide'
              ? 'More space'
              : 'Usual spacing'
  return tally(f.changed ? [] : [r], i + 1 + ' · ' + label)
}
function Bars({ rows, title, note }: { rows: Row[]; title: string; note: string }) {
  return (
    <section className="lab-chart">
      <h3>{title}</h3>
      <p>{note}</p>
      <table>
        <caption className="lab-sr">{title} counts</caption>
        <tbody>
          {rows.map(({ label, value, total }, i) => (
            <tr key={i}>
              <th scope="row">{label}</th>
              <td>
                <svg
                  className="lab-bar"
                  viewBox="0 0 100 12"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect width="100" height="12" rx="5" fill="var(--shade)" />
                  <rect
                    width={total ? (value * 100) / total : 0}
                    height="12"
                    rx="5"
                    fill="var(--green)"
                  />
                </svg>
              </td>
              <td>{total ? value + ' / ' + total : 'No data'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
export function Report({
  rounds,
  blocks,
  pref,
  history,
  retain,
  clear,
  inspect,
  more,
  canContinue,
}: {
  rounds: Round[]
  blocks: Block[]
  pref: Preferences | null
  history: Row[]
  retain: () => void
  clear: () => void
  inspect: (q: Picture | null) => void
  more: () => void
  canContinue: boolean
}) {
  const [selected, select] = useState(-1)
  const [why, explain] = useState(false),
    [limits, showLimits] = useState(false)
  const { independent, supported, unfinished } = totals(rounds)
  const data = charts(rounds, pref)
  const { status, message, reasons, rows } = evaluate(blocks, rounds)
  const practice = blocks.length > 0
  const probes = rounds.filter(
    (r) => r.start.task.kind === 'compare' && r.start.task.stage === 'probe',
  )
  const current = summary(rounds)
  return (
    <article className="lab-sheet lab-report">
      <p className="lab-eyebrow">Unmask · For teachers</p>
      <h1>Learning and accessibility review</h1>
      <p>One learner · This device · Classroom observations only</p>
      <div className="lab-tools">
        <button className="solid" onClick={() => window.print()}>
          <Printer />
          Print review
        </button>
        <button onClick={clear}>
          <Trash2 />
          Clear session
        </button>
      </div>
      <div className="lab-stats">
        {[
          [rounds.length, 'Started'],
          [independent, 'Independent'],
          [supported, 'With help'],
          [unfinished, 'Unfinished'],
        ].map(([n, t]) => (
          <div key={t}>
            <b>{n}</b>
            {t}
          </div>
        ))}
      </div>
      <section className="lab-callout">
        <h2>{status}</h2>
        <p>{message}</p>
        {reasons.length > 0 && (
          <ul>
            {reasons.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}
        <button aria-expanded={why} onClick={() => explain(!why)}>
          <ChevronDown />
          Explain this observation
        </button>
        <div className={why ? '' : 'lab-print-only'}>
          <p>
            Spacing comparisons need four complete, independent pairs in each block, with the
            planned views and checks intact. Two more correct answers in one layout is the minimum
            descriptive difference. Repetition requires the same direction in the first block,
            confirmation and unfamiliar block.
          </p>
          <p>
            Among 256 equally likely strings of guesses, 74 give a gap of at least two on one block.
            A gap alone is weak evidence. These are simulated guesses.
          </p>
        </div>
      </section>
      <h2>Learner’s choice</h2>
      <p>{pref ? describe(pref) : 'The learner chose to decide later.'}</p>
      {pref && (
        <button onClick={() => exportSettings(pref)}>
          <Download />
          Export chosen settings
        </button>
      )}
      <div className="lab-grid">
        <Bars
          rows={data.view}
          title="Representations"
          note="Correct out of independent submissions. Tasks may differ."
        />
        <Bars
          rows={data.support}
          title="Completion"
          note="Share of all started questions. Hints count as help."
        />
        <Bars
          rows={data.transfer}
          title="Transfer"
          note="Correct out of independent submissions. Optional pairs excluded."
        />
        {pref && (
          <Bars
            rows={data.preference}
            title="Preference and performance"
            note="Correct out of independent submissions using all chosen settings or a different combination. Fixed choices and changed views excluded."
          />
        )}
      </div>
      {practice && (
        <>
          <h2>Matched spacing</h2>
          <p>
            Each pair uses the same quantities with the larger group on opposite sides. Only
            complete pairs without help or view changes appear below.
          </p>
          <div className="lab-grid">
            {rows.map((row) => (
              <div key={row.stage}>
                <Bars
                  title={stageNames[row.stage]}
                  rows={[
                    { label: 'Usual', value: row.usual, total: row.n },
                    { label: 'More space', value: row.wide, total: row.n },
                  ]}
                  note={
                    'Wide minus usual · ' +
                    (row.delta > 0 ? '+' : '') +
                    row.delta +
                    ' across ' +
                    row.n +
                    ' pairs'
                  }
                />
                <p>
                  {row.sign === null
                    ? 'No differing pairs.'
                    : 'Exact two-sided sign test · ' +
                      row.sign.toFixed(3) +
                      ' from ' +
                      (row.positive + row.negative) +
                      ' differing pairs.'}
                  {row.reasons.length ? ' Excluded from directional observations.' : ''}
                </p>
              </div>
            ))}
          </div>
          <p>
            The sign test gives the chance of a split at least this uneven under equal, independent
            directions. Four pairs give very little precision.
          </p>
          {probes.length > 0 && (
            <Bars
              title={'Optional pair · ' + nameOf(probes[0]!.start.task)}
              note="Correct out of independent answers with unchanged settings. These repeat familiar items and stay separate from spacing evidence."
              rows={probes.map(probeRow)}
            />
          )}
          <h2>Question quality</h2>
          {blocks.map((b) => (
            <Quality key={b.stage} block={b} />
          ))}
        </>
      )}
      <button onClick={() => inspect(null)}>Investigate visual shortcuts</button>
      <h2>Replay a question</h2>
      <p>The same-device record includes changes, hints and skipped questions.</p>
      {rounds.map((r, i) => {
        const f = replay(r)
        return (
          <section key={i} className="lab-record">
            <h3>
              {i + 1}. {nameOf(r.start.task)}
            </h3>
            <p>
              {f.status === 'skipped' ? 'Skipped' : f.correct ? 'Correct' : 'Different answer'}
              {f.helped ? ' · With help' : f.status === 'answered' ? ' · Independent' : ''}
              {f.changed ? ' · View changed' : ''}
              {r.start.task.kind === 'compare'
                ? ' · ' + (f.view.spacing === 'wide' ? 'More space' : 'Usual spacing')
                : ''}
            </p>
            <button aria-expanded={i === selected} onClick={() => select(i === selected ? -1 : i)}>
              {i === selected ? 'Close replay' : 'Replay solution'}
            </button>
            {i === selected && <Replay round={r} inspect={inspect} />}
          </section>
        )
      })}
      {history.length > 0 && (
        <Bars
          title="Sessions kept in this tab"
          note="Correct out of independent submissions, excluding optional pairs. Quantities and activities may differ."
          rows={[...history, current].map((r, i) => ({ ...r, label: i + 1 + ' · ' + r.label }))}
        />
      )}
      <h2>Try in the classroom</h2>
      <p>
        {practice
          ? 'Use two sets of counters. Let the learner arrange them with the spacing they choose, then try new quantities.'
          : 'Ask the learner to rebuild a solution with counters, draw it and explain what stayed the same. Then try a new amount.'}
      </p>
      {canContinue && (
        <button onClick={more}>
          <BookOpenCheck />
          Try an unfamiliar problem
        </button>
      )}
      <h2>Evidence limitations</h2>
      <p>
        This review cannot establish cause, diagnose a condition or rank a learner. Honour the
        learner’s choice even when scores differ.
      </p>
      <button aria-expanded={limits} onClick={() => showLimits(!limits)}>
        <ChevronDown />
        View evidence limitations
      </button>
      <div className={limits ? '' : 'lab-print-only'}>
        <p>
          Familiarity, practice, answer order, fatigue and undetected visual cues can affect
          results. Support is self-reported. Similar scores do not establish equivalence. With new
          quantities, difficulty may also change. One session cannot establish a trend.
        </p>
        <p>
          Remembering an order is different from solving another problem. The activities use small
          samples and descriptive rules without classroom validation.
        </p>
      </div>
      <div className="lab-no-print">
        <h2>End this session</h2>
        <p>
          For the same learner, keep only the activity name and independent score in this tab for
          another round. Clear all data before switching learners. Closing or refreshing clears
          everything in this tab.
        </p>
        <div className="lab-tools">
          <button onClick={retain}>
            <History />
            Keep summary and play again
          </button>
          <button className="solid" onClick={clear}>
            Clear all and exit
          </button>
        </div>
      </div>
    </article>
  )
}

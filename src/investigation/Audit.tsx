import { useState } from 'react'
import { ArrowLeft, ChevronDown, RefreshCw } from 'lucide-react'
import { answer } from '../../engine/deck'
import { baseline, counterexample, generate, type Block } from '../../engine/stimuli/generator'
import {
  audit,
  cues,
  heldOut,
  keys,
  positionStress,
  predict,
  type Picture,
} from '../../engine/stimuli/geometry'
import { stageNames } from '../../engine/investigation'
import { Illustration } from './Activity'

export function Quality({ block, compare = false }: { block: Block; compare?: boolean }) {
  const [all, expand] = useState(false)
  const original = audit(baseline(block.seed, 'A'))
  const result = audit(block.items)
  const extra = block.items.reduce((n, q) => n + heldOut(q), 0)
  return (
    <div className="lab-quality">
      <h3>
        {stageNames[block.stage]} · {block.items.length} questions
      </h3>
      <p>
        Seed {block.seed} · {block.attempts} generation{' '}
        {block.attempts === 1 ? 'attempt' : 'attempts'}
        {block.fallback
          ? ' · Fallback examples. Excluded from comparisons.'
          : result.failed.length
            ? ' · Check failed'
            : ' · All ' + cues.length + ' planned rules within limits'}
      </p>
      <table>
        <caption>Shortcut score out of 8 · ties earn half a point</caption>
        <thead>
          <tr>
            <th scope="col">Rule</th>
            {compare && <th scope="col">Original</th>}
            <th scope="col">Generated</th>
          </tr>
        </thead>
        <tbody>
          {cues
            .filter((k) => all || ['area', 'perimeter', 'position'].includes(k))
            .map((k) => (
              <tr key={k}>
                <th scope="row">{keys[k]}</th>
                {compare && <td>{original.scores[k]}</td>}
                <td>
                  {result.scores[k]}
                  {all && ' · ' + result.ties[k] + ' ties'}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      <p>
        Best of 45 one- or two-position rules, including their reverse ·{' '}
        <b>{positionStress(block.items)}/8</b>. Perfect shortcuts are rejected.
      </p>
      <p>
        Extra test · half-turn symmetry scored <b>{extra}/8</b>.
        {Math.abs(extra - 4) > 1
          ? ' This rule falls outside the target range. Other patterns may still give clues.'
          : ' Other patterns may still give clues.'}
      </p>
      <button onClick={() => expand(!all)} aria-expanded={all}>
        <ChevronDown />
        {all ? 'Show fewer rules' : 'Show all rules'}
      </button>
      {all && (
        <p>
          Each planned rule must score 3–5 out of 8. A low score can reveal a useful reverse rule.
          Both groups have equal contrast per pixel, so total contrast follows area. The extra test
          is outside generation. A perfect score in either direction blocks a spacing observation.
        </p>
      )}
    </div>
  )
}
function Example({ q, title }: { q: Picture; title: string }) {
  const vote = predict(q, 0).position
  return (
    <div className="lab-example">
      <h2>{title}</h2>
      <Illustration q={q} highlight />
      <p>
        The shortcut {vote ? 'chooses ' + vote : 'ties'}. <b>{answer(q)} has more dots.</b>
      </p>
    </div>
  )
}
export function Audit({ source, back }: { source: Picture | null; back: () => void }) {
  const [seed, change] = useState(0)
  const [block, replace] = useState(() => generate(0))
  const original = source ?? baseline(0, 'A').find((q) => q.id === '01')!
  const other = seed ? counterexample(original, seed) : null
  return (
    <section className="lab-sheet">
      <p className="lab-eyebrow">For teachers · Question quality</p>
      <h1>Can you answer without counting?</h1>
      <p>
        Look only inside the outlined boxes. Choose the group with more dots in those two positions.
        This rule gets all eight original comparison questions right.
      </p>
      <div className="lab-grid" aria-live="polite">
        <Example title={source ? 'Selected question' : 'Original question'} q={original} />
        {other ? (
          <Example title="Rearranged dots" q={other} />
        ) : (
          <div className="lab-example lab-centre">
            <h2>Challenge the rule</h2>
            <p>
              {seed
                ? 'No suitable counterexample for this arrangement.'
                : 'Keep the counts, dot sizes and spacing. Move the dots so the shortcut chooses the smaller group.'}
            </p>
          </div>
        )}
      </div>
      <div className="lab-tools">
        <button className="solid" onClick={() => change(seed + 1)}>
          <RefreshCw />
          Generate a counterexample
        </button>
        <button onClick={back}>
          <ArrowLeft />
          Back
        </button>
      </div>
      <h2>How the question sets compare</h2>
      <p>
        Each column uses the same quantities and answer order. These are simulated choices. They
        cannot tell us how a learner answered.
      </p>
      <Quality block={block} compare />
      <div className="lab-tools">
        <button onClick={() => replace(generate((block.seed + 1) >>> 0))}>
          <RefreshCw />
          Generate another set
        </button>
        <button onClick={back}>Done</button>
      </div>
    </section>
  )
}

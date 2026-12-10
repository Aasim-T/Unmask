import { Button, Title, Pause, Clear, Row, useFrame } from './ui'

function describe(value: string) {
  const [layout, mode, input, theme] = value.split(' / ')
  return [
    layout,
    mode === 'both' ? 'Both groups' : mode === 'one' ? 'One at a time' : 'Explore dots',
    theme,
    input,
  ].join(' · ')
}
export function Review() {
  const { report: r } = useFrame()
  if (!r) return null
  const c = r.comparison
  const metric = (n: number, name: string) => (
    <div>
      <strong>{n}</strong> <span>{name}</span>
    </div>
  )
  return (
    <>
      <div className="recommend">
        <div>
          <span className="eyebrow">Teacher review</span>
          <Title>Chosen for next time · {r.preference}</Title>
        </div>
        <Button a="again" primary>
          {r.followUpCompleted ? 'Repeat follow-up' : 'Try another'}
        </Button>
      </div>
      <div className="metrics">
        <span aria-hidden="true" className="sr">
          {r.answered} answered · {r.skipped} skipped · {r.unanswered} unanswered
        </span>
        {metric(r.answered, 'Answered')}
        {metric(r.skipped, 'Skipped')}
        {metric(r.unanswered, 'Unanswered')}
        {metric(r.mixed, 'Changed views')}
      </div>
      <div className="guide">
        {c ? (
          <>
            <b>{c.message}</b>
            <br />
            {c.eligible} of 4 eligible pairs.
            {c.totals && (
              <>
                {' '}
                Usual {c.totals.usual} of 4 correct. More space {c.totals.moreSpace} of 4 correct.
              </>
            )}
            {c.pairs
              .filter((pair) => pair.reasons.includes('Different access settings'))
              .map((pair) => (
                <div key={pair.pair}>Pair {pair.pair} · Different access settings</div>
              ))}
          </>
        ) : (
          'Free choice. No layout comparison.'
        )}
      </div>
      <Row>
        <Button a="changePref">Change preference</Button>
        <Pause />
        <Clear />
      </Row>
      <h2>Review with the learner</h2>
      <p>
        Ask which view felt easier. Dot patterns and the amount of ink can also guide a choice.
        These counts cannot measure ability or show that a layout improved learning.
      </p>
      <p>
        {r.answered
          ? r.correct + ' correct out of ' + r.answered + ' submitted'
          : 'No submitted answers to score'}{' '}
        · {r.mixed} with format changes. Mark help only if someone helped work out the answer.
      </p>
      <div className="sub">
        Practice {r.practiceCompleted ? 'completed' : 'not completed'} · Follow-up{' '}
        {r.followUpCompleted ? 'completed' : 'not completed'} · Both unscored
      </div>
      {r.rows.map((x, i) => (
        <div className="line" key={x.id}>
          <span className="itemnum">{i + 1}</span>
          <div>
            <b>
              {x.choice
                ? 'Chose ' + x.choice + (x.correct ? ' · Correct' : ' · Incorrect')
                : x.status === 'skipped'
                  ? 'Skipped'
                  : 'Unanswered'}
            </b>
            {x.formats.map((f) => (
              <small key={f}>{describe(f)}</small>
            ))}
            {c && x.reason && (
              <div className="sub">
                Pair {x.pair} · {x.reason}
              </div>
            )}
          </div>
          {x.choice && (
            <Button a={`aid${x.id}`} pressed={x.assisted}>
              Answer help · {i + 1}
            </Button>
          )}
        </div>
      ))}
    </>
  )
}

import { Button, Title, Pause, Finish, Row, useFrame } from './ui'
import type { Side } from '../engine'

export function Question() {
  const { view: v, count } = useFrame()
  if (!v || !('display' in v)) return null
  const practice = v.phase === 'practice',
    follow = v.phase === 'followUp',
    display = v.display
  const choose = (k: Side) => (
    <Button a={k === 'A' ? 'pickA' : 'pickB'} pressed={v.pending === k}>
      Choose {k}
    </Button>
  )
  return (
    <>
      <small>
        {practice
          ? 'Practice · Unscored'
          : follow
            ? 'One more · Unscored'
            : 'Question ' + count + ' of 8'}
      </small>
      <Title>{v.question}</Title>
      {practice && (
        <p>
          {v.practiceDone
            ? 'Practice complete. Try again or start questions.'
            : 'Try the controls or start the questions.'}
        </p>
      )}
      {display.kind === 'visual' ? (
        <div className={'grid' + (display.groups.length === 1 ? ' single' : '')}>
          {display.groups.map((g) => (
            <div key={g.side} className="group">
              Group {g.side}
              <svg
                className="dots"
                role="img"
                aria-label={`Group ${g.side} dot pattern. Open View options and choose Explore dots to move through the dots individually.`}
                viewBox="0 0 160 160"
              >
                {g.dots.map((d, i) => (
                  <circle key={i} cx={d.x} cy={d.y} r={d.r} />
                ))}
              </svg>
              {display.groups.length === 2 && choose(g.side)}
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="guide">
            <b>Group {display.side}</b>
            <div aria-hidden="true" className="big">
              ●
            </div>
            Dot{display.atStart ? ' · First' : ''}
            {display.atEnd ? ' · Last' : ''}
          </div>
          <Row>
            {!display.atStart && <Button a="prev">Previous dot</Button>}
            <Button a="repeat">Repeat dot</Button>
            {!display.atEnd && <Button a="dot">Next dot</Button>}
          </Row>
        </>
      )}
      {v.access.mode !== 'both' && (
        <>
          <Row>
            <Button
              a="lookA"
              pressed={
                display.kind === 'explore' ? display.side === 'A' : display.groups[0]?.side === 'A'
              }
            >
              Look at A
            </Button>
            <Button
              a="lookB"
              pressed={
                display.kind === 'explore' ? display.side === 'B' : display.groups[0]?.side === 'B'
              }
            >
              Look at B
            </Button>
          </Row>
          <Row>
            {choose('A')}
            {choose('B')}
          </Row>
        </>
      )}
      <div className="answer">
        <div className="status">
          {v.pending ? 'Selected ' + v.pending + ' · Not sent' : 'No answer selected'}
        </div>
        <div className="reserve">
          {v.pending && (
            <Row>
              <Button a="undo">Change</Button>
              <Button a="send" primary>
                {practice ? 'Try answer' : 'Send answer'}
              </Button>
            </Row>
          )}
        </div>
      </div>
      <div className="tools">
        <Row>
          {display.kind === 'visual' && (
            <Button a="space">{v.access.layout === 'Usual' ? 'More space' : 'Usual space'}</Button>
          )}
          <Button a="view">View options</Button>
          <Pause />
          <Button a="help">Ask for help</Button>
        </Row>
      </div>
      <div className="set">
        <Row>
          {practice ? (
            <Button a="begin" primary>
              Start questions
            </Button>
          ) : (
            <Button a="skip">{follow ? 'Back to review' : 'Skip'}</Button>
          )}
          <Finish />
          {v.comparison && !follow && <Button a="leave">Stop comparing</Button>}
        </Row>
      </div>
    </>
  )
}

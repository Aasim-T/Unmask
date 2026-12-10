import type { ReactNode } from 'react'
import { preferences } from './store'
import { Button, Pause, Finish, Clear, Title, Row, Icon, useFrame } from './ui'

function Dialog({
  name,
  heading,
  detail,
  children,
}: {
  name: string
  heading: string
  detail?: string
  children: ReactNode
}) {
  return (
    <>
      <div className="symbol">
        <Icon name={name} />
      </div>
      <Title>{heading}</Title>
      {detail && <p>{detail}</p>}
      {children}
    </>
  )
}

export function Panels() {
  const { view: v, menu, count, skipped, failed } = useFrame()
  const back = <Button a="back">Go back</Button>
  if (failed || !v)
    return (
      <Dialog
        name="help"
        heading="We couldn’t open this activity"
        detail="The questions could not be checked. Go back to setup or use a fresh copy of the app."
      >
        <Row>
          <Button a="restart">Go to setup</Button>
        </Row>
      </Dialog>
    )
  if (v.phase === 'paused')
    return (
      <Dialog
        name="pause"
        heading="Paused"
        detail="Your place is saved in this tab. Refreshing or closing it clears the session."
      >
        <Row>
          <Button a="resume" primary>
            Resume
          </Button>
        </Row>
      </Dialog>
    )
  if (menu === 'clear')
    return (
      <Dialog
        name="clear"
        heading="Clear this session?"
        detail="Remove all answers and choices. You cannot undo this."
      >
        <Row>
          <Button a="cancelClear" primary>
            Keep session
          </Button>
          <Button a="wipe" danger>
            Yes, clear
          </Button>
          <Pause />
        </Row>
      </Dialog>
    )
  if (menu === 'help')
    return (
      <Dialog
        name="help"
        heading="Please help me"
        detail="Show this message to someone nearby. You can ask them to explain the buttons."
      >
        <Row>
          {back}
          <Pause />
          <Finish />
        </Row>
      </Dialog>
    )
  if (menu === 'skip')
    return (
      <Dialog
        name="skip"
        heading="Skip this question?"
        detail="Your choice will be set aside. No answer will be sent."
      >
        <Row>
          {back}
          <Button a="yesSkip">Yes, skip</Button>
          <Pause />
        </Row>
      </Dialog>
    )
  if (menu === 'view' && 'access' in v)
    return (
      <Dialog name="view" heading="How would you like to look?">
        <Row>
          <Button a="both" pressed={v.access.mode === 'both'}>
            Both groups
          </Button>
          <Button a="one" pressed={v.access.mode === 'one'}>
            One at a time
          </Button>
          <Button a="explore" pressed={v.access.mode === 'explore'}>
            Explore dots
          </Button>
        </Row>
        <h2>Controls</h2>
        <Row>
          <Button a="touch" pressed={v.access.input === 'touch'}>
            Touch
          </Button>
          <Button a="keyboard" pressed={v.access.input === 'keyboard'}>
            Keyboard
          </Button>
          <Button a="switch" pressed={v.access.input === 'switch'}>
            Switch
          </Button>
        </Row>
        <Row>
          <Button a="toggle">{v.access.theme === 'dark' ? 'Light mode' : 'Dark mode'}</Button>
          {back}
          <Pause />
          <Finish />
        </Row>
      </Dialog>
    )
  if (menu === 'hand')
    return (
      <Dialog
        name="share"
        heading="Ready to share?"
        detail="Pass the device to your teacher to look together, or clear the activity now."
      >
        <Row>
          <Button a="show" primary>
            Open review
          </Button>
          <Button a="changePref">Change my choice</Button>
          <Pause />
          <Clear />
        </Row>
      </Dialog>
    )
  if (menu === 'edit' || v.phase === 'preference')
    return (
      <Dialog
        name="space"
        heading="Which spacing would you like next?"
        detail="You can change your mind later."
      >
        <Row>
          {preferences.map((p, i) => (
            <Button key={p} a={(['pref0', 'pref1', 'pref2', 'pref3'] as const)[i]!}>
              {p}
            </Button>
          ))}
        </Row>
        <Row>
          <Pause />
          <Clear />
        </Row>
      </Dialog>
    )
  if (v.phase === 'finish?')
    return (
      <Dialog
        name="finish"
        heading="Finish now?"
        detail="Answers you already sent will stay. Any unsent choice will be set aside."
      >
        <Row>
          <Button a="cancel" primary>
            Keep going
          </Button>
          <Button a="yes">Yes, finish</Button>
          <Pause />
        </Row>
      </Dialog>
    )
  if (v.phase === 'recorded')
    return (
      <Dialog
        name={skipped ? 'skip' : 'check'}
        heading={skipped ? 'Question skipped' : 'Answer saved'}
        detail="Take your time."
      >
        <Row>
          <Button a="next" primary>
            {count === 8 ? 'Choose next layout' : 'Next'}
          </Button>
          <Pause />
          <Finish />
        </Row>
        {v.comparison && (
          <Row>
            <Button a="leave">Stop comparing</Button>
          </Row>
        )}
      </Dialog>
    )
  if (v.phase === 'choose')
    return (
      <Dialog
        name="space"
        heading="Which spacing for this question?"
        detail="This choice is just for now."
      >
        <Row>
          <Button a="once0">Usual</Button>
          <Button a="once1">More space</Button>
          <Pause />
          <Finish />
        </Row>
      </Dialog>
    )
  return null
}

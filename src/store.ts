import {
  Session,
  defaults,
  flip,
  type Access,
  type Preference,
  type Mode,
  type Side,
} from '../engine/index.js'
import deck from '../data/deck.json' with { type: 'json' }

export type Settings = { sample: boolean; quiet: boolean; access: Access; ms: number }
function describeDot(d: { side: Side; atStart: boolean; atEnd: boolean }) {
  return 'Group ' + d.side + '. Dot.' + (d.atStart ? ' First.' : '') + (d.atEnd ? ' Last.' : '')
}
export type Report = ReturnType<Session['report']>
type View = ReturnType<Session['view']>
type Overlay = 'view' | 'help' | 'skip' | 'hand' | 'edit' | 'clear' | null
export type Action =
  | 'free'
  | 'compare'
  | 'pause'
  | 'resume'
  | 'begin'
  | 'view'
  | 'help'
  | 'back'
  | 'toggle'
  | 'pickA'
  | 'pickB'
  | 'undo'
  | 'send'
  | 'space'
  | 'prev'
  | 'dot'
  | 'repeat'
  | 'lookA'
  | 'lookB'
  | 'skip'
  | 'yesSkip'
  | 'next'
  | 'finish'
  | 'cancel'
  | 'yes'
  | 'leave'
  | 'show'
  | 'changePref'
  | 'again'
  | 'clear'
  | 'cancelClear'
  | 'wipe'
  | 'once0'
  | 'once1'
  | 'pref0'
  | 'pref1'
  | 'pref2'
  | 'pref3'
  | 'touch'
  | 'keyboard'
  | 'switch'
  | 'restart'
  | Mode
  | `aid${string}`
export type State = {
  settings: Settings
  view: View | null
  report: Report | null
  menu: Overlay
  count: number
  skipped: boolean
  focus: string
  message: string
  failed: boolean
  revision: number
}
export const preferences: Preference[] = ['Usual', 'More space', 'Either', 'Decide later']
function initial(): Settings {
  return { sample: true, quiet: false, access: { ...defaults }, ms: 3000 }
}

// Only the adapter holds a mutable Session. An event on an obsolete screen is inert.
export function createStore(data: unknown = deck) {
  let session: Session | null = null,
    settings = initial(),
    menu: Overlay = null,
    previous: Overlay = null
  let count = 1,
    skipped = false,
    failed = false,
    revision = 0,
    pauseTarget = ''
  const listeners = new Set<() => void>()
  function snapshot(focus: string, message: string): State {
    const view = session?.view() ?? null
    const paused = view?.phase === 'paused'
    const report = view?.phase === 'review' && !menu ? session!.report() : null
    if (view && 'access' in view) settings = { ...settings, access: view.access }
    return {
      settings,
      view,
      report,
      menu: paused ? null : menu,
      count,
      skipped,
      focus,
      message,
      failed,
      revision: ++revision,
    }
  }
  let current = snapshot('', '')
  function publish(focus = '', message = '') {
    current = snapshot(focus, message)
    for (const listener of listeners) listener()
  }
  function discard() {
    session?.clear()
    session = null
    menu = previous = null
    pauseTarget = ''
    settings = initial()
    count = 1
    failed = skipped = false
    publish()
  }
  function configure(change: Partial<Settings>, from: State) {
    if (from !== current || session) return
    settings = { ...settings, ...change }
    publish('keep')
  }
  function pause(target = '') {
    if (!session || current.view?.phase === 'paused') return
    pauseTarget = target
    session.pause()
    publish()
  }
  function dispatch(a: Action, from: State) {
    if (from !== current) return
    if (!session) {
      if (a === 'restart') {
        discard()
        return
      }
      if (a !== 'free' && a !== 'compare') return
      try {
        session = new Session(data, {
          sample: settings.sample,
          access: settings.access,
          comparison: a === 'compare',
        })
      } catch {
        failed = true
      }
      publish()
      return
    }
    const v = current.view!
    if (a === 'pause') {
      pause('pause')
      return
    }
    if (v.phase === 'paused') {
      if (a === 'resume') {
        session.resume()
        publish(pauseTarget)
      }
      return
    }
    if (menu === 'clear') {
      if (a === 'wipe') discard()
      else if (a === 'cancelClear') {
        menu = previous
        publish('clear')
      }
      return
    }
    if (a === 'clear') {
      previous = menu
      menu = 'clear'
      publish()
      return
    }
    if (a === 'finish') {
      previous = menu
      menu = null
      session.requestFinish()
      publish()
      return
    }
    if (a === 'cancel' || a === 'yes') {
      session.finish(a === 'yes')
      menu = a === 'yes' ? null : previous
      publish(a === 'cancel' ? 'finish' : '')
      return
    }
    if (a === 'back') {
      const origin = menu
      menu = null
      publish(origin ?? '')
      return
    }
    if (a === 'help' || a === 'view') {
      menu = a
      publish()
      return
    }
    if (a === 'toggle') {
      session.setAccess({ theme: settings.access.theme === 'dark' ? 'light' : 'dark' })
      publish('keep', 'Theme changed.')
      return
    }
    if (a === 'touch' || a === 'keyboard' || a === 'switch') {
      session.setAccess({ input: a })
      menu = null
      publish('view', a === 'switch' ? 'Press Space to start scanning.' : 'Input changed.')
      return
    }
    if (a === 'both' || a === 'one' || a === 'explore') {
      session.setAccess({ mode: a })
      menu = null
      const next = session.view()
      if ('display' in next && next.display.kind === 'explore') {
        publish('repeat', describeDot(next.display))
      } else {
        publish('view', a === 'one' ? 'One group at a time.' : 'Showing both groups.')
      }
      return
    }
    if (a === 'begin') {
      session.start()
      publish()
      return
    }
    if (a === 'leave') {
      session.leaveComparison()
      publish('', 'Free choice. Your layout stays.')
      return
    }
    if (a === 'next') {
      session.next()
      if (count < 8) count++
      publish()
      return
    }
    if (a === 'skip' || a === 'yesSkip') {
      if (a === 'skip' && v.phase === 'question' && 'pending' in v && v.pending) {
        menu = 'skip'
        publish()
        return
      }
      session.skip()
      skipped = true
      menu = null
      publish()
      return
    }
    if (a === 'show') {
      menu = null
      publish()
      return
    }
    if (a === 'changePref') {
      menu = 'edit'
      publish()
      return
    }
    if (a.startsWith('pref')) {
      session.prefer(preferences[Number(a.at(-1))]!)
      menu = 'hand'
      publish()
      return
    }
    if (a === 'again') {
      session.followUp()
      publish()
      return
    }
    if (a === 'once0' || a === 'once1') {
      session.chooseOnce(a === 'once0' ? 'Usual' : 'More space')
      publish()
      return
    }
    if (a.startsWith('aid')) {
      const row = current.report?.rows.find((r) => r.id === a.slice(3))
      if (row?.status !== 'answered') return
      session.assistance(row.id, !row.assisted)
      publish(a, row.assisted ? 'Answer help removed.' : 'Answer help marked.')
      return
    }
    if (!('display' in v)) return
    const retained = v.pending ? ' ' + v.pending + ' still selected.' : ''
    switch (a) {
      case 'space': {
        const layout = flip(v.access.layout)
        session.setAccess({ layout })
        publish(a, (layout === 'Usual' ? 'Usual spacing.' : 'More space.') + retained)
        break
      }
      case 'pickA':
      case 'pickB': {
        const side = a.at(-1) as Side
        session.select(side)
        publish(a, side + ' selected. You can change it.')
        break
      }
      case 'undo':
        session.select(null)
        publish('pick' + v.pending, 'Choice cleared.')
        break
      case 'send':
        if (session.confirm()) {
          skipped = false
          publish('', v.phase === 'practice' ? 'Practice complete.' : '')
        }
        break
      case 'lookA':
      case 'lookB': {
        const side = a.at(-1) as Side
        session.group(side)
        const next = session.view()
        const message =
          'display' in next && next.display.kind === 'explore'
            ? describeDot(next.display)
            : 'Group ' + side + '.'
        publish(a, message + retained)
        break
      }
      case 'prev':
      case 'dot':
      case 'repeat': {
        if (a !== 'repeat') session.moveDot(a === 'dot' ? 1 : -1)
        const next = session.view()
        if (!('display' in next) || next.display.kind !== 'explore') return
        const d = next.display
        const boundary = (a === 'prev' && d.atStart) || (a === 'dot' && d.atEnd)
        publish(boundary ? 'repeat' : a, describeDot(d))
      }
    }
  }
  return {
    read: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    dispatch,
    configure,
    pause,
    discard,
  }
}
export const store = createStore()

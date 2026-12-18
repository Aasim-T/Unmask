import { StrictMode, useEffect, useState, useLayoutEffect, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { Frame, Icon } from './ui'
import { store, type State } from './store'
import { useAccess } from './access'
import { Setup, Header } from './Setup'
import { Review } from './Review'
import { Question } from './Question'
import { Panels } from './Panels'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/components.css'
import './styles/app.css'

function description({ menu, view }: State) {
  if (menu === 'help')
    return 'This message stays on the device. Asking for help does not change the record.'
  if (menu === 'view')
    return 'Looking at a group and choosing it are separate actions. Your selection stays.'
  if (menu === 'hand') return 'Review opens here on the same device. No password is required.'
  if (menu === 'edit' || view?.phase === 'preference')
    return 'Either and Decide later leave the next choice open.'
  if (menu) return ''
  switch (view?.phase) {
    case 'practice':
      return 'Practice answers stay out of the review.'
    case 'followUp':
      return 'This extra question is unscored.'
    case 'review':
      return 'Clear the session before another learner starts.'
    case 'paused':
      return 'Resuming never submits an answer.'
    default:
      return ''
  }
}
function useOffline() {
  const portable = location.protocol === 'file:'
  const [status, setStatus] = useState(portable ? 'Offline copy' : 'Checking offline availability')
  useEffect(() => {
    if (portable) return
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      setStatus('Online only')
      return
    }
    let active = true
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        if (active) setStatus('Offline ready')
      })
      .catch(() => {
        if (active) setStatus('Offline unavailable')
      })
    return () => {
      active = false
    }
  }, [portable])
  return status
}
import { Garden } from './garden/Garden'
import { useScanning } from './garden/support'
import './garden/garden.css'
import { Investigation } from './investigation/Investigation'
function App() {
  const [dots, show] = useState(false)
  const [investigating, setInvestigating] = useState(
    () => location.hash === '#investigate' || document.documentElement.hasAttribute('data-investigation'),
  )
  const offline = useOffline()
  if (investigating)
    return <Investigation offline={offline} exit={() => setInvestigating(false)} />
  if (dots)
    return (
      <Comparison
        status={offline}
        home={() => {
          store.discard()
          show(false)
        }}
      />
    )
  return <Garden offline={offline} compare={() => show(true)} />
}
function Comparison({ home, status }: { home: () => void; status: string }) {
  const frame = useSyncExternalStore(store.subscribe, store.read)
  const { view, menu, settings, report, failed } = frame
  const screen = failed
    ? 'panel'
    : !view
      ? 'setup'
      : report
        ? 'review'
        : !menu && 'display' in view
          ? 'task'
          : 'panel'
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = settings.access.theme
    document.body.dataset.screen = screen
    document.body.classList.toggle('quiet', settings.quiet)
  }, [screen, settings])
  useScanning(settings.access.input === 'switch' ? settings.ms : 0, screen, screen === 'setup')
  useAccess(frame)

  return (
    <Frame.Provider value={frame}>
      <Header task={screen === 'task'} home={home} />
      <main>
        <div id="scan" />
        <div id="app">
          {screen === 'setup' ? (
            <Setup />
          ) : screen === 'task' ? (
            <Question />
          ) : screen === 'review' ? (
            <Review />
          ) : (
            <Panels />
          )}
        </div>
        <div id="say" role="status" aria-atomic="true">
          {frame.message && <span key={frame.revision}>{frame.message}</span>}
        </div>
      </main>
      <footer id="note">
        {screen === 'setup' ? (
          <>
            <Icon name="shield" />
            <span>Answers stay in this tab. Refreshing or closing clears the session.</span>
            <strong>{status}</strong>
          </>
        ) : (
          description(frame)
        )}
      </footer>
    </Frame.Provider>
  )
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

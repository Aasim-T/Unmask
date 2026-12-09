import { useLayoutEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { SwitchScan } from '../engine'
import { store, type State } from './store'

function button(id: string) {
  return document.querySelector<HTMLButtonElement>('button[data-a="' + id + '"]')
}

// Keep a held switch latched across new menus. A new scan begins only after release.
function createScanner(ms: number) {
  const scan = new SwitchScan(['pause'], ms)
  let timeout: number | undefined,
    held = false,
    active = true
  function paint() {
    if (!active) return
    window.clearTimeout(timeout)
    document.querySelector('button.scan')?.classList.remove('scan')
    const snap = scan.snapshot()
    const info = document.getElementById('scan')
    if (!info) return
    info.textContent =
      snap.state === 'paused'
        ? 'Press Space to resume.'
        : snap.state === 'waiting'
          ? 'Press Space to start scanning.'
          : 'Space selects the outlined action. Escape pauses.'
    if (!snap.highlight) return
    const el = button(snap.highlight)
    if (el) {
      el.classList.add('scan')
      el.scrollIntoView({ block: 'nearest' })
    }
    if (!held)
      timeout = window.setTimeout(() => {
        scan.tick(snap.token)
        paint()
      }, snap.ms)
  }
  function down(e: KeyboardEvent) {
    if (e.code !== 'Space' && e.key !== ' ') return
    e.preventDefault()
    if (held || e.repeat || document.hidden) return
    held = true
    const action = scan.press()
    if (action.type === 'resume') button('resume')?.click()
    else if (action.type === 'action') button(action.id)?.click()
    paint()
  }
  function up(e: KeyboardEvent) {
    if (e.code !== 'Space' && e.key !== ' ') return
    e.preventDefault()
    held = false
    scan.release()
    paint()
  }
  function blur() {
    held = false
    scan.blur()
    paint()
  }
  function update(paused: boolean) {
    if (paused) scan.pause()
    else {
      // A touch on Resume may have returned from pause without a physical key press.
      if (scan.snapshot().state === 'paused') {
        scan.press()
        scan.release()
      }
      const ids = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#app button[data-a]'),
        (b) => b.dataset.a!,
      )
      const cycle = ids.filter((id) => id !== 'pause')
      cycle.splice(2, 0, 'pause')
      scan.actions(cycle)
    }
    paint()
  }
  function visibility() {
    if (document.hidden) blur()
  }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', visibility)
  function dispose() {
    active = false
    window.clearTimeout(timeout)
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', blur)
    document.removeEventListener('visibilitychange', visibility)
    document.querySelector('button.scan')?.classList.remove('scan')
    const info = document.getElementById('scan')
    if (info) info.textContent = ''
  }
  return { update, dispose }
}

export function useAccess(frame: State) {
  const scanner = useRef<ReturnType<typeof createScanner> | null>(null)
  const scanning = !!frame.view && frame.settings.access.input === 'switch'
  const ms = frame.settings.ms
  useLayoutEffect(() => {
    if (!scanning) return
    scanner.current = createScanner(ms)
    return () => {
      scanner.current?.dispose()
      scanner.current = null
    }
  }, [scanning, ms])
  useLayoutEffect(() => {
    if (frame.focus !== 'keep') {
      const target =
        (frame.focus && button(frame.focus)) || document.querySelector<HTMLElement>('h1')
      target?.focus({ preventScroll: true })
      if (target?.tagName === 'H1') window.scrollTo(0, 0)
      else target?.scrollIntoView({ block: 'nearest' })
    }
    scanner.current?.update(frame.view?.phase === 'paused')
  }, [frame])
}

function pause() {
  const target = document.activeElement as HTMLElement | null
  store.pause(target?.dataset.a)
}
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !e.repeat) pause()
  if (e.repeat && (e.key === 'Enter' || e.key === ' ') && store.read().view) e.preventDefault()
})
window.addEventListener('pagehide', () => flushSync(store.discard))
window.addEventListener('pageshow', (e) => {
  if (e.persisted) flushSync(store.discard)
})

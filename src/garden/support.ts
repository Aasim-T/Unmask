import { useLayoutEffect, useRef } from 'react'
export function useScanning(ms: number, route: string, active: boolean) {
  const held = useRef(false)
  useLayoutEffect(() => {
    if (!ms || !active) return
    let current: HTMLButtonElement | undefined,
      timer: number,
      ticks = 0
    const stop = () => {
      clearTimeout(timer)
      current?.classList.remove('scan')
      current = undefined
      ticks = 0
    }
    function step() {
      const items = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          '.garden button:not(:disabled),[data-screen=setup] button:not(:disabled)',
        ),
      ).filter(
        (e) => e.offsetWidth && !e.closest('[inert]') && e.getAttribute('aria-disabled') !== 'true',
      )
      if (!items.length || ticks++ >= items.length * 3) {
        stop()
        return
      }
      {
        const best = items.some((e) => e.dataset.first === 'yes')
          ? items.findIndex((e) => e.dataset.first === 'yes')
          : items.findIndex(
              (el) =>
                ['start', 'take', 'Red', 'next', 'done', 'right', 'resume', 'checkReady'].includes(
                  el.dataset.g ?? '',
                ) ||
                (el.matches('[data-g^=plot],[data-g^=bud]') &&
                  el.getAttribute('aria-pressed') !== 'true') ||
                el.dataset.first === 'yes' ||
                el.dataset.a === 'free',
            )
        if (best > 0) items.push(...items.splice(0, best))
      }
      const last = current ? items.indexOf(current) : -1
      current?.classList.remove('scan')
      current = items[(last + 1) % items.length]!
      current.classList.add('scan')
      current.focus({ preventScroll: true })
      current.scrollIntoView({ block: 'nearest' })
      if (!held.current) timer = window.setTimeout(step, ms)
    }
    function press(e: KeyboardEvent) {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
        stop()
        return
      }
      if (e.code !== 'Space' && e.key !== ' ') return
      e.preventDefault()
      if (e.repeat || held.current || document.hidden) return
      held.current = true
      if (!current) {
        step()
        return
      }
      const el = current
      stop()
      el.click()
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        held.current = false
        if (current) {
          clearTimeout(timer)
          timer = window.setTimeout(step, ms)
        }
      }
    }
    const blur = () => {
      held.current = false
      stop()
    }
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    document.addEventListener('pointerdown', stop)
    return () => {
      blur()
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      document.removeEventListener('pointerdown', stop)
    }
  }, [ms, active, route])
}
let audio: AudioContext | undefined
function bell(n: number) {
  if (!audio) return
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime
  osc.frequency.value = 330 * 2 ** (n / 12)
  gain.gain.setValueAtTime(0.001, t)
  gain.gain.exponentialRampToValueAtTime(0.092, t + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36)
  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start()
  osc.stop(t + 0.4)
}
export function tone(n: number) {
  try {
    if (typeof AudioContext === 'undefined') return false
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
    bell(n)
    return true
  } catch {
    return false
  }
}

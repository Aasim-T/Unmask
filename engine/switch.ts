/** A headless scanner. The host supplies ticks and acts only on an explicit activation. */
export class SwitchScan {
  #actions: string[] = []
  #interval = 3000
  #state: 'waiting' | 'running' | 'paused' = 'waiting'
  #index = 0
  #held = false
  #ticks = 0
  #token = 0
  constructor(actions: string[], ms = 3000) {
    this.setInterval(ms)
    this.actions(actions)
  }
  setInterval(ms: number) {
    if (!Number.isFinite(ms) || ms <= 0) throw new Error('Use a positive scan interval')
    this.#interval = ms
    this.#token++
  }
  actions(names: string[]) {
    if (
      !names.includes('pause') ||
      names.some((n) => typeof n !== 'string' || !n.trim()) ||
      new Set(names).size !== names.length
    )
      throw new Error('Provide distinct action IDs and include pause')
    this.#actions = [...names]
    this.#ticks = this.#index = 0
    this.#token++
  }
  snapshot() {
    return {
      state: this.#state,
      highlight: this.#state === 'running' ? this.#actions[this.#index]! : null,
      ms: this.#interval,
      token: this.#token,
    }
  }
  /** Schedule a new timeout from each fresh snapshot. Old callbacks cannot advance a new screen. */
  tick(token: number) {
    if (this.#state !== 'running' || token !== this.#token || this.#held) return
    this.#token++
    this.#index = (this.#index + 1) % this.#actions.length
    if (++this.#ticks >= 3 * this.#actions.length) {
      this.#state = 'waiting'
      this.#ticks = 0
    }
  }
  pause() {
    this.#state = 'paused'
    this.#token++
  }
  blur() {
    this.pause()
    this.#held = false
  }
  release() {
    if (this.#held) {
      this.#held = false
      this.#token++
    }
  }
  press(repeat = false): { type: 'start' | 'resume' | 'ignore' } | { type: 'action'; id: string } {
    if (repeat || this.#held) return { type: 'ignore' }
    this.#held = true
    this.#token++
    this.#ticks = 0
    if (this.#state !== 'running') {
      const type = this.#state === 'paused' ? 'resume' : 'start'
      this.#state = 'running'
      return { type }
    }
    const id = this.#actions[this.#index]!
    if (id === 'pause') this.pause()
    return { type: 'action', id }
  }
}

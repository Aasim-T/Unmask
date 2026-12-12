import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as T from 'three'
import { Check, Music2, Pause, RotateCcw, Square, Undo2 } from 'lucide-react'
import { software } from './software'
import { tone } from './support'
import './bloom.css'

const flowers = [
  [0xff6689, 0xe33162],
  [0xffb120, 0xe97814],
  [0xa398ff, 0x7b56dc],
  [0xfff9e7, 0xf4dfa0],
  [0xfb7846, 0xdd3c1f],
  [0x68c2fd, 0x376cca],
] as const
const notes = [0, 2, 4, 7, 9, 12] as const
const slots = flowers.map((_, i) => i)

// Only an orb mesh, shared between every petal, leaf, eye and wing.
function makeToys() {
  const orb = new T.SphereGeometry(1, 14, 10)
  const paint = new Map<number, T.MeshStandardMaterial>()
  function shape(
    parent: T.Group,
    shade: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry = rx,
    rz = rx,
    angle = 0,
  ) {
    if (!paint.has(shade))
      paint.set(shade, new T.MeshStandardMaterial({ color: shade, roughness: 0.76 }))
    const m = new T.Mesh(orb, paint.get(shade))
    m.position.set(x, y, z)
    m.scale.set(rx, ry, rz)
    m.rotation.z = angle
    parent.add(m)
    return m
  }
  const plants = flowers.map(([bright, deep], index) => {
    const model = new T.Group()
    const lean = index % 2 === 0 ? 1 : -1
    shape(model, 0x27814a, 0, -0.255, -0.04, 0.031, 0.392, 0.03, -lean * 0.065)
    shape(model, 0x3eaa4a, -0.154, -0.409, 0.014, 0.194, 0.074, 0.066, -0.55)
    shape(model, 0x81c932, 0.132, -0.354, 0.025, 0.16, 0.073, 0.062, 0.65)
    shape(model, 0xa7582b, 0, -0.65, -0.04, 0.3, 0.084, 0.151)
    shape(model, 0xe18f44, -0.035, -0.628, 0.055, 0.218, 0.052, 0.088)
    const petals = Array.from({ length: 8 }, (_, k) =>
      shape(model, k % 2 ? bright : deep, 0, 0, 0, 1),
    )
    const face = shape(model, 0xffbc24, 0, 0, 0, 1)
    const eyes = [-1, 1].map((side) =>
      shape(model, 0x552c1c, 0.068 * side, 0, 0.233, 0.022, 0.036, 0.024),
    )
    const blush = [-1, 1].map((side) =>
      shape(model, 0xff7960, 0.106 * side, 0, 0.22, 0.035, 0.022, 0.021),
    )
    return {
      model,
      pose(open: number) {
        const y = 0.06 + open * 0.132
        const x = lean * 0.022
        petals.forEach((m, k) => {
          const a = (k * Math.PI) / 4 + lean * (1 - open) * 0.55
          const r = 0.114 + 0.196 * open
          m.position.set(x + Math.sin(a) * r, y + Math.cos(a) * r, 0.03 + (k % 2) * 0.028)
          m.rotation.set((1 - open) * 0.88, 0, -a, 'ZXY')
          m.scale.set(0.083 + open * 0.06, 0.161 + 0.072 * open, 0.102)
        })
        face.position.set(x, y, 0.136)
        face.scale.set(0.091 + 0.119 * open, 0.092 + 0.1 * open, 0.108)
        ;[...eyes, ...blush].forEach((m, i) => {
          m.position.y = y + (i < 2 ? 0.024 : -0.026)
          m.visible = open > 0.75
          // The software renderer projects every mesh, so hide features inside the head too.
          m.position.z = open > 0.75 ? (i < 2 ? 0.235 : 0.224) : 0.001
        })
      },
    }
  })
  const bee = new T.Group()
  shape(bee, 0xffb72d, 0, 0, 0, 0.535, 0.422, 0.422)
  for (const x of [0.045, 0.293]) {
    const r = x < 0.1 ? 0.426 : 0.365
    shape(bee, 0x492a25, x, 0, 0, 0.116, r, r)
  }
  shape(bee, 0x392221, -0.33, 0.038, 0.339, 0.06, 0.073, 0.047)
  shape(bee, 0xf8725a, -0.215, -0.069, 0.39, 0.071, 0.038, 0.021)
  const wings = [-1, 1].map((k) =>
    shape(bee, 0xfffdf0, 0.1, 0.47, k * 0.11, 0.14, 0.282, 0.108, k * 0.32 - 0.18),
  )
  return {
    plants,
    bee,
    wings,
    dispose() {
      orb.dispose()
      paint.forEach((m) => m.dispose())
    },
  }
}

type Pose = { picked: number[]; target: number; still: boolean }
function Orchard({ picked, target, still }: Pose) {
  const ref = useRef<HTMLDivElement>(null)
  const update = useRef<((state: Pose) => void) | null>(null)
  useLayoutEffect(() => {
    const layer = ref.current!,
      plot = layer.parentElement!
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(0, 1, 1, 0, 1, 2500)
    camera.position.z = 1100
    const toys = makeToys(),
      sun = new T.DirectionalLight(0xfff3de, 2.44)
    sun.position.set(-4, 7, 6)
    scene.add(new T.HemisphereLight(0xffffff, 0xffdfcc, 1.85), sun, toys.bee)
    toys.plants.forEach((p) => scene.add(p.model))
    let gl: T.WebGLRenderer | undefined,
      ctx: CanvasRenderingContext2D | null = null
    const raster = software()
    let canvas = document.createElement('canvas'),
      frame = 0,
      w = 1,
      h = 1,
      begin = -1000
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const point = new T.Vector3(),
      start = new T.Vector3(),
      end = new T.Vector3()
    const centers = slots.map(() => new T.Vector3())
    let radius = 1,
      previous = slots.map(() => 0),
      progress = previous.slice()
    let state: Pose = { picked: [], target: -1, still: true }
    function softwareMode() {
      canvas = document.createElement('canvas')
      layer.replaceChildren(canvas)
      ctx = canvas.getContext('2d')
      layer.dataset.renderer = 'three-cpu'
    }
    function lost(e: Event) {
      e.preventDefault()
      gl?.dispose()
      gl = undefined
      softwareMode()
      resize()
    }
    try {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
      if (!context) throw Error()
      gl = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
      canvas.addEventListener('webglcontextlost', lost)
      layer.replaceChildren(canvas)
      layer.dataset.renderer = 'webgl'
    } catch {
      softwareMode()
    }
    const fixed = () => motion.matches || state.still
    function aim() {
      const to = centers[state.target]
      if (!to) end.set(w * 0.5, h - radius * 0.46, 120)
      else end.set(to.x + radius * 0.413, to.y + radius * 0.761, 120)
    }
    function draw(now: number) {
      const phase = fixed() ? 1 : T.MathUtils.clamp((now - begin) / 600, 0, 1)
      const flight = T.MathUtils.smoothstep(phase, 0, 0.73)
      const lift = Math.sin(Math.PI * flight)
      ctx?.clearRect(0, 0, w, h)
      toys.plants.forEach((p, i) => {
        const open = state.picked.includes(i) ? 1 : 0
        const t = T.MathUtils.smoothstep(phase, open ? 0.42 : 0, 1)
        const blooming = open !== previous[i]
        const k = T.MathUtils.lerp(previous[i]!, open, t)
        progress[i] = k
        p.pose(k)
        p.model.position.copy(centers[i]!)
        p.model.scale.setScalar(radius)
        p.model.rotation.z = blooming ? 0.1 * Math.sin(t * Math.PI * 2) : 0
        p.model.rotation.y = blooming ? 0.48 * Math.sin(t * Math.PI) : 0
        if (ctx) raster(ctx, p.model, p.model.position.x, h - p.model.position.y, radius * 1.88)
      })
      point.lerpVectors(start, end, flight)
      point.y += lift * radius * 0.37
      const bee = toys.bee
      bee.position.copy(point)
      const scale = radius * (0.614 + lift * 0.087)
      bee.scale.setScalar(scale)
      bee.rotation.set(-0.04, 0.28, 0.15 - lift * 0.16)
      toys.wings.forEach(
        (m, i) => (m.rotation.x = (i ? 1 : -1) * (0.35 + lift * 0.66 * Math.sin(phase * 53))),
      )
      if (ctx) raster(ctx, bee, point.x, h - point.y, scale * 1.87)
      gl?.render(scene, camera)
      if (phase < 1 && !document.hidden) frame = requestAnimationFrame(draw)
    }
    function resize() {
      const rect = plot.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      w = rect.width
      h = rect.height
      camera.right = w
      camera.top = h
      camera.updateProjectionMatrix()
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      if (gl) {
        gl.setPixelRatio(ratio)
        gl.setSize(w, h, false)
      } else {
        canvas.width = w * ratio
        canvas.height = h * ratio
        ctx?.setTransform(ratio, 0, 0, ratio, 0, 0)
      }
      plot.querySelectorAll<HTMLElement>('.flower-stage').forEach((cell, i) => {
        const b = cell.getBoundingClientRect()
        radius = Math.min(b.width * 0.69, b.height * 0.52)
        centers[i]!.set(
          b.left - rect.left + b.width * 0.5,
          h - b.top + rect.top - b.height * 0.575,
          0,
        )
      })
      aim()
      start.copy(end)
      previous = progress.slice()
      begin = -1000
      cancelAnimationFrame(frame)
      draw(performance.now())
    }
    update.current = (next: Pose) => {
      previous = progress.slice()
      start.copy(point)
      state = next
      aim()
      begin = performance.now()
      cancelAnimationFrame(frame)
      draw(begin)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(plot)
    motion.addEventListener('change', resize)
    document.addEventListener('visibilitychange', resize)
    resize()
    return () => {
      update.current = null
      ro.disconnect()
      cancelAnimationFrame(frame)
      motion.removeEventListener('change', resize)
      document.removeEventListener('visibilitychange', resize)
      canvas.removeEventListener('webglcontextlost', lost)
      toys.dispose()
      gl?.dispose()
      gl?.forceContextLoss()
      layer.replaceChildren()
    }
  }, [])
  useLayoutEffect(() => update.current?.({ picked, target, still }), [picked, target, still])
  return <div aria-hidden="true" className="bloom-layer" ref={ref} />
}

type Props = {
  quiet: boolean
  still: boolean
  onHome: () => void
  paused?: boolean
  onPause?: () => void
}
export default function Bloom({ quiet, still, onHome, paused = false, onPause }: Props) {
  const [picked, select] = useState<number[]>([])
  const [target, land] = useState(-1)
  const [step, play] = useState(-1)
  const [notice, say] = useState('')
  const [calm, reduce] = useState(false)
  const timer = useRef(0)
  const simple = quiet || calm
  const n = picked.length
  const current = step < 0 ? target : (picked[step] ?? target)
  function stop() {
    window.clearInterval(timer.current)
    play(-1)
  }
  useEffect(() => {
    const interrupt = () => {
      window.clearInterval(timer.current)
      play(-1)
      say('')
    }
    window.addEventListener('blur', interrupt)
    document.addEventListener('visibilitychange', interrupt)
    return () => {
      clearInterval(timer.current)
      window.removeEventListener('blur', interrupt)
      document.removeEventListener('visibilitychange', interrupt)
    }
  }, [])
  useEffect(() => {
    if (paused) {
      stop()
      say('Choose another flower or replay your tune.')
    }
  }, [paused])
  function visit(i: number) {
    stop()
    land(i)
    if (picked.includes(i)) {
      say('Flower ' + (i + 1) + ' is already open.')
      return
    }
    select([...picked, i])
    say(
      n === flowers.length - 1 ? 'The whole garden is in bloom!' : 'Flower ' + (i + 1) + ' opened.',
    )
  }
  function undo() {
    stop()
    const next = picked.slice(0, -1)
    select(next)
    land(next.at(-1) ?? -1)
    say('Last flower closed.')
  }
  function listen() {
    if (step >= 0) {
      stop()
      say('Tune stopped.')
      return
    }
    let i = 0
    const next = () => {
      if (i >= picked.length) {
        stop()
        say('Your tune is complete.')
        return
      }
      play(i)
      const id = picked[i++]!
      say(tone(notes[id]!) ? 'Playing your flower order.' : 'Follow the numbers in order.')
    }
    next()
    timer.current = window.setInterval(next, 840)
  }
  return (
    <section
      className={'panel bloom-game' + (simple ? ' bloom-simple' : '')}
      aria-labelledby="bloom-title"
    >
      <h1 id="bloom-title" tabIndex={-1}>
        Bee garden
      </h1>
      <p>
        {simple
          ? 'Choose numbers in any order. Each number adds a note to your tune.'
          : 'Pick flowers in any order. Each flower adds a note to your tune.'}
      </p>
      <div className="bloom-progress" role="status" aria-atomic="true">
        <b>
          {n} of {flowers.length} open
        </b>
        <span>{step >= 0 ? 'Note ' + (step + 1) + ' · Flower ' + (current + 1) : notice}</span>
      </div>
      <div className="bloom-plot">
        {flowers.map((_, i) => {
          const open = picked.includes(i)
          return (
            <button
              key={i}
              className={'bloom-bud' + (current === i ? ' landed' : '')}
              data-g={i ? 'bud' + i : 'plot0'}
              aria-label={'Flower ' + (i + 1) + (open ? ', open' : ', closed')}
              aria-pressed={open}
              onClick={() => visit(i)}
            >
              {!simple && <span aria-hidden="true" className="flower-stage" />}
              <span className="bloom-label">
                {open && <Check aria-hidden="true" />}
                {i + 1}
              </span>
            </button>
          )
        })}
        {!simple && <Orchard picked={picked} target={current} still={still || paused} />}
      </div>
      <div className="bloom-score" role="group" aria-label="Your flower order">
        {slots.map((i) => (
          <span key={i} className={step === i ? 'playing' : ''}>
            {picked[i] === undefined ? '·' : picked[i]! + 1}
          </span>
        ))}
      </div>
      <div className="rack">
        <button disabled={!n} onClick={undo}>
          <Undo2 />
          Undo
        </button>
        <button disabled={!n} className="start" onClick={listen}>
          {step < 0 ? (
            <>
              <Music2 />
              Play my tune
            </>
          ) : (
            <>
              <Square />
              Stop tune
            </>
          )}
        </button>
        {n === flowers.length && (
          <button
            onClick={() => {
              stop()
              select([])
              land(-1)
              say('Ready for a new tune.')
            }}
          >
            <RotateCcw />
            Start again
          </button>
        )}
      </div>
      <div className="rack">
        {!quiet && (
          <button aria-pressed={calm} onClick={() => reduce(!calm)}>
            Numbers only
          </button>
        )}
        {onPause && (
          <button
            onClick={() => {
              stop()
              onPause()
            }}
          >
            <Pause />
            Pause
          </button>
        )}
        <button
          onClick={() => {
            stop()
            onHome()
          }}
        >
          Back to garden
        </button>
      </div>
    </section>
  )
}

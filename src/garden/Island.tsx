import * as T from 'three'
import { useLayoutEffect, useState, useRef } from 'react'
import { RotateCcw, RotateCw, Check, Search, House, Rotate3D } from 'lucide-react'
import rows from './map.json'
import { software } from './software'
import './island.css'
type Entry = [string, string, number[], unknown[]]
const tau = Math.PI * 2
const locations = [
  [-1.48, 2.1],
  [2.25, 1.64],
  [-0.2, -2.33],
] as const
const names = [
  'Path',
  'Mushrooms',
  'Fence',
  'Back of fence',
  'Hilltop',
  'Back of tree',
  'Apple tree',
  'Basket',
]
function createIsland() {
  const root = new T.Group(),
    mats = new Map<string, T.MeshStandardMaterial>()
  const sphere = new T.SphereGeometry(1, 14, 10),
    round = new T.SphereGeometry(1, 24, 18),
    tiny = new T.SphereGeometry(1, 8, 6)
  function mesh(color: string, geo: T.BufferGeometry) {
    if (!mats.has(color))
      mats.set(color, new T.MeshStandardMaterial({ color: parseInt(color, 16), roughness: 0.8 }))
    const m = new T.Mesh(geo, mats.get(color))
    root.add(m)
    return m
  }
  const base = new T.Matrix4().makeRotationX(-Math.PI / 2)
  base.setPosition(0, -1.28, 0)
  for (const [kind, color, transform, args] of rows as unknown as Entry[]) {
    let geo: T.BufferGeometry
    const matrix = new T.Matrix4().fromArray(transform).transpose()
    if (kind === 'lathe') {
      const [profile, ratio] = args as [[number, number][], number]
      const line = new T.SplineCurve(profile.map(([z, r]) => new T.Vector2(r, z)))
      geo = new T.LatheGeometry(line.getPoints(29), 36).rotateX(Math.PI / 2).scale(1, ratio, 1)
    } else if (kind === 'box') geo = new T.BoxGeometry(...(args as [number, number, number]))
    else if (kind === 'path') {
      const [path, rad] = args as [[number, number, number][], number]
      geo = new T.TubeGeometry(
        new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))),
        18,
        rad,
        8,
        false,
      )
    } else if (kind === 'ring') geo = new T.TorusGeometry(args[0] as number, 0.087, 8, 30)
    else {
      const radius = matrix.getMaxScaleOnAxis()
      geo = radius > 0.68 ? round : radius > 0.18 ? sphere : tiny
    }
    const m = mesh(color, geo)
    m.matrixAutoUpdate = false
    m.matrix.multiplyMatrices(base, matrix)
  }
  function orb(c: string, x: number, y: number, z: number, w: number, h = w, d = w) {
    const m = mesh(c, sphere)
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  // Each chick is a group of meshes with a single projected, keyboard-operable hit area.
  const birds = locations.map(([x, z]) => {
    const dir = z > 0 ? 1 : -1
    const start = root.children.length
    orb('ffc627', x, -0.705, z, 0.34, 0.32, 0.327)
    orb('ffe43b', x, -0.37, z, 0.398, 0.384, 0.377)
    orb('ff7a14', x, -0.413, z + dir * 0.368, 0.101, 0.057, 0.099)
    for (const side of [-1, 1]) {
      orb('311e20', x + side * 0.161, -0.34, z + dir * 0.34, 0.038, 0.057, 0.038)
      orb('ff923c', x + side * 0.227, -0.438, z + dir * 0.3, 0.059, 0.028, 0.029)
      orb('ff8a0f', x + side * 0.14, -0.961, z + dir * 0.114, 0.118, 0.055, 0.148)
      orb('ffad12', x + side * 0.297, -0.681, z, 0.132, 0.157, 0.129)
    }
    orb('ffbd17', x - 0.041, 0.006, z, 0.06, 0.115, 0.061).rotation.z = 0.59
    orb('ffbd17', x + 0.05, -0.013, z, 0.06, 0.121, 0.061).rotation.z = -0.61
    return root.children.slice(start).map((m) => ({ m, y: m.position.y }))
  })
  return {
    root,
    birds,
    dispose() {
      new Set(root.children.map((c) => (c as T.Mesh).geometry)).forEach((g) => g.dispose())
      mats.forEach((m) => m.dispose())
    },
  }
}
function Terrain({
  angle,
  still,
  found,
  pick,
}: {
  angle: number
  still: boolean
  found: number[]
  pick: (i: number) => void
}) {
  const layer = useRef<HTMLDivElement>(null),
    refresh = useRef<(to: number, flags: number[], frozen: boolean) => void>(() => {})
  useLayoutEffect(() => {
    const mount = layer.current!,
      world = createIsland()
    const { root } = world
    const outputs = Array.from(
      mount.parentElement!.querySelectorAll<HTMLButtonElement>('.birdTarget'),
    )
    // Fit every orbit angle, including the ear closest to the back of the island.
    const span = 10.55,
      halfHeight = span / 1.36 / 2,
      center = 0.25
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-span / 2, span / 2, halfHeight, -halfHeight, 0.1, 40)
    const sight = new T.Raycaster(),
      pointer = new T.Vector2()
    camera.position.y = center
    camera.position.z = 20
    camera.updateMatrixWorld()
    const key = new T.DirectionalLight(0xffedc7, 2.02)
    key.position.set(-3, 6, 4)
    scene.add(root, key, new T.HemisphereLight(0xfff8f2, 0xffedcd, 1.99))
    const renderCPU = software(850)
    let canvas = document.createElement('canvas'),
      gl: T.WebGLRenderer | undefined,
      ctx: CanvasRenderingContext2D | null = null
    let current = angle,
      target = angle,
      flags = found,
      paused = still,
      frame = 0
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const fallback = () => {
      canvas = document.createElement('canvas')
      canvas.width = 850
      canvas.height = 625
      ctx = canvas.getContext('2d')
      mount.dataset.renderer = 'three-cpu'
      mount.replaceChildren(canvas)
    }
    function lost(e: Event) {
      e.preventDefault()
      gl?.dispose()
      gl = undefined
      fallback()
      draw()
    }
    try {
      const context = canvas.getContext('webgl2', { antialias: true, alpha: true })
      if (!context) throw Error('CPU mode')
      gl = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true })
      gl.setSize(1160, 854, false)
      mount.dataset.renderer = 'webgl'
      canvas.addEventListener('webglcontextlost', lost)
      mount.replaceChildren(canvas)
    } catch {
      fallback()
    }
    function draw() {
      root.rotation.set(0.35, current, 0, 'XYZ')
      world.birds.forEach((bird, i) =>
        bird.forEach(({ m, y }) => (m.position.y = y + (flags.includes(i) ? 0.13 : 0))),
      )
      root.updateMatrixWorld(true)
      outputs.forEach((el, i) => {
        // A side view can expose a chick behind the centre line. Test visibility
        // against the scene itself instead of guessing from its depth.
        const bird = world.birds[i]!
        const pos = new T.Vector3().setFromMatrixPosition(bird[1]!.m.matrixWorld).project(camera)
        sight.setFromCamera(pointer.set(pos.x, pos.y), camera)
        const first = sight.intersectObject(root, true)[0]?.object
        el.hidden = !bird.some((part) => part.m === first)
        el.style.left = 50 + pos.x * 50 + '%'
        el.style.top = 50 - pos.y * 50 + '%'
      })
      if (gl) gl.render(scene, camera)
      if (ctx) {
        ctx.clearRect(0, 0, 850, 625)
        root.scale.setScalar(850 / span)
        renderCPU(ctx, root, 425, 312.5 + (center * 850) / span, 850)
        root.scale.setScalar(1)
      }
    }
    refresh.current = (to, known, frozen) => {
      cancelAnimationFrame(frame)
      flags = known
      paused = frozen
      const from = current,
        begin = performance.now()
      target = to
      function animate(now: number) {
        const t =
          motion.matches || paused || from === target
            ? 1
            : T.MathUtils.clamp((now - begin) / 385, 0, 1)
        current = from + (target - from) * t * t * (3 - 2 * t)
        draw()
        if (t < 1) frame = requestAnimationFrame(animate)
      }
      animate(begin)
    }
    const sync = () => refresh.current(target, flags, paused)
    motion.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      motion.removeEventListener('change', sync)
      canvas.removeEventListener('webglcontextlost', lost)
      world.dispose()
      gl?.dispose()
      gl?.forceContextLoss()
      mount.replaceChildren()
    }
  }, [])
  useLayoutEffect(() => refresh.current(angle, found, still), [angle, found, still])
  return (
    <div className="modelView">
      <div className="modelLayer" aria-hidden="true" ref={layer} />
      {locations.map((_, i) => (
        <button
          key={i}
          data-g={'bird' + i}
          aria-label={'Chick ' + (i + 1) + (found.includes(i) ? ', found' : '')}
          className="birdTarget"
          aria-pressed={found.includes(i)}
          onClick={() => pick(i)}
        >
          {found.includes(i) ? <Check /> : null}
        </button>
      ))}
    </div>
  )
}
export default function Island({
  quiet,
  still,
  paused,
  home,
}: {
  quiet: boolean
  still: boolean
  paused: boolean
  home: () => void
}) {
  const [turn, spin] = useState(0),
    [found, mark] = useState<number[]>([]),
    [list, show] = useState(quiet)
  const start = useRef<number | null>(null)
  const dir = ((turn % 8) + 8) % 8
  const all = found.length === 3
  const move = (by: number) => spin((n) => n + by)
  function pick(i: number) {
    if (!found.includes(i)) mark([...found, i])
  }
  const hint = () => {
    const next = locations.findIndex((_, i) => !found.includes(i))
    const heading = [1, 7, 4][next]!
    move(((heading - dir + 12) % 8) - 4)
  }
  return (
    <section className="panel islandLab">
      <h1 tabIndex={-1}>Find the chicks</h1>
      <p>
        {list
          ? 'Choose each chick once.'
          : 'Turn the garden to see behind the tree. Tap each yellow chick you find.'}
      </p>
      <div className="trip" role="status">
        {all ? 'All three chicks are home!' : found.length + ' of 3 found'}
        {!list ? ' · ' + names[dir] : ''}
      </div>
      {list ? (
        <div className="rack controls">
          {locations.map((_, i) => (
            <button key={i} aria-pressed={found.includes(i)} onClick={() => pick(i)}>
              Chick {i + 1}
            </button>
          ))}
        </div>
      ) : (
        <div
          className="dragZone"
          onPointerDown={(e) => {
            if (!(e.target as Element).closest('button')) {
              e.currentTarget.setPointerCapture(e.pointerId)
              start.current = e.clientX
            }
          }}
          onPointerCancel={() => (start.current = null)}
          onPointerUp={(e) => {
            if (start.current !== null) {
              const dx = e.clientX - start.current
              start.current = null
              if (Math.abs(dx) > 20) move(Math.sign(dx))
            }
          }}
        >
          <Terrain angle={(turn * tau) / 8} still={still || paused} found={found} pick={pick} />
        </div>
      )}
      <div className="rack">
        {!list && (
          <>
            <button onClick={() => move(-1)} data-g="left">
              <RotateCcw />
              Turn left
            </button>
            <button onClick={() => move(1)} data-g="right">
              <RotateCw />
              Turn right
            </button>
          </>
        )}
        {all ? (
          <button
            className="start"
            onClick={() => {
              mark([])
              move(((12 - dir) % 8) - 4)
            }}
          >
            Again
          </button>
        ) : !list ? (
          <button data-g="find" className="solid" onClick={hint}>
            <Search />
            Find one
          </button>
        ) : null}
      </div>
      <div className="rack">
        <button onClick={() => show((v) => !v)}>
          <Rotate3D />
          {list ? '3D view' : 'List view'}
        </button>
        <button onClick={home}>
          <House />
          Garden home
        </button>
      </div>
    </section>
  )
}

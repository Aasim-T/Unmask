import { useLayoutEffect, useRef, useState } from 'react'
import { Rotate3D } from 'lucide-react'
import * as T from 'three'
import { software } from './software'
import './sprout.css'

// At this scale a tiny, demand-rendered depth buffer avoids allocating another
// GPU context while the main activity is visible on the same screen.
function plant(stage: number) {
  const toy = new T.Group()
  const sphere = new T.SphereGeometry(1, 14, 10)
  const pot = new T.LatheGeometry(
    [
      [0, -0.88],
      [0.405, -0.88],
      [0.45, -0.87],
      [0.485, -0.82],
      [0.545, -0.33],
      [0.51, -0.29],
      [0.45, -0.32],
      [0, -0.31],
    ].map(([x, y]) => new T.Vector2(x, y)),
    36,
  )
  const rim = new T.TorusGeometry(0.518, 0.076, 10, 32)
  const smile = new T.TorusGeometry(0.094, 0.021, 8, 14, Math.PI * 0.79)
  const colors = new Map<number, T.MeshStandardMaterial>()
  function bit(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    angle = 0,
    geometry: T.BufferGeometry = sphere,
  ) {
    if (!colors.has(color)) colors.set(color, new T.MeshStandardMaterial({ color }))
    const mesh = new T.Mesh(geometry, colors.get(color))
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    mesh.rotation.z = angle
    toy.add(mesh)
    return mesh
  }
  bit(0xffa13e, 0, 0, 0, 1, 1, 1, 0, pot)
  bit(0xffbd52, 0, -0.26, 0, 1, 1, 1, 0, rim).rotation.x = Math.PI / 2
  bit(0x834333, 0, -0.249, 0, 0.483, 0.064, 0.483)
  for (const sign of [-1, 1]) {
    bit(0x38231c, sign * 0.192, -0.5, 0.493, 0.042, 0.064, 0.034)
    bit(0xff704d, sign * 0.286, -0.581, 0.424, 0.074, 0.037, 0.032).rotation.y = sign * 0.56
  }
  bit(0x512a1c, 0, -0.549, 0.515, 1, 1, 1, Math.PI * 1.105, smile)

  // The curved back hides the little visitors until the learner turns the pot.
  for (let i = 0; i < stage; i++) {
    const angle = (i - (stage - 1) / 2) * 0.78
    const insect = (col: number, x: number, y: number, z: number, w: number, h = w, d = w) => {
      const m = bit(col, x, -0.561 + y, -0.517 - z, w, h, d)
      m.position.applyAxisAngle(new T.Vector3(0, 1, 0), angle)
      m.rotation.y = angle
    }
    insect(0x361e22, 0, 0.116, 0, 0.094, 0.084, 0.085)
    insect(0xee2929, 0, -0.035, 0.014, 0.15, 0.153, 0.106)
    insect(0x471b23, 0, -0.03, 0.114, 0.011, 0.117, 0.008)
    for (const side of [-1, 1]) {
      insect(0x251a21, 0.071 * side, -0.012, 0.107, 0.029)
      insect(0x251a21, 0.049 * side, -0.082, 0.106, 0.022)
      insect(0xfffadb, 0.04 * side, 0.143, 0.075, 0.016)
    }
  }
  const base = toy.children.length
  const end = stage === 1 ? 0.205 : stage === 2 ? 0.422 : 0.529
  bit(0x2d942b, 0, (end - 0.25) / 2, 0, 0.048, (end + 0.34) / 2, 0.047)
  for (const sign of [-1, 1]) {
    bit(
      sign > 0 ? 0x78c82a : 0x39ab4b,
      sign * 0.235,
      0.076 + 0.047 * sign,
      0,
      0.293,
      0.126,
      0.11,
      sign * 0.51,
    )
  }
  if (stage === 2) {
    bit(0x4ca627, 0, end - 0.088, 0, 0.148, 0.164, 0.143)
    bit(0xff7970, 0, end + 0.094, 0, 0.173, 0.217, 0.179)
    bit(0xffaca3, 0.045, end + 0.114, 0.101, 0.109, 0.187, 0.098, -0.34)
  } else if (stage === 3) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      bit(0xfffbdb, Math.cos(a) * 0.225, end + Math.sin(a) * 0.225, 0, 0.187, 0.109, 0.106, a)
    }
    bit(0xffb411, 0, end, 0.075, 0.188, 0.188, 0.151)
  }
  const growth = toy.children
    .slice(base)
    .map((mesh) => ({ mesh, s: mesh.scale.clone(), y: mesh.position.y }))
  return {
    toy,
    grow(k: number) {
      growth.forEach(({ mesh, s, y }) => {
        mesh.scale.copy(s).multiplyScalar(k)
        mesh.position.y = -0.223 + (y + 0.223) * k
      })
    },
    dispose() {
      for (const geo of [sphere, pot, rim, smile]) geo.dispose()
      colors.forEach((m) => m.dispose())
    },
  }
}

export default function Sprout({ stage, still }: { stage: number; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [reverse, flip] = useState(false)
  const direction = useRef(0)
  const size = useRef(0.13)
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const model = plant(stage),
      paint = software()
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const start = performance.now(),
      from = direction.current,
      initial = size.current
    const to = reverse ? Math.PI : 0
    let id = 0
    const draw = (now: number) => {
      const t = still || media.matches ? 1 : Math.min(1, (now - start) / 660)
      const eased = t * t * (3 - 2 * t)
      const k = 1 - (1 - initial) * (1 - t) ** 3
      direction.current = from + (to - from) * eased
      size.current = k
      model.toy.scale.setScalar(102)
      model.toy.rotation.set(0.155, direction.current, 0, 'XYZ')
      model.grow(k)
      ctx.clearRect(0, 0, 224, 224)
      paint(ctx, model.toy, 112, 111, 224)
      if (t < 1) id = requestAnimationFrame(draw)
    }
    const refresh = () => {
      cancelAnimationFrame(id)
      draw(performance.now())
    }
    media.addEventListener('change', refresh)
    draw(start)
    return () => {
      cancelAnimationFrame(id)
      media.removeEventListener('change', refresh)
      model.dispose()
    }
  }, [stage, reverse, still])
  const result = stage === 1 ? 'A sprout!' : stage === 2 ? 'A little bud!' : 'A daisy!'
  const guests = stage === 1 ? 'One ladybird!' : stage === 2 ? 'Two ladybirds!' : 'Three ladybirds!'
  return (
    <button type="button" data-g="sprout" className="garden-sprout" onClick={() => flip((b) => !b)}>
      <span className="sprout-clay">
        <canvas ref={ref} width="224" height="224" aria-hidden="true" />
      </span>
      <span className="sprout-label">
        <span aria-live="polite" aria-atomic="true">
          {reverse ? guests : result}
        </span>
        <span className="sprout-turn">
          <Rotate3D aria-hidden="true" />
          {reverse ? 'Turn it back' : 'Turn the pot'}
        </span>
      </span>
    </button>
  )
}

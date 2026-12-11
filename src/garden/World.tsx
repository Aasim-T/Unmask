import { useLayoutEffect, useRef } from 'react'
import * as T from 'three'
import { software } from './software'

function buildModels() {
  const sphere = new T.SphereGeometry(1, 20, 16)
  const root = new T.LatheGeometry(
    [
      [0, -0.81],
      [0.06, -0.8],
      [0.1, -0.75],
      [0.22, -0.36],
      [0.31, 0.01],
      [0.32, 0.15],
      [0.3, 0.23],
      [0.24, 0.29],
      [0.16, 0.314],
      [0, 0.32],
    ].map(([x, y]) => new T.Vector2(x, y)),
    32,
  )
  const colors = new Map<number, T.MeshStandardMaterial>()
  function add(
    o: T.Object3D,
    c: number,
    x: number,
    y: number,
    z: number,
    a: number,
    b = a,
    d = a,
    angle = 0,
    geo: T.BufferGeometry = sphere,
  ) {
    if (!colors.has(c)) colors.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.79 }))
    const m = new T.Mesh(geo, colors.get(c))
    m.scale.set(a, b, d)
    m.position.set(x, y, z)
    m.rotation.z = angle
    o.add(m)
    return m
  }
  function carrot() {
    const g = new T.Group()
    add(g, 0xff750b, 0, 0, 0, 1, 1, 1, 0, root)
    add(g, 0x4ea12b, -0.14, 0.48, 0, 0.103, 0.254, 0.09, 0.58)
    add(g, 0x61bf2e, 0.12, 0.49, 0.01, 0.105, 0.265, 0.084, -0.62)
    add(g, 0x89d42a, 0, 0.56, 0.04, 0.103, 0.29, 0.097, 0.032)
    add(g, 0xd8500d, -0.122, 0.13, 0.281, 0.108, 0.015, 0.022, 0.04).rotation.y = -0.4
    add(g, 0xdf520d, 0.1, -0.149, 0.237, 0.09, 0.014, 0.025, -0.035).rotation.y = 0.35
    add(g, 0xcb5108, -0.05, -0.445, 0.18, 0.066, 0.012, 0.017, 0).rotation.y = -0.25
    return g
  }
  function bee() {
    const g = new T.Group()
    add(g, 0xffb315, 0, 0, 0, 0.62, 0.49, 0.5)
    add(g, 0x512c1d, 0.06, 0, 0, 0.102, 0.495, 0.51)
    add(g, 0x512c1d, 0.36, 0, 0, 0.107, 0.416, 0.423)
    add(g, 0x352022, -0.395, 0.04, 0.398, 0.07, 0.094, 0.062)
    add(g, 0xff8563, -0.25, -0.086, 0.455, 0.089, 0.051, 0.036)
    for (const t of [-1, 1]) {
      const wing = add(g, 0xfff9ea, 0.02, 0.566, 0.139 * t, 0.139, 0.339, 0.164, t * 0.3 - 0.25)
      wing.name = 'wing' + t
    }
    return g
  }
  return {
    carrot,
    bee,
    dispose() {
      sphere.dispose()
      root.dispose()
      colors.forEach((m) => m.dispose())
    },
  }
}
type Actor = {
  obj: T.Group
  from: T.Vector3
  to: T.Vector3
  angle: number
  scale: number
  begin: number
}
/** Every item has an ordinary accessible button/slot. The camera follows those slots
 * at any viewport width and the object keeps its identity as it moves between them. */
export function World({
  kind,
  version,
  still,
}: {
  kind: 'bee' | 'carrot'
  version: string
  still: boolean
}) {
  const holder = useRef<HTMLDivElement>(null),
    measure = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    const mount = holder.current!,
      area = mount.parentElement!
    const sky = kind === 'bee',
      models = buildModels(),
      actors = new Map<string, Actor>()
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 3000)
    camera.position.z = 1200
    const key = new T.DirectionalLight(0xfff2d6, 2.28)
    key.position.set(-4, 7, 6)
    const rim = new T.DirectionalLight(0xfff5ca, 2.1)
    rim.position.set(4, 1, -3)
    scene.add(new T.HemisphereLight(0xfffcfb, 0xffdfc1, 1.86), key, rim)
    let gl: T.WebGLRenderer | undefined,
      ctx: CanvasRenderingContext2D | null = null
    let canvas = document.createElement('canvas'),
      frame = 0,
      width = 1,
      height = 1,
      disposed = false
    const raster = software()
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const start = performance.now()
    let pointer = 0
    function fallback() {
      canvas = document.createElement('canvas')
      mount.replaceChildren(canvas)
      ctx = canvas.getContext('2d')
      mount.dataset.renderer = 'three-cpu'
    }
    function lost(e: Event) {
      e.preventDefault()
      gl?.dispose()
      gl = undefined
      fallback()
      layout()
    }
    try {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
      if (!context) throw Error('Use projected artwork')
      gl = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
      mount.replaceChildren(canvas)
      mount.dataset.renderer = 'webgl'
      canvas.addEventListener('webglcontextlost', lost)
    } catch {
      fallback()
    }
    function draw(time: number) {
      if (disposed) return
      const fixed = still || media.matches,
        t = fixed ? 0 : (time - start) / 1000
      let running = false
      ctx?.clearRect(0, 0, width, height)
      for (const [id, a] of actors) {
        const p = fixed ? 1 : Math.min(1, Math.max(0, (time - a.begin) / 440)),
          q = Math.sin(p * Math.PI)
        const o = a.obj
        if (p < 1) running = true
        o.position.lerpVectors(a.from, a.to, p * p * (3 - 2 * p))
        o.position.y += q * Math.min(64, height * 0.14)
        o.position.z += q * 90
        let angle = a.angle,
          scale = a.scale * (1 + 0.21 * q)
        if (sky) {
          const ph = t * 1.75 + Number(id) * 3
          o.position.x += (Math.cos(ph * 0.6) * 0.43 + pointer * 0.45) * a.scale
          o.position.y += Math.sin(ph) * 0.23 * a.scale
          angle += Math.cos(ph) * 0.135
          const dir = id === '1' ? -1 : 1
          o.rotation.y = 0.3
          for (const k of [-1, 1])
            o.getObjectByName('wing' + k)!.rotation.x = k * (0.31 + Math.sin(13 * ph) * 0.24)
          scale *= dir
        } else {
          angle += q * 0.32
          o.rotation.y = q * 5.2
        }
        o.scale.set(scale, Math.abs(scale), Math.abs(scale))
        o.rotation.z = angle
        if (ctx) {
          const pt = o.position.clone().project(camera)
          const side = Math.abs(scale) * (sky ? 2.08 : 1.89)
          raster(ctx, o, (width * (1 + pt.x)) / 2, (height * (1 - pt.y)) / 2, side * 1.12)
        }
      }
      gl?.render(scene, camera)
      if (!fixed && (running || sky) && !document.hidden) {
        const tick = (now: number) => {
          if (disposed) return
          if (now - time < (sky ? 42 : 16)) frame = requestAnimationFrame(tick)
          else draw(now)
        }
        frame = requestAnimationFrame(tick)
      }
    }
    function layout() {
      const bounds = area.getBoundingClientRect()
      width = bounds.width
      height = bounds.height
      if (!width || !height || disposed) return
      camera.right = width
      camera.top = height
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const dpr = Math.min(devicePixelRatio, 2)
      if (gl) {
        gl.setPixelRatio(dpr)
        gl.setSize(width, height, false)
      } else {
        canvas.width = width * dpr
        canvas.height = height * dpr
        ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      const ids = new Set<string>()
      area.querySelectorAll<HTMLElement>('[data-prop]').forEach((el) => {
        const id = el.dataset.prop!,
          r = el.getBoundingClientRect()
        if (!r.width) return
        ids.add(id)
        const to = new T.Vector3(
          r.x - bounds.x + r.width / 2,
          height - r.y + bounds.y - r.height / 2,
          0,
        )
        const scale = Math.min(r.width, r.height) * (sky ? 0.69 : 0.557)
        const angle = +(el.dataset.tilt ?? '0')
        let a = actors.get(id)
        if (!a) {
          const obj = models[kind]()
          a = { obj, from: to.clone(), to, scale, begin: -10000, angle }
          actors.set(id, a)
          scene.add(obj)
        } else if (a.to.distanceTo(to) > 0.5) {
          a.from.copy(a.obj.position)
          a.to = to
          a.begin = performance.now()
        }
        a.scale = scale
        a.angle = angle
      })
      actors.forEach((a, id) => {
        if (!ids.has(id)) {
          scene.remove(a.obj)
          actors.delete(id)
        }
      })
      cancelAnimationFrame(frame)
      draw(performance.now())
    }
    const move = (e: PointerEvent) => {
      if (!media.matches && !still)
        pointer = (e.clientX - area.getBoundingClientRect().left) / width - 0.5
    }
    measure.current = layout
    const observer = new ResizeObserver(layout)
    observer.observe(area)
    area.addEventListener('pointermove', move)
    media.addEventListener('change', layout)
    document.addEventListener('visibilitychange', layout)
    layout()
    return () => {
      disposed = true
      observer.disconnect()
      area.removeEventListener('pointermove', move)
      document.removeEventListener('visibilitychange', layout)
      media.removeEventListener('change', layout)
      cancelAnimationFrame(frame)
      canvas.removeEventListener('webglcontextlost', lost)
      models.dispose()
      gl?.dispose()
      gl?.forceContextLoss()
      mount.replaceChildren()
    }
  }, [kind, still])
  useLayoutEffect(() => {
    measure.current()
  }, [version])
  return <div ref={holder} className="world" aria-hidden="true" />
}

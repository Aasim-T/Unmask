import { BufferGeometry, Group, Matrix3, Mesh, MeshStandardMaterial, Vector3 } from 'three'

// A small CPU depth buffer for devices where a WebGL2 context is unavailable.
// Rasterize only the square under each toy, never the entire game surface.
// Orthographic projection keeps screen-space interpolation affine.
export function software(maxSize = 224) {
  const temp = document.createElement('canvas')
  const output = temp.getContext('2d')!
  const pt = new Vector3(),
    normals = new Matrix3(),
    light = new Vector3(-4, 7, 6).normalize()
  const rim = new Vector3(4, 1, -3).normalize()
  const vertices = new Float32Array(8192)
  let depth = new Float32Array(0)
  return function paint(
    dest: CanvasRenderingContext2D,
    obj: Group,
    x: number,
    y: number,
    side: number,
  ) {
    const size = Math.min(maxSize, Math.ceil(side * 1.85))
    if (!size) return
    temp.width = size
    temp.height = size
    const image = output.createImageData(size, size),
      rgba = image.data
    if (depth.length < size * size) depth = new Float32Array(size * size)
    depth.fill(-Infinity)
    obj.updateMatrixWorld(true)
    for (const child of obj.children) {
      const mesh = child as Mesh<BufferGeometry, MeshStandardMaterial>
      const geo = mesh.geometry,
        world = mesh.matrixWorld
      const pos = geo.getAttribute('position'),
        normal = geo.getAttribute('normal'),
        idx = geo.index!
      normals.getNormalMatrix(world)
      const color = mesh.material.color.getHex()
      const r = color >> 16,
        g = (color >> 8) & 255,
        b = color & 255
      for (let i = 0; i < pos.count; i++) {
        const k = i * 4
        pt.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(world).sub(obj.position)
        vertices[k] = size * 0.5 + (pt.x * size) / side
        vertices[k + 1] = size * 0.5 - (pt.y * size) / side
        vertices[k + 2] = pt.z
        pt.set(normal.getX(i), normal.getY(i), normal.getZ(i)).applyNormalMatrix(normals)
        vertices[k + 3] =
          0.79 + 0.31 * Math.max(0, light.dot(pt)) + 0.19 * Math.max(0, rim.dot(pt)) + 0.09 * pt.y
      }
      const v = vertices
      for (let j = 0; j < idx.count; j += 3) {
        const a = idx.getX(j) * 4,
          c = idx.getX(j + 1) * 4,
          d = idx.getX(j + 2) * 4
        const ax = v[a]!,
          ay = v[a + 1]!,
          bx = v[c]!,
          by = v[c + 1]!,
          cx = v[d]!,
          cy = v[d + 1]!
        const denom = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if (Math.abs(denom) < 0.0001) continue
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))),
          x1 = Math.min(size, Math.ceil(Math.max(ax, bx, cx)))
        const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))),
          y1 = Math.min(size, Math.ceil(Math.max(ay, by, cy)))
        for (let row = y0; row < y1; row++)
          for (let col = x0; col < x1; col++) {
            const u = ((by - cy) * (col + 0.5 - cx) + (cx - bx) * (row + 0.5 - cy)) / denom
            const t = ((cy - ay) * (col + 0.5 - cx) + (ax - cx) * (row + 0.5 - cy)) / denom
            const w = 1 - u - t
            if (u < 0 || t < 0 || w < 0) continue
            const z = u * v[a + 2]! + t * v[c + 2]! + w * v[d + 2]!,
              p = row * size + col
            if (z <= depth[p]!) continue
            depth[p] = z
            const h = u * v[a + 3]! + t * v[c + 3]! + w * v[d + 3]!,
              lt = Math.max(0, h - 1) * 150
            rgba[4 * p] = r * h + lt
            rgba[4 * p + 1] = g * h + lt
            rgba[4 * p + 2] = b * h + lt
            rgba[4 * p + 3] = 255
          }
      }
    }
    output.putImageData(image, 0, 0)
    dest.drawImage(temp, x - side / 2, y - side / 2, side, side)
  }
}

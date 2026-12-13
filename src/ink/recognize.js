// The recognition pipeline accepts pixels only. It has no storage or network APIs.
import { predict, words } from './net.js'
const classroom =
  'pip garden count flower sun water bee carrot apple red blue yes no help more please stop home sit toilet thirsty hungry juice mom mum dad break pain quiet outside pencil book one two three four five six seven eight nine ten i am my want need like love play wait tired name happy sad space school friend'.split(
    ' ',
  )
const dictionary = [...new Set([...classroom, ...words])]
const median = (a) => a.slice().sort((a, b) => a - b)[Math.floor(a.length / 2)] || 0
// Local luminance contrast keeps pencil strokes against unevenly lit paper.
function imageMask({ width: w, height: h, data }) {
  const area = w * h
  if (area > 2100000 || area < 100 || data.length !== area * 4)
    throw Error('Choose a smaller photo of one line.')
  const gray = new Uint8Array(area),
    integral = new Uint32Array((w + 1) * (h + 1))
  const stride = w + 1,
    ink = new Uint8Array(area)
  let min = 255,
    max = 0
  for (let y = 0; y < h; y++) {
    let sum = 0
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const lum = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10
      const c = (gray[i] = Math.round(255 - ((255 - lum) * data[4 * i + 3]) / 255))
      min = Math.min(min, c)
      max = Math.max(max, c)
      sum += c
      integral[(y + 1) * stride + x + 1] = sum + integral[y * stride + x + 1]
    }
  }
  if (max - min < 22) return ink
  const rad = Math.max(12, Math.round(Math.min(w, h) * 0.14))
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - rad),
      b = Math.min(h, y + rad + 1)
    let count = 0
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - rad),
        r = Math.min(w, x + rad + 1)
      const local =
        (integral[b * stride + r] -
          integral[b * stride + l] -
          integral[a * stride + r] +
          integral[a * stride + l]) /
        ((b - a) * (r - l))
      if (gray[y * w + x] < local - Math.max(12, local * 0.09)) {
        ink[y * w + x] = 1
        count++
      }
    }
    // Ignore long horizontal notebook rules. They can otherwise join every letter.
    if (count > w * 0.84) ink.fill(0, y * w, y * w + w)
  }
  return ink
}
function parts(ink, w, h) {
  const visited = ink.slice(),
    queue = new Int32Array(ink.length),
    found = []
  const threshold = Math.max(4, Math.floor(w * h * 0.000011))
  for (let p = 0; p < ink.length; p++) {
    if (!visited[p]) continue
    let x0 = w,
      x1 = 0,
      y0 = h,
      y1 = 0,
      start = 0,
      end = 1
    queue[0] = p
    visited[p] = 0
    while (start < end) {
      const pos = queue[start++],
        x = pos % w,
        y = Math.floor(pos / w)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
      for (let a = Math.max(0, y - 1); a <= Math.min(h - 1, y + 1); a++) {
        for (let b = Math.max(0, x - 1); b <= Math.min(w - 1, x + 1); b++) {
          const idx = a * w + b
          if (visited[idx]) {
            visited[idx] = 0
            queue[end++] = idx
          }
        }
      }
    }
    const line = x1 - x0 > w * 0.55 && x1 - x0 > 16 * (y1 - y0 + 1)
    if (end >= threshold && !line)
      found.push({ x0, x1, y0, y1, n: end, indices: queue.slice(0, end) })
    if (found.length > 800)
      throw Error('Too many marks. Move closer to the writing or crop one line.')
  }
  return found
}
const height = (b) => b.y1 - b.y0 + 1,
  width = (b) => b.x1 - b.x0 + 1
function join(a, b) {
  return {
    x0: Math.min(a.x0, b.x0),
    x1: Math.max(a.x1, b.x1),
    y0: Math.min(a.y0, b.y0),
    y1: Math.max(a.y1, b.y1),
  }
}
function separate(img) {
  const { width: w, height: h } = img
  const src = imageMask(img),
    components = parts(src, w, h)
  const largest = Math.max(0, ...components.map((v) => v.n))
  const main = components.filter((v) => v.n >= largest * 0.04 && height(v) >= 6)
  if (!main.length || largest < 18)
    throw Error('I couldn’t find writing. Try a close photo with darker lines.')
  const typical = median(main.map(height))
  if (typical < 7 || main.length > 100) throw Error('Move closer and choose just one short line.')
  const clean = components
    .filter((v) => v.n > largest * 0.01 && (height(v) > typical * 0.1 || width(v) > typical * 0.15))
    .sort((a, b) => a.x0 - b.x0)
  const box = main.reduce(join)
  if (height(box) > 2.05 * typical && height(box) > Math.max(...main.map(height)) * 1.55)
    throw Error('I see more than one row. Crop the photo to a single line.')
  const mask = new Uint8Array(w * h),
    boxes = []
  for (const c of clean) {
    if (c.y1 < box.y0 - typical * 0.48 || c.y0 > box.y1 + typical * 0.25) continue
    const last = boxes.at(-1)
    const overlap = last && last.x1 - c.x0 + 1
    if (
      last &&
      (overlap > 0.24 * Math.min(width(last), width(c)) ||
        (overlap >= 0 && Math.min(height(c), height(last)) < 0.35 * typical))
    ) {
      boxes[boxes.length - 1] = join(last, c)
    } else boxes.push(join(c, c))
    for (const i of c.indices) mask[i] = 1
  }
  const letters = boxes.filter((v) => height(v) > 0.24 * typical || width(v) > 0.27 * typical)
  if (!letters.length || letters.length > 32)
    throw Error('Choose one short line with up to 32 letters.')
  const bounds = letters.reduce(join)
  const mass = mask.reduce((a, b) => a + b, 0)
  if (mass / (height(bounds) * width(bounds)) > 0.84 && width(bounds) > 0.52 * height(bounds))
    throw Error('I can’t make out the shapes. Try lighter paper and dark ink.')
  return { letters, mask, w, bounds }
}
// Normalized character image with soft stroke expansion on faint or thin strokes.
function planeOf(mask, w, box) {
  const W = width(box),
    H = height(box),
    size = Math.max(W, H)
  let sum = 0
  const b = new Uint8Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) sum += b[y * W + x] = mask[(y + box.y0) * w + x + box.x0]
  const radius = Math.min(
    6,
    Math.max(
      0,
      Math.round(size * (sum / (W * H) < 0.15 ? 0.025 : sum / (W * H) < 0.23 ? 0.011 : 0)),
    ),
  )
  const padded = W + radius * 2
  const ink = new Uint8Array(padded * (H + radius * 2))
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (b[y * W + x]) {
        for (let dy = 0; dy <= radius * 2; dy++)
          ink.fill(1, (y + dy) * padded + x, (y + dy) * padded + x + radius * 2 + 1)
      }
  return { ink, W: padded, iMinX: 0, iMaxX: padded - 1, iMinY: 0, iMaxY: H + radius * 2 - 1 }
}
function classify(plane, mode) {
  const map = new Map()
  const nets =
    mode === 'numbers'
      ? [[2, 1]]
      : mode === 'capitals'
        ? [[1, 1]]
        : mode === 'small'
          ? [[3, 1]]
          : [
              [0, 0.67],
              [1, 0.19],
              [3, 0.14],
            ]
  for (const [index, weight] of nets) {
    const { scores, alphabet } = predict(index, plane)
    const keep = [...alphabet]
      .map((c, i) => [c.toLowerCase(), scores[i]])
      .filter(([c]) => mode === 'numbers' || /[a-z]/.test(c))
    const total = keep.reduce((s, p) => s + p[1], 0)
    for (const [char, v] of keep)
      map.set(char, (map.get(char) || 0) + (weight * v) / Math.max(1e-15, total))
  }
  const rank = [...map].sort((a, b) => b[1] - a[1])
  return { rank, map }
}
function wordChoices(line, mode) {
  const format = (s) => (mode === 'capitals' ? s.toUpperCase() : s)
  const raw = line.map((v) => v.rank[0][0]).join('')
  if (line.length === 1 && mode === 'letters' && ['i', 'l'].includes(raw))
    return {
      value: 'I',
      options: ['I', 'l', 'i'],
      alternatives: [['I', 'l', 'i']],
      uncertain: true,
    }
  const candidates = new Set([raw])
  const options = line.map((v, i) => ({ i, v })).sort((a, b) => a.v.rank[0][1] - b.v.rank[0][1])
  for (const { i, v } of options.slice(0, 3))
    for (const [c] of v.rank.slice(1, 3)) candidates.add(raw.slice(0, i) + c + raw.slice(i + 1))
  const score = (s) =>
    [...s].reduce((n, c, i) => n + Math.log((line[i].map.get(c) || 0) + 0.00002), 0)
  const rawScore = score(raw)
  const lex = new Map()
  if (mode !== 'numbers' && line.length >= 2)
    for (const word of dictionary) {
      if (word.length !== line.length) continue
      const rating = score(word)
      if (rating < rawScore - 6.5) continue
      candidates.add(word)
      lex.set(word, 1.95)
    }
  const rank = [...candidates]
    .map((w) => ({ w, value: score(w) + (lex.get(w) || 0) }))
    .sort((a, b) => b.value - a.value)
  const alts = rank
    .filter((x) => x.value >= rank[0].value - 4.8)
    .map((x) => x.w)
    .slice(0, 3)
  if (!alts.includes(raw)) alts.push(raw)
  return {
    value: format(alts[0]),
    options: alts.map(format),
    alternatives: line.map((v) => v.rank.slice(0, 4).map(([c]) => format(c))),
    uncertain: raw !== alts[0] || line.some((v) => v.rank[0][1] < 0.72),
  }
}
// Keep a coarse distribution of ink only when the writer opts in. Compare
// columns by a constrained alignment to tolerate small changes in spacing.
function signature(mask, w, box) {
  const a = new Float32Array(48 * 16)
  for (let y = box.y0; y <= box.y1; y++)
    for (let x = box.x0; x <= box.x1; x++)
      if (mask[y * w + x]) {
        const col = Math.floor(((x - box.x0) * 48) / width(box)),
          row = Math.floor(((y - box.y0) * 16) / height(box))
        for (let i = Math.max(0, col - 1); i <= Math.min(47, col + 1); i++)
          for (let j = Math.max(0, row - 1); j <= Math.min(15, row + 1); j++)
            a[i * 16 + j] += (2 - Math.abs(i - col)) * (2 - Math.abs(j - row))
      }
  const norm = Math.sqrt(a.reduce((s, b) => s + b * b, 0)) || 1
  return { cells: a.map((v) => v / norm), ratio: width(box) / height(box) }
}
export function distance(a, b) {
  const D = 49,
    dp = new Float32Array(D * D).fill(Infinity)
  dp[0] = 0
  for (let i = 1; i < D; i++)
    for (let j = Math.max(i - 5, 1); j <= Math.min(i + 5, 48); j++) {
      let delta = 0
      for (let k = 0; k < 16; k++)
        delta += (a.cells[(i - 1) * 16 + k] - b.cells[(j - 1) * 16 + k]) ** 2
      const at = i * D + j
      dp[at] = delta + Math.min(dp[at - D - 1], dp[at - D] + 0.001, dp[at - 1] + 0.001)
    }
  return dp.at(-1) + 0.15 * Math.abs(Math.log(a.ratio / b.ratio))
}
export function recognize(image, mode = 'letters', memory = []) {
  const { letters, mask, w, bounds } = separate(image)
  const sample = signature(mask, w, bounds)
  const matches = memory
    .filter((e) => e.mode === mode)
    .map((e) => ({ value: e.value, d: distance(sample, e.sample) }))
    .filter((e) => e.d < 0.29)
    .sort((a, b) => a.d - b.d)
  const personal = [...new Set(matches.map((e) => e.value))].slice(0, 2)
  const common = median(letters.map(height))
  const gaps = letters.slice(1).map((b, i) => b.x0 - letters[i].x1 - 1)
  const gap = Math.max(
    0.39 * common,
    Math.min(0.92 * common, 1.95 * (median(gaps.filter((n) => n < common * 0.46)) || 0)),
  )
  const groups = []
  let joined = false
  for (const [i, b] of letters.entries()) {
    if (i === 0 || gaps[i - 1] > gap) groups.push([])
    if (width(b) > height(b) * 1.54) {
      joined = true
      continue
    }
    groups.at(-1).push(classify(planeOf(mask, w, b), mode))
  }
  if (joined) return { sample, personal, words: [], joined: true }
  return { sample, personal, words: groups.map((chars) => wordChoices(chars, mode)), joined: false }
}

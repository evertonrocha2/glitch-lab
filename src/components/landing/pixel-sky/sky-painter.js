// The landing hero's backdrop: a pixel night over the Glitch World. A dusk sky with aurora and
// stars, the moon, far snowy mountains, a castle with lit windows on a hill of pines, a dark
// foreground and fireflies. Painted small (about 200px tall) and stretched with crisp pixels.
//
// createSky(width, height) paints the still layers once and returns { draw(ctx, t, view) }:
//   t: seconds. view: { px, py } the eased pointer (-0.5..0.5) and { scroll } (0..1, the hero
//   leaving the screen). Each layer shifts by its own depth, so the night has parallax.
// Pure canvas 2D; layers are built with ImageData so building is a few milliseconds.

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]

// A stable 0..1 random per (i, salt).
export function rand(i, salt = 0) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

// 4x4 ordered dither, so bands of the sky blend like old consoles did.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)

// Sky, top to horizon: deep night, steel blue, then a warm dusk glow behind the mountains.
const SKY = ['#0a0e19', '#0e1424', '#121b30', '#17233d', '#1d2c4a', '#253757', '#2f4263', '#3c4c6c', '#545571', '#7a6170', '#a6735f'].map(rgb)

const C = {
  far: rgb('#25304b'),
  farLit: rgb('#34436a'),
  snow: rgb('#a9bbd6'),
  snowShade: rgb('#7487a8'),
  mid: rgb('#18213a'),
  midLit: rgb('#222e4c'),
  pine: rgb('#111a2e'),
  pineLit: rgb('#1b2742'),
  castle: rgb('#141a2e'),
  castleLit: rgb('#232c48'),
  roof: rgb('#2a2440'),
  near: rgb('#0b0f1b'),
  nearLit: rgb('#141c30'),
  grass: rgb('#1c2a3c'),
  moon: rgb('#f3ead2'),
  moonShade: rgb('#d8ccae'),
  crater: rgb('#c4b897'),
}

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  let ctx = null
  try {
    ctx = canvas.getContext('2d')
  } catch {
    ctx = null
  }
  return ctx ? { canvas, ctx } : null
}

// An RGBA pixel buffer with set(x, y, [r, g, b], a) and a way to land it on a canvas.
function pixels(w, h) {
  const data = new Uint8ClampedArray(w * h * 4)
  return {
    w,
    h,
    set(x, y, c, a = 255) {
      if (x < 0 || y < 0 || x >= w || y >= h) return
      const i = (y * w + x) * 4
      data[i] = c[0]
      data[i + 1] = c[1]
      data[i + 2] = c[2]
      data[i + 3] = a
    },
    glow(i, c, k) {
      if (i < 0 || i >= data.length || k <= 0) return
      data[i] += (c[0] - data[i]) * k
      data[i + 1] += (c[1] - data[i + 1]) * k
      data[i + 2] += (c[2] - data[i + 2]) * k
    },
    has(x, y) {
      return x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 0
    },
    toCanvas() {
      const out = makeCanvas(w, h)
      if (!out) return null
      if (typeof ImageData === 'function') out.ctx.putImageData(new ImageData(data, w, h), 0, 0)
      return out.canvas
    },
  }
}

// The sky: banded and dithered, with the moon and its halo.
function paintSky(w, h, moon) {
  const p = pixels(w, h)
  const horizon = h * 0.66
  for (let y = 0; y < h; y++) {
    const f = Math.min(1, y / horizon) * (SKY.length - 1)
    const band = Math.floor(f)
    const frac = f - band
    for (let x = 0; x < w; x++) {
      const next = frac > BAYER[(y % 4) * 4 + (x % 4)] ? 1 : 0
      p.set(x, y, SKY[Math.min(SKY.length - 1, band + next)])
    }
  }
  // Halo: two soft rings, then the disc with a shaded side and craters.
  for (let y = -moon.r * 3; y <= moon.r * 3; y++) {
    for (let x = -moon.r * 3; x <= moon.r * 3; x++) {
      const d = Math.hypot(x, y)
      const px = moon.x + x
      const py = moon.y + y
      if (d <= moon.r) {
        const shade = x + y * 0.6 > moon.r * 0.45
        p.set(px, py, shade ? C.moonShade : C.moon)
      } else if (d <= moon.r + 1.2) {
        p.set(px, py, rgb('#8d93a8'))
      } else if (d <= moon.r * 2.2) {
        // A smooth glow, mixed into the sky that is already there.
        const k = (1 - (d - moon.r) / (moon.r * 1.2)) * 0.28
        const i = (py * p.w + px) * 4
        if (px >= 0 && px < p.w && py >= 0 && py < p.h) p.glow(i, [190, 200, 225], k)
      }
    }
  }
  for (const [cx, cy, cr] of [
    [-3, -2, 2],
    [3, 2, 1.5],
    [-1, 4, 1.2],
    [4, -4, 1],
  ]) {
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 2; x++) if (Math.hypot(x, y) <= cr) p.set(moon.x + cx + x, moon.y + cy + y, C.crater)
    }
  }
  return p.toCanvas()
}

// A ridge line from a few sines: the height of the land at x (from the top).
const ridge = (x, base, parts) => base - parts.reduce((sum, [amp, freq, phase]) => sum + amp * Math.sin(x * freq + phase), 0)

// The far mountains, with snow on the high peaks and a lit edge toward the moon.
function paintFar(w, h, margin) {
  // Land heights follow the width too, so a tall phone night keeps gentle hills.
  const u = Math.min(h, w)
  const p = pixels(w, h)
  const parts = [
    [u * 0.1, 0.019, 1.2],
    [u * 0.06, 0.047, 2.4],
    [u * 0.025, 0.11, 0.3],
    [u * 0.012, 0.27, 1.9],
  ]
  for (let x = 0; x < w; x++) {
    const top = Math.round(ridge(x - margin, h * 0.6, parts))
    const slope = ridge(x - margin + 1, h * 0.6, parts) - ridge(x - margin - 1, h * 0.6, parts)
    for (let y = Math.max(0, top); y < h; y++) {
      const depth = y - top
      let c = depth < 2 && slope > 0 ? C.farLit : C.far
      const snowLine = h * 0.6 - u * 0.09
      if (top < snowLine && depth < (snowLine - top) * 0.6 + 2) {
        c = slope > 0.25 ? C.snowShade : C.snow
        if (depth > (snowLine - top) * 0.45 && BAYER[(y % 4) * 4 + (x % 4)] < 0.5) c = C.far
      }
      p.set(x, y, c)
    }
  }
  return p.toCanvas()
}

// A pixel pine: a trunk and widening tiers, its moon side a shade lighter.
function pine(p, x, base, height) {
  for (let i = 0; i < height; i++) {
    const y = base - i
    const half = Math.floor(((height - i) / height) * (height * 0.32) + (i % 3 === 0 ? 1 : 0))
    for (let dx = -half; dx <= half; dx++) p.set(x + dx, y, dx > half * 0.4 ? C.pineLit : C.pine)
  }
  p.set(x, base - height, C.pineLit)
}

// The castle: a keep and two towers with battlements and pointed roofs. Returns where its
// windows are and the flag pole's top, for the lights drawn each frame.
function castle(p, cx, base) {
  const windows = []
  const block = (x, y, w, h, lit = false) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) p.set(xx, yy, lit && xx >= x + w - 2 ? C.castleLit : C.castle)
  }
  const battlements = (x, y, w) => {
    for (let xx = x; xx < x + w; xx += 2) p.set(xx, y - 1, C.castle)
  }
  const roof = (x, y, w, h) => {
    for (let i = 0; i < h; i++) {
      const half = Math.ceil(((h - i) / h) * (w / 2))
      for (let dx = -half; dx < half; dx++) p.set(x + w / 2 + dx, y - i, dx >= 0 ? C.castleLit : C.roof)
    }
  }
  // Walls and the gate.
  block(cx - 20, base - 12, 40, 12, true)
  battlements(cx - 20, base - 12, 40)
  // The keep.
  block(cx - 9, base - 30, 18, 18, true)
  battlements(cx - 9, base - 30, 18)
  // Towers.
  block(cx - 24, base - 26, 7, 26, true)
  roof(cx - 25, base - 27, 9, 9)
  block(cx + 17, base - 24, 7, 24, true)
  roof(cx + 16, base - 25, 9, 8)
  block(cx - 3, base - 42, 7, 12, true)
  roof(cx - 4, base - 43, 9, 10)
  // Gate.
  for (let y = base - 6; y < base; y++) for (let x = cx - 2; x <= cx + 2; x++) p.set(x, y, rgb('#06080f'))
  windows.push([cx - 6, base - 25], [cx + 4, base - 25], [cx - 1, base - 20], [cx - 22, base - 20], [cx + 19, base - 18], [cx, base - 37], [cx - 14, base - 8], [cx + 12, base - 8])
  return { windows, flag: [cx, base - 53] }
}

// The middle hills with pines and the castle.
function paintMid(w, h, margin, castleX) {
  // Land heights follow the width too, so a tall phone night keeps gentle hills.
  const u = Math.min(h, w)
  const p = pixels(w, h)
  const parts = [
    [u * 0.035, 0.031, 0.4],
    [u * 0.02, 0.071, 2.9],
    [u * 0.008, 0.19, 1.1],
  ]
  // The castle sits on a flat hilltop wider than its walls, which slopes back down to the hills on
  // each side, so no part of it hangs over the sky.
  const plateau = Math.round(ridge(castleX - margin, h * 0.75, parts) - u * 0.07)
  const tops = []
  for (let x = 0; x < w; x++) {
    let top = ridge(x - margin, h * 0.75, parts)
    const d = Math.abs(x - castleX)
    if (d <= 30) top = plateau
    else if (d < 60) {
      const k = (d - 30) / 30
      top = plateau + (Math.max(top, plateau) - plateau) * k * k
    }
    top = Math.round(top)
    tops.push(top)
    for (let y = Math.max(0, top); y < h; y++) p.set(x, y, y - top < 1 ? C.midLit : C.mid)
  }
  const keep = castle(p, castleX, plateau + 1)
  for (let x = 3; x < w - 3; x += 3 + Math.floor(rand(x, 3) * 5)) {
    if (Math.abs(x - castleX) < 30) continue
    pine(p, x, tops[x] + 2, 7 + Math.floor(rand(x, 7) * 9))
  }
  return { canvas: p.toCanvas(), ...keep }
}

// The foreground: a dark rise with grass tufts and a few tall pines on the edges.
function paintNear(w, h, margin) {
  // Land heights follow the width too, so a tall phone night keeps gentle hills.
  const u = Math.min(h, w)
  const p = pixels(w, h)
  const parts = [
    [u * 0.02, 0.043, 1.7],
    [u * 0.012, 0.13, 0.2],
  ]
  for (let x = 0; x < w; x++) {
    const top = Math.round(ridge(x - margin, h * 0.88, parts))
    for (let y = Math.max(0, top); y < h; y++) p.set(x, y, y - top < 1 ? C.nearLit : C.near)
    if (rand(x, 11) > 0.7) p.set(x, top - 1, C.grass)
    if (rand(x, 12) > 0.9) {
      p.set(x, top - 2, C.grass)
      p.set(x + 1, top - 1, C.grass)
    }
  }
  const edge = Math.round(w * 0.06)
  for (const [x, height] of [
    [edge, 34],
    [edge + 9, 26],
    [w - edge, 30],
    [w - edge - 11, 22],
  ]) {
    const base = Math.round(ridge(x - margin, h * 0.88, parts)) + 2
    for (let i = 0; i < height; i++) {
      const half = Math.floor(((height - i) / height) * (height * 0.3) + (i % 4 === 0 ? 1 : 0))
      for (let dx = -half; dx <= half; dx++) p.set(x + dx, base - i, C.near)
    }
  }
  return p.toCanvas()
}

// A soft cloud from a few overlapping ellipses, two tones.
function paintCloud(seed) {
  const w = 34 + Math.floor(rand(seed, 1) * 20)
  const h = 10
  const p = pixels(w, h)
  const blobs = [
    [w * 0.3, 6, w * 0.22, 3.6],
    [w * 0.55, 4.5, w * 0.2, 4],
    [w * 0.75, 6.5, w * 0.18, 3],
  ]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inside = blobs.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)
      if (inside) p.set(x, y, y < 5 ? rgb('#4b5878') : rgb('#323d58'), 150)
    }
  }
  return p.toCanvas()
}

// A thin mist band, more and less dense along its length.
function paintMist(w) {
  const h = 8
  const p = pixels(w, h)
  for (let y = 0; y < h; y++) {
    const edge = 1 - Math.abs(y - h / 2) / (h / 2)
    for (let x = 0; x < w; x++) {
      const density = edge * (0.5 + 0.5 * Math.sin(x * 0.05 + y)) * (0.6 + 0.4 * Math.sin(x * 0.013))
      if (density > BAYER[(y % 4) * 4 + (x % 4)] * 1.4) p.set(x, y, rgb('#8a9ab8'), 60)
    }
  }
  return p.toCanvas()
}

const AURORA = [
  { color: '#6fe3be', y: 0.14, amp: 7, f1: 0.017, f2: 0.043, speed: 0.22, phase: 0 },
  { color: '#7fb0e0', y: 0.2, amp: 6, f1: 0.022, f2: 0.051, speed: 0.17, phase: 2.1 },
  { color: '#c3a6ff', y: 0.11, amp: 5, f1: 0.013, f2: 0.037, speed: 0.13, phase: 4.2 },
]

export function createSky(width, height) {
  const w = Math.max(80, Math.round(width))
  const h = Math.max(90, Math.round(height))
  const portrait = h > w
  const margin = 14
  const lw = w + margin * 2
  const moon = portrait
    ? { x: Math.round(w * 0.8), y: Math.round(w * 0.24), r: Math.max(6, Math.round(w * 0.08)) }
    : { x: Math.round(w * 0.6), y: Math.round(h * 0.24), r: Math.max(7, Math.round(h * 0.055)) }
  const castleX = Math.round(lw * 0.56)

  const sky = paintSky(w, h + 40, moon)
  const far = paintFar(lw, h + 30, margin)
  const mid = paintMid(lw, h + 30, margin, castleX)
  const near = paintNear(lw, h + 30, margin)
  const clouds = [0, 1, 2, 3].map((i) => ({ img: paintCloud(i + 1), x: rand(i, 21) * w, y: h * (0.08 + rand(i, 22) * 0.25), speed: 1.2 + rand(i, 23) * 2 }))
  const mist = paintMist(lw)

  const starCount = Math.round((w * h) / 210)
  const stars = Array.from({ length: starCount }, (_, i) => ({
    x: Math.floor(rand(i, 31) * w),
    y: Math.floor(rand(i, 32) ** 1.6 * h * 0.62),
    b: 0.35 + rand(i, 33) * 0.65,
    rate: 0.6 + rand(i, 34) * 2.4,
    phase: rand(i, 35) * 6.28,
    big: rand(i, 36) > 0.94,
  }))
  const motes = Array.from({ length: Math.round(w / 14) }, (_, i) => ({
    x: rand(i, 41) * w,
    off: rand(i, 42),
    speed: 0.025 + rand(i, 43) * 0.04,
    sway: 2 + rand(i, 44) * 5,
    phase: rand(i, 45) * 6.28,
  }))

  // How far each layer moves: with the pointer (x, y) and down as the hero scrolls away.
  const layer = (img, depth, sink, view, ctx, yTop = 0) => {
    if (!img) return
    const dx = Math.round(-margin - view.px * depth)
    const dy = Math.round(yTop - view.py * depth * 0.4 + view.scroll * h * sink)
    ctx.drawImage(img, dx, dy)
  }

  function draw(ctx, t, view = { px: 0, py: 0, scroll: 0 }) {
    ctx.imageSmoothingEnabled = false
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.fillStyle = '#0a0e19'
    ctx.fillRect(0, 0, w, h)
    const skyShift = Math.round(view.scroll * h * 0.55 - view.py * 2)
    if (sky) ctx.drawImage(sky, Math.round(-view.px * 2), skyShift - 20)

    // Stars twinkle; the bright few get a cross.
    ctx.fillStyle = '#ffffff'
    for (const s of stars) {
      const a = s.b * (0.55 + 0.45 * Math.sin(t * s.rate + s.phase))
      if (a < 0.12) continue
      const x = Math.round(s.x - view.px * 2)
      const y = s.y + skyShift
      ctx.globalAlpha = a
      ctx.fillRect(x, y, 1, 1)
      if (s.big && a > 0.6) {
        ctx.globalAlpha = a * 0.45
        ctx.fillRect(x - 1, y, 3, 1)
        ctx.fillRect(x, y - 1, 1, 3)
      }
    }

    // A shooting star every nine seconds.
    const cycle = t % 9
    if (cycle < 0.8) {
      const n = Math.floor(t / 9)
      const p = cycle / 0.8
      const sx = w * (0.25 + rand(n, 51) * 0.5)
      const sy = h * (0.05 + rand(n, 52) * 0.15) + skyShift
      for (let i = 0; i < 10; i++) {
        const q = p - i * 0.018
        if (q < 0) break
        ctx.globalAlpha = (1 - i / 10) * (1 - p) * 0.9
        ctx.fillRect(Math.round(sx - q * w * 0.18), Math.round(sy + q * h * 0.12), 1, 1)
      }
    }

    // Aurora: a bright lower edge with rays rising, light added over the sky.
    ctx.globalCompositeOperation = 'lighter'
    for (const ribbon of AURORA) {
      ctx.fillStyle = ribbon.color
      for (let x = 0; x < w; x += 2) {
        let k = 0.5 + 0.5 * Math.sin(x * 0.029 + t * 0.5 + ribbon.phase)
        k *= 0.6 + 0.4 * Math.sin(x * 0.011 - t * 0.21 + ribbon.phase * 2)
        if (k < 0.12) continue
        const y = Math.round(h * ribbon.y + skyShift + ribbon.amp * Math.sin(x * ribbon.f1 + t * ribbon.speed + ribbon.phase) + ribbon.amp * 0.6 * Math.sin(x * ribbon.f2 - t * ribbon.speed * 1.6))
        ctx.globalAlpha = 0.32 * k
        ctx.fillRect(x, y, 2, 2)
        ctx.globalAlpha = 0.14 * k
        ctx.fillRect(x, y - 7, 2, 7)
        ctx.globalAlpha = 0.05 * k
        ctx.fillRect(x, y - 22, 2, 15)
      }
    }
    ctx.globalCompositeOperation = 'source-over'

    for (const cloud of clouds) {
      if (!cloud.img) continue
      const span = w + cloud.img.width * 2
      const x = ((cloud.x + t * cloud.speed) % span) - cloud.img.width - view.px * 3
      ctx.globalAlpha = 0.9
      ctx.drawImage(cloud.img, Math.round(x), Math.round(cloud.y + skyShift))
    }
    ctx.globalAlpha = 1

    layer(far, 5, 0.42, view, ctx)
    if (mist) {
      ctx.globalAlpha = 0.8
      const mx = Math.round(((t * 3) % mist.width) - view.px * 7)
      const my = Math.round(h * 0.66 + view.scroll * h * 0.36)
      ctx.drawImage(mist, mx - margin, my)
      ctx.drawImage(mist, mx - margin - mist.width, my)
      ctx.globalAlpha = 1
    }
    layer(mid.canvas, 9, 0.3, view, ctx)

    // The castle's windows flicker like torches, and its flag waves.
    const midDx = Math.round(-margin - view.px * 9)
    const midDy = Math.round(-view.py * 9 * 0.4 + view.scroll * h * 0.3)
    mid.windows.forEach(([x, y], i) => {
      const flick = 0.75 + 0.25 * Math.sin(t * (5 + i) + i * 1.7) * Math.sin(t * 2.3 + i)
      ctx.globalAlpha = 0.35 * flick
      ctx.fillStyle = '#f2c14e'
      ctx.fillRect(x + midDx - 1, y + midDy - 1, 3, 4)
      ctx.globalAlpha = flick
      ctx.fillStyle = i % 3 ? '#ffd56e' : '#ffb347'
      ctx.fillRect(x + midDx, y + midDy, 1, 2)
    })
    ctx.globalAlpha = 1
    const [fx, fy] = mid.flag
    ctx.fillStyle = '#141a2e'
    ctx.fillRect(fx + midDx, fy + midDy, 1, 11)
    ctx.fillStyle = '#e0484d'
    const wave = Math.floor(t * 4) % 2
    ctx.fillRect(fx + midDx + 1, fy + midDy, 5, 2)
    ctx.fillRect(fx + midDx + 1, fy + midDy + 2, 4 + wave, 1)
    ctx.fillStyle = '#ff7a6d'
    ctx.fillRect(fx + midDx + 1, fy + midDy, 3 - wave, 1)

    layer(near, 16, 0.1, view, ctx)

    // Fireflies rising from the hills.
    for (const m of motes) {
      const life = (m.off + t * m.speed) % 1
      const x = Math.round(m.x + Math.sin(t * 0.8 + m.phase) * m.sway - view.px * 12)
      const y = Math.round(h * (0.95 - life * 0.55) + view.scroll * h * 0.12)
      const a = Math.sin(life * Math.PI) * (0.6 + 0.4 * Math.sin(t * 3 + m.phase))
      ctx.globalAlpha = a * 0.25
      ctx.fillStyle = '#f2c14e'
      ctx.fillRect(x - 1, y - 1, 3, 3)
      ctx.globalAlpha = a
      ctx.fillStyle = '#fff1b0'
      ctx.fillRect(x, y, 1, 1)
    }
    ctx.globalAlpha = 1
  }

  return { width: w, height: h, draw }
}

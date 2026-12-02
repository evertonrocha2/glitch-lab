import { drawEnemy } from '../../game/scene/actors.js'
import { heroSprite } from '../../game/hero/hero-cache.js'
import { rand } from '../pixel-sky/sky-painter.js'

// The battle's arena: a forest clearing at night with torches, the hero on the left and a monster on
// the right, drawn by the game's own renderers. Any size: the arena page uses the small 128x80 one;
// the landing paints a wide one across the whole section, with a moon, far hills and fireflies.
//
// createArena({ w, h }) returns { w, h, heroX, foeX, spark, draw(ctx, t, show) } where show is:
//   { look, gear, pose, heroDx, foe: { sprite, anim, p, dx, dy, alpha }, sparks: [{ x, y, age }] }
//   heroX: the left of the hero's 56px sprite; foeX: the monster's center; spark: where a hit lands.

export const W = 128
export const H = 80

function canvas(w, h) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  let ctx = null
  try {
    ctx = c.getContext('2d')
  } catch {
    ctx = null
  }
  return ctx ? { c, ctx } : null
}

const SKY = ['#0b1020', '#0e1528', '#111a30', '#141f38', '#182540', '#1c2b48', '#213250', '#283b5a']

// The still part: sky, the moon (wide only), far hills, pines, the clearing and the torch posts.
function paintBackdrop(w, h, ground, wide, torches) {
  const out = canvas(w, h)
  if (!out) return null
  const { ctx } = out
  const band = Math.ceil((ground - 14) / SKY.length)
  SKY.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.fillRect(0, i * band, w, band + 1)
  })
  // Stars, thinner toward the horizon.
  ctx.fillStyle = '#ffffff'
  const stars = Math.round((w * h) / 260)
  for (let i = 0; i < stars; i++) {
    ctx.globalAlpha = 0.25 + rand(i, 61) * 0.6
    ctx.fillRect(Math.floor(rand(i, 62) * w), Math.floor(rand(i, 63) ** 1.5 * (ground - 30)), 1, 1)
  }
  ctx.globalAlpha = 1
  if (wide) {
    // A moon low on the right, clear of the title above the fight, with a soft ring.
    const mx = Math.round(w * 0.86)
    const my = Math.round(h * 0.42)
    const r = Math.max(6, Math.round(h * 0.07))
    for (let y = -r * 3; y <= r * 3; y++) {
      for (let x = -r * 3; x <= r * 3; x++) {
        const d = Math.hypot(x, y)
        if (d <= r) {
          ctx.fillStyle = x + y * 0.6 > r * 0.45 ? '#d8ccae' : '#f3ead2'
          ctx.fillRect(mx + x, my + y, 1, 1)
        } else if (d <= r * 2.4) {
          ctx.globalAlpha = (1 - (d - r) / (r * 1.4)) * 0.1
          ctx.fillStyle = '#c9d4ea'
          ctx.fillRect(mx + x, my + y, 1, 1)
          ctx.globalAlpha = 1
        }
      }
    }
    // Far hills.
    ctx.fillStyle = '#1a2440'
    for (let x = 0; x < w; x++) {
      const top = Math.round(ground - 34 - 8 * Math.sin(x * 0.023 + 1) - 5 * Math.sin(x * 0.061 + 2))
      ctx.fillRect(x, top, 1, ground - top)
    }
  }
  // Two rows of pines.
  for (const [color, base, size, salt] of [
    ['#16223a', ground - 18, wide ? 20 : 16, 71],
    ['#0f1829', ground - 12, wide ? 16 : 13, 72],
  ]) {
    ctx.fillStyle = color
    for (let x = -4; x < w + 4; x += 5 + Math.floor(rand(x, salt) * 6)) {
      const height = size * (0.6 + rand(x, salt + 1) * 0.6)
      for (let i = 0; i < height; i++) {
        const half = Math.floor(((height - i) / height) * height * 0.32)
        ctx.fillRect(x - half, base - i, half * 2 + 1, 1)
      }
    }
    ctx.fillRect(0, base, w, h - base)
  }
  // The clearing: dirt with stones, a lighter rim of grass.
  ctx.fillStyle = '#1d2433'
  ctx.fillRect(0, ground - 6, w, h - ground + 6)
  ctx.fillStyle = '#28324a'
  ctx.fillRect(0, ground - 6, w, 1)
  for (let i = 0; i < Math.round(w / 3); i++) {
    const x = Math.floor(rand(i, 81) * w)
    const y = ground - 4 + Math.floor(rand(i, 82) * (h - ground + 3))
    ctx.fillStyle = rand(i, 83) > 0.5 ? '#2c3650' : '#151b28'
    ctx.fillRect(x, y, 2 + Math.floor(rand(i, 84) * 3), 1)
  }
  ctx.fillStyle = '#2f4a3a'
  for (let x = 0; x < w; x += 2) if (rand(x, 85) > 0.45) ctx.fillRect(x, ground - 7, 1, 1 + Math.floor(rand(x, 86) * 2))
  // Torch posts.
  for (const x of torches) {
    ctx.fillStyle = '#3b2a1c'
    ctx.fillRect(x, ground - 20, 2, 18)
    ctx.fillStyle = '#5a3f26'
    ctx.fillRect(x - 1, ground - 21, 4, 2)
  }
  return out.c
}

// A 48x48 scratch canvas for one monster frame, scaled 2x onto the arena.
const FOE_BOX = 48

export function createArena({ w = W, h = H } = {}) {
  const wide = w > W
  // The wide arena keeps a strip of ground under the fighters, for the panel that overlaps it.
  const ground = wide ? h - 30 : h - 12
  // The fight stays in the middle: 66px between the hero's center and the monster's.
  const heroX = wide ? Math.round(w / 2) - 62 : 4
  const foeX = wide ? Math.round(w / 2) + 32 : 98
  const torches = wide ? [heroX - 14, foeX + 26] : [4, w - 6]
  const backdrop = paintBackdrop(w, h, ground, wide, torches)
  const scratch = canvas(FOE_BOX, FOE_BOX)
  // A round warm glow for the torches, painted once.
  const glow = canvas(28, 28)
  if (glow) {
    const g = glow.ctx.createRadialGradient(14, 14, 0, 14, 14, 14)
    g.addColorStop(0, 'rgba(255,170,80,0.55)')
    g.addColorStop(0.45, 'rgba(255,130,50,0.18)')
    g.addColorStop(1, 'rgba(255,120,40,0)')
    glow.ctx.fillStyle = g
    glow.ctx.fillRect(0, 0, 28, 28)
  }
  // Fireflies drifting over the clearing (wide only).
  const flies = wide ? Array.from({ length: Math.round(w / 18) }, (_, i) => ({ x: rand(i, 91) * w, off: rand(i, 92), speed: 0.02 + rand(i, 93) * 0.03, phase: rand(i, 94) * 6.28 })) : []

  function torch(ctx, x, t, i) {
    const f = Math.sin(t * 9 + i * 2) * 0.5 + Math.sin(t * 13 + i) * 0.5
    if (glow) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.8 + 0.2 * f
      ctx.drawImage(glow.c, x - 13, ground - 38)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#ff7a2d'
    ctx.fillRect(x, ground - 24, 2, 3)
    ctx.fillStyle = '#ffd56e'
    ctx.fillRect(x, ground - 25 - (f > 0.2 ? 1 : 0), 2, 2)
    ctx.fillStyle = '#fff1b0'
    ctx.fillRect(x + (f > 0 ? 1 : 0), ground - 26 - (f > 0.4 ? 1 : 0), 1, 1)
  }

  function draw(ctx, t, show) {
    ctx.imageSmoothingEnabled = false
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, w, h)
    if (backdrop) ctx.drawImage(backdrop, 0, 0)
    torches.forEach((x, i) => torch(ctx, x, t, i))

    for (const fly of flies) {
      const life = (fly.off + t * fly.speed) % 1
      const x = Math.round(fly.x + Math.sin(t * 0.8 + fly.phase) * 5)
      const y = Math.round(ground - 4 - life * (h * 0.45))
      const a = Math.sin(life * Math.PI) * (0.6 + 0.4 * Math.sin(t * 3 + fly.phase))
      ctx.globalAlpha = a * 0.25
      ctx.fillStyle = '#f2c14e'
      ctx.fillRect(x - 1, y - 1, 3, 3)
      ctx.globalAlpha = a
      ctx.fillStyle = '#fff1b0'
      ctx.fillRect(x, y, 1, 1)
    }
    ctx.globalAlpha = 1

    // The monster: one frame on the scratch canvas, landed at 2x with its feet on the ground.
    const foe = show.foe
    if (scratch && foe && foe.alpha > 0) {
      scratch.ctx.clearRect(0, 0, FOE_BOX, FOE_BOX)
      drawEnemy(scratch.ctx, 16, 28, { sprite: foe.sprite, anim: foe.anim, t, p: foe.p, facing: -1 })
      ctx.globalAlpha = foe.alpha
      // The tile's center is x 24, its feet y 43: at 2x, 48 and 88.
      ctx.drawImage(scratch.c, Math.round(foeX + foe.dx - 48), Math.round(ground + 2 + foe.dy - 88), FOE_BOX * 2, FOE_BOX * 2)
      ctx.globalAlpha = 1
    }

    // The hero: the game's sprite (56x46, feet near its bottom), facing right.
    const sprite = heroSprite(show.look, show.gear, show.pose)
    if (sprite) ctx.drawImage(sprite, Math.round(heroX + show.heroDx), ground - 44)

    // Sparks where a hit lands.
    for (const spark of show.sparks ?? []) {
      const a = 1 - spark.age
      if (a <= 0) continue
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + spark.seed
        const d = 3 + spark.age * 14
        ctx.globalAlpha = a
        ctx.fillStyle = i % 2 ? '#fff1b0' : '#f2c14e'
        ctx.fillRect(Math.round(spark.x + Math.cos(angle) * d), Math.round(spark.y + Math.sin(angle) * d * 0.7), i % 3 ? 1 : 2, 1)
      }
    }
    ctx.globalAlpha = 1
  }

  return { w, h, heroX, foeX, spark: { x: foeX - 8, y: ground - 22 }, draw }
}

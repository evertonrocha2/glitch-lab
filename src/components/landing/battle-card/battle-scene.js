import { drawEnemy } from '../../game/scene/actors.js'
import { heroSprite } from '../../game/hero/hero-cache.js'
import { rand } from '../pixel-sky/sky-painter.js'

// The battle's little arena, painted at 128x80 and shown at 3x: a forest clearing at night with two
// torches, the hero on the left and a monster on the right, drawn by the game's own renderers.
//
// createArena() returns { draw(ctx, t, show) } where show is what to draw this frame:
//   { look, gear, pose, heroDx, foe: { sprite, anim, p, dx, dy, alpha }, sparks: [{ x, y, age }] }

export const W = 128
export const H = 80
const GROUND = 68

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

// The still part: sky, far trees, the clearing's stones and grass.
function paintBackdrop() {
  const out = canvas(W, H)
  if (!out) return null
  const { ctx } = out
  const sky = ['#0c1222', '#111a30', '#16223c', '#1c2b48', '#233554']
  sky.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.fillRect(0, i * 8, W, 8)
  })
  ctx.fillStyle = '#2b3e5e'
  ctx.fillRect(0, 40, W, 6)
  // Stars.
  ctx.fillStyle = '#ffffff'
  for (let i = 0; i < 26; i++) {
    ctx.globalAlpha = 0.3 + rand(i, 61) * 0.6
    ctx.fillRect(Math.floor(rand(i, 62) * W), Math.floor(rand(i, 63) * 30), 1, 1)
  }
  ctx.globalAlpha = 1
  // Two rows of pines.
  for (const [color, base, size, salt] of [
    ['#16223a', 50, 16, 71],
    ['#0f1829', 56, 13, 72],
  ]) {
    ctx.fillStyle = color
    for (let x = -4; x < W + 4; x += 5 + Math.floor(rand(x, salt) * 6)) {
      const height = size * (0.6 + rand(x, salt + 1) * 0.6)
      for (let i = 0; i < height; i++) {
        const half = Math.floor(((height - i) / height) * height * 0.32)
        ctx.fillRect(x - half, base - i, half * 2 + 1, 1)
      }
    }
    ctx.fillRect(0, base, W, H - base)
  }
  // The clearing: dirt with stones, a lighter rim of grass.
  ctx.fillStyle = '#1d2433'
  ctx.fillRect(0, GROUND - 6, W, H - GROUND + 6)
  ctx.fillStyle = '#28324a'
  ctx.fillRect(0, GROUND - 6, W, 1)
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rand(i, 81) * W)
    const y = GROUND - 4 + Math.floor(rand(i, 82) * (H - GROUND + 3))
    ctx.fillStyle = rand(i, 83) > 0.5 ? '#2c3650' : '#151b28'
    ctx.fillRect(x, y, 2 + Math.floor(rand(i, 84) * 3), 1)
  }
  ctx.fillStyle = '#2f4a3a'
  for (let x = 0; x < W; x += 2) if (rand(x, 85) > 0.45) ctx.fillRect(x, GROUND - 7, 1, 1 + Math.floor(rand(x, 86) * 2))
  // Torch posts.
  for (const x of [4, W - 6]) {
    ctx.fillStyle = '#3b2a1c'
    ctx.fillRect(x, GROUND - 20, 2, 18)
    ctx.fillStyle = '#5a3f26'
    ctx.fillRect(x - 1, GROUND - 21, 4, 2)
  }
  return out.c
}

// A 48x48 scratch canvas for one monster frame, scaled 2x onto the arena.
const FOE_BOX = 48

export function createArena() {
  const backdrop = paintBackdrop()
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

  function torch(ctx, x, t, i) {
    const f = Math.sin(t * 9 + i * 2) * 0.5 + Math.sin(t * 13 + i) * 0.5
    if (glow) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.8 + 0.2 * f
      ctx.drawImage(glow.c, x - 13, GROUND - 38)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#ff7a2d'
    ctx.fillRect(x, GROUND - 24, 2, 3)
    ctx.fillStyle = '#ffd56e'
    ctx.fillRect(x, GROUND - 25 - (f > 0.2 ? 1 : 0), 2, 2)
    ctx.fillStyle = '#fff1b0'
    ctx.fillRect(x + (f > 0 ? 1 : 0), GROUND - 26 - (f > 0.4 ? 1 : 0), 1, 1)
  }

  function draw(ctx, t, show) {
    ctx.imageSmoothingEnabled = false
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, W, H)
    if (backdrop) ctx.drawImage(backdrop, 0, 0)
    torch(ctx, 4, t, 0)
    torch(ctx, W - 6, t, 1)

    // The monster: one frame on the scratch canvas, landed at 2x with its feet on the ground.
    const foe = show.foe
    if (scratch && foe && foe.alpha > 0) {
      scratch.ctx.clearRect(0, 0, FOE_BOX, FOE_BOX)
      drawEnemy(scratch.ctx, 16, 28, { sprite: foe.sprite, anim: foe.anim, t, p: foe.p, facing: -1 })
      ctx.globalAlpha = foe.alpha
      // The tile's center is x 24, its feet y 43: at 2x, 48 and 88.
      ctx.drawImage(scratch.c, Math.round(98 + foe.dx - 48), Math.round(GROUND + 2 + foe.dy - 88), FOE_BOX * 2, FOE_BOX * 2)
      ctx.globalAlpha = 1
    }

    // The hero: the game's sprite (56x46, feet near its bottom), facing right.
    const sprite = heroSprite(show.look, show.gear, show.pose)
    if (sprite) ctx.drawImage(sprite, Math.round(4 + show.heroDx), GROUND - 44)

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

  return { draw }
}

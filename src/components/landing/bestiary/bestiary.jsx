import { useEffect, useRef, useState } from 'react'
import { ENEMIES } from '../../../../shared/game/enemies.js'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import { drawEnemy, ENEMY_SPRITES } from '../../game/scene/actors.js'
import { useReducedMotion } from '../../game/use-reduced-motion.js'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import ShaderBackdrop from '../../ui/shader/shader-backdrop.jsx'
import SectionHead, { WRAP } from '../section-head/section-head.jsx'
import { useInView } from '../use-in-view.js'

// Each monster with its Forest stats (the first enemy drawn with that sprite).
const MONSTERS = ENEMY_SPRITES.map((sprite) => {
  const enemy = ENEMIES.find((e) => e.sprite === sprite)
  return { sprite, element: enemy?.element ?? 'physical', hp: enemy?.base.hp ?? 60, attack: enemy?.base.attack ?? 15, speed: enemy?.base.attackSpeed ?? 1, boss: Boolean(enemy?.boss) }
})
const MAX = { hp: Math.max(...MONSTERS.map((m) => m.hp)), attack: Math.max(...MONSTERS.map((m) => m.attack)), speed: Math.max(...MONSTERS.map((m) => m.speed)) }

const ELEMENT_COLOR = { physical: '#c9ccd4', poison: '#6fe39a', fire: '#ff7a3d', ice: '#7fd0ff', lightning: '#f2e14e' }
const ELEMENT_GLYPH = { physical: 'physical', poison: 'poison', fire: 'fire', ice: 'ice', lightning: 'bolt' }

// How long the viewer's actions last, in seconds.
const ACT = { hurt: 0.45, attack: 0.6, death: 0.9 }
const FPS_MS = 1000 / 20

// One monster frame: drawn on a 48x48 scratch canvas, then scaled onto `ctx` with crisp pixels.
// Small monsters show the 32px around their tile, bosses the whole 48px they spill into, so both
// fill the frame (the canvases are 96 and 288 wide: whole multiples of 32 and 48).
// Each monster's own box: the pixels its idle loop really covers, measured once. A bat is 9px wide
// and a boss 30, so drawing them all at one scale left some tiny and some huge.
const fits = new Map()
function fitOf(scratch, sprite) {
  if (fits.has(sprite)) return fits.get(sprite)
  let x0 = 48
  let y0 = 48
  let x1 = -1
  let y1 = -1
  for (const t of [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5]) {
    scratch.clearRect(0, 0, 48, 48)
    drawEnemy(scratch, 16, 28, { sprite, anim: 'idle', t, p: 0, facing: -1 })
    const data = scratch.getImageData(0, 0, 48, 48).data
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        if (data[(y * 48 + x) * 4 + 3] === 0) continue
        x0 = Math.min(x0, x)
        y0 = Math.min(y0, y)
        x1 = Math.max(x1, x)
        y1 = Math.max(y1, y)
      }
    }
  }
  const fit = x1 < 0 ? { x0: 8, y0: 14, w: 32, h: 32 } : { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
  fits.set(sprite, fit)
  return fit
}

// One monster frame, scaled by a whole number so its box fills about 80% of the canvas, centered,
// standing on the same line in every tile. Attacks and hits move it around that spot.
function paintMonster(scratch, ctx, sprite, anim, t, p) {
  const fit = fitOf(scratch, sprite)
  scratch.clearRect(0, 0, 48, 48)
  drawEnemy(scratch, 16, 28, { sprite, anim, t, p, facing: -1 })
  const cw = ctx.canvas.width
  const ch = ctx.canvas.height
  const s = Math.max(1, Math.floor(Math.min((cw * 0.8) / fit.w, (ch * 0.74) / fit.h)))
  const ox = Math.round((cw - fit.w * s) / 2 - fit.x0 * s)
  const oy = Math.round(ch * 0.88 - fit.h * s - fit.y0 * s)
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, cw, ch)
  ctx.drawImage(scratch.canvas, 0, 0, 48, 48, ox, oy, 48 * s, 48 * s)
}

function scratchCanvas() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 48
  canvas.height = 48
  try {
    return canvas.getContext('2d', { willReadFrequently: true })
  } catch {
    return null
  }
}

// The bestiary: every monster of the Glitch World, alive. Pick one to see it big with its stats,
// hit it or beat it. All the canvases share one loop at 20 frames a second, only while on screen.
export default function Bestiary() {
  const { t } = useI18n()
  const reduced = useReducedMotion()
  const section = useRef(null)
  const live = useInView(section) && !reduced
  const [picked, setPicked] = useState(0)
  const [hits, setHits] = useState(0)
  const big = useRef(null)
  const thumbs = useRef([])
  const action = useRef(null) // { anim, at }
  const clock = useRef(null) // seconds on the loop's clock
  const pickedRef = useRef(0)
  pickedRef.current = picked

  useEffect(() => {
    const scratch = scratchCanvas()
    if (!scratch) return undefined
    const start = performance.now()
    const paintAll = (now) => {
      const t = reduced ? 0 : (now - start) / 1000
      thumbs.current.forEach((canvas, i) => {
        const ctx = canvas?.getContext?.('2d')
        if (ctx) paintMonster(scratch, ctx, MONSTERS[i].sprite, 'idle', t + i * 0.37, 0)
      })
      const ctx = big.current?.getContext?.('2d')
      if (!ctx) return
      let anim = 'idle'
      let p = 0
      const act = action.current
      if (act) {
        const q = (t - act.at) / ACT[act.anim]
        if (q >= 1 && act.anim === 'death') {
          // Beaten: it comes back after a breath.
          if (q > 1.6) action.current = null
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
          return
        }
        if (q >= 1) action.current = null
        else {
          anim = act.anim
          p = q
        }
      }
      paintMonster(scratch, ctx, MONSTERS[pickedRef.current].sprite, anim, t, p)
    }
    clock.current = () => (performance.now() - start) / 1000
    if (!live) {
      paintAll(performance.now())
      return undefined
    }
    let frame = 0
    let last = 0
    const loop = (now) => {
      frame = requestAnimationFrame(loop)
      if (last && now - last < FPS_MS - 2) return
      last = now
      paintAll(now)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
    // biome-ignore lint/correctness/useExhaustiveDependencies: picked is read through a ref; a pick repaints once below.
  }, [live, reduced, picked])

  function act(anim) {
    if (anim === 'hurt') setHits((n) => n + 1)
    action.current = { anim, at: clock.current ? clock.current() : 0 }
  }

  const monster = MONSTERS[picked]
  const name = (sprite) => t(`landing.v3.foe.${sprite}`)
  const stats = [
    { id: 'hp', value: monster.hp, max: MAX.hp, color: 'var(--lp-danger)' },
    { id: 'attack', value: monster.attack, max: MAX.attack, color: 'var(--lp-ember)' },
    { id: 'speed', value: monster.speed, max: MAX.speed, color: 'var(--lp-mana)' },
  ]

  return (
    <section ref={section} id="bestiary" aria-labelledby="bestiary-title" className="relative scroll-mt-16 overflow-hidden py-20 sm:py-28">
      <ShaderBackdrop kind="abyss" />
      <div aria-hidden="true" className="lp-abyss-scrim pointer-events-none absolute inset-0 z-1" />
      <div className={`${WRAP} relative z-2`}>
        <SectionHead id="bestiary-title" title={t('landing.v3.bestiary.title')} body={t('landing.v3.bestiary.body', { count: MONSTERS.length })} />
        <div className="mt-12 grid items-start gap-7 sm:mt-14 lg:grid-cols-[1fr_1fr]">
          <div className="lp-frame lp-reveal bg-[rgb(20_26_26/0.78)] p-4 backdrop-blur-sm sm:p-5" style={{ '--el': ELEMENT_COLOR[monster.element] }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-pixel text-2xl leading-none sm:text-[28px]" aria-live="polite">
                {name(monster.sprite)}
              </h3>
              <span className="flex gap-1.5">
                {monster.boss ? (
                  <span className="lp-px-tag" style={{ '--el': 'var(--lp-legendary)' }}>
                    {t('landing.v3.bestiary.boss')}
                  </span>
                ) : null}
                <span className="lp-px-tag">
                  <PixelGlyph name={ELEMENT_GLYPH[monster.element]} className="h-2.5 w-auto" />
                  {t(`landing.v3.element.${monster.element}`)}
                </span>
              </span>
            </div>
            <div className="lp-lair relative mt-4 grid place-items-center overflow-hidden">
              <canvas
                ref={big}
                width={288}
                height={288}
                role="img"
                aria-label={name(monster.sprite)}
                className="relative z-1 block size-[min(100%,288px)]"
                style={{ imageRendering: 'pixelated' }}
              />
              {hits > 0 && !reduced ? (
                <span key={hits} aria-hidden="true" data-go="" className="lp-pop absolute top-[24%] right-[22%] z-2 font-pixel text-xl text-(--lp-gold) [text-shadow:2px_2px_0_var(--lp-void)]">
                  -{12 + ((hits * 7) % 19)}
                </span>
              ) : null}
            </div>
            <p className="mt-4 min-h-12 text-[15px] leading-relaxed text-[#cfd4dc]">{t(`landing.v3.lore.${monster.sprite}`)}</p>
            <dl className="mt-4 grid gap-2">
              {stats.map((stat) => (
                <div key={stat.id} className="grid grid-cols-[88px_1fr_auto] items-center gap-3 text-xs">
                  <dt className="text-(--lp-muted)">{t(`landing.v3.bestiary.stat.${stat.id}`)}</dt>
                  <span aria-hidden="true" className="h-2.5 bg-(--lp-inset) shadow-[0_0_0_1px_#333b49]">
                    <i className="block h-full transition-[width] duration-500" style={{ width: `${Math.max(8, (stat.value / stat.max) * 100)}%`, background: stat.color }} />
                  </span>
                  <dd className="w-10 text-right text-(--lp-text)">{stat.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => act('hurt')} className="lp-btn lp-btn-sm lp-btn-ghost">
                <PixelGlyph name="bolt" className="size-3.5" />
                {t('landing.v3.bestiary.hit')}
              </button>
              <button type="button" onClick={() => act('attack')} className="lp-btn lp-btn-sm lp-btn-ghost">
                <PixelGlyph name="heart" className="size-3.5 text-(--lp-danger)" />
                {t('landing.v3.bestiary.provoke')}
              </button>
              <button type="button" onClick={() => act('death')} className="lp-btn lp-btn-sm lp-btn-ghost">
                <PixelGlyph name="tick" className="h-3 w-3.5 text-(--lp-ok)" />
                {t('landing.v3.bestiary.beat')}
              </button>
            </div>
          </div>

          {/* One grid of equal squares, joined by hairlines. The squares left over in the last row are
              monsters still to find, so the grid always closes (3 columns: 15 squares, 4: 16). */}
          <ul aria-label={t('landing.v3.bestiary.list')} className="lp-grid lp-reveal grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
            {MONSTERS.map((m, i) => (
              <li key={m.sprite}>
                <button
                  type="button"
                  aria-pressed={picked === i}
                  onClick={() => {
                    setPicked(i)
                    action.current = null
                  }}
                  className="lp-grid-cell lp-mon relative flex aspect-square w-full flex-col items-center justify-end gap-1.5 px-2 pb-3"
                  style={{ '--el': ELEMENT_COLOR[m.element] }}
                >
                  {m.boss ? (
                    <span className="lp-px-tag lp-px-tag-sm absolute top-2.5 right-2.5" style={{ '--el': 'var(--lp-legendary)' }}>
                      {t('landing.v3.bestiary.boss')}
                    </span>
                  ) : null}
                  <canvas
                    ref={(node) => {
                      thumbs.current[i] = node
                    }}
                    width={96}
                    height={96}
                    aria-hidden="true"
                    className="block size-[72%]"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <span className="max-w-full truncate font-pixel text-[11px] leading-tight sm:text-xs">{name(m.sprite)}</span>
                </button>
              </li>
            ))}
            {[0, 1, 2].map((n) => (
              <li key={`unknown-${n}`} aria-hidden="true" className={n === 2 ? 'hidden sm:block lg:hidden xl:block' : ''}>
                <span className="lp-grid-cell flex aspect-square w-full items-center justify-center font-pixel text-3xl text-white/12">?</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

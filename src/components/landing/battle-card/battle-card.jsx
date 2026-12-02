import { useEffect, useId, useRef, useState } from 'react'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import { useReducedMotion } from '../../game/use-reduced-motion.js'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import { WRAP } from '../section-head/section-head.jsx'
import { useInView } from '../use-in-view.js'
import { answer, FOES, LEVEL_XP, newBattle, questionsFor } from './battle.js'
import { BEAT, frameOf } from './battle-frames.js'
import { createArena } from './battle-scene.js'

// The hero: a real Glitch World hero with a show-off kit.
const LOOK = { skin: 1, hairStyle: 2, hairColor: 3, eyeStyle: 1, eyeColor: 1, outfit: 0 }
const GEAR = {
  weapon: { b: 'espada', r: 'legendary' },
  chest: { b: 'armadura', r: 'epic' },
  offhand: { b: 'escudo', r: 'rare' },
  boots: { b: 'botas', r: 'rare' },
  amulet: { b: 'amuleto', r: 'legendary' },
}

// Between an answer and the next question.
const NEXT_MS = 1100
// Nobody clicked yet: it plays itself this often while on screen.
const AUTO_MS = 3800
// After a click it waits this long before playing itself again.
const QUIET_MS = 12000

// CSS pixels per art pixel: 4 on a wide screen, 3 on a phone.
const pixelSize = (width) => (width < 640 ? 3 : 4)

// The landing's playable battle, as wide as the page: a night clearing where the hero and a monster
// face off, with the section's title in the sky above them (`heading`), and under it a panel with the
// monster, the streak, the question and its three answers side by side. A right answer is a hit, a
// wrong one lets the monster hit back. Untouched, it plays itself while on screen; it draws only
// while on screen, and reduced motion keeps still poses and never plays itself.
export default function BattleCard({ heading = null }) {
  const { t, locale } = useI18n()
  const questions = questionsFor(locale)
  const box = useRef(null)
  const canvasRef = useRef(null)
  const reduced = useReducedMotion()
  const live = useInView(box)
  const [battle, setBattle] = useState(newBattle)
  const [result, setResult] = useState(null) // { choice, outcome, gained, levelUp, n }
  const [auto, setAuto] = useState(null) // the answer the card is "pressing" by itself
  const [size, setSize] = useState({ w: 0, h: 0 })
  const questionId = useId()
  const quietUntil = useRef(0)
  const stage = useRef(null)
  const beat = useRef(null)
  // Beats are timed on one clock that starts with the card.
  const clock = useRef(0)
  if (!clock.current && typeof performance !== 'undefined') clock.current = performance.now()
  const seconds = () => (performance.now() - clock.current) / 1000
  const prevFoe = useRef(FOES[0].sprite)
  const battleRef = useRef(battle)
  battleRef.current = battle
  const resultRef = useRef(result)
  resultRef.current = result

  const question = questions[battle.q % questions.length]
  const foe = FOES[battle.foe]
  const foeName = t(`landing.v3.foe.${foe.sprite}`)

  // The art is drawn to the stage's own shape, a few CSS pixels per art pixel.
  useEffect(() => {
    const el = stage.current
    if (!el) return undefined
    const measure = () => {
      const box = el.getBoundingClientRect()
      if (!box.width || !box.height) return
      const px = pixelSize(box.width)
      const w = Math.round(box.width / px)
      const h = Math.round(box.height / px)
      setSize((current) => (current.w === w && current.h === h ? current : { w, h }))
    }
    measure()
    const watcher = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    watcher?.observe(el)
    return () => watcher?.disconnect()
  }, [])

  // The arena, redrawn every frame while on screen (30 fps).
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext?.('2d')
    if (!ctx || !size.w) return undefined
    canvas.width = size.w
    canvas.height = size.h
    const arena = createArena({ w: size.w, h: size.h })
    let frame = 0
    let last = 0
    const paint = () => {
      const time = seconds()
      const current = beat.current
      // A beaten monster stays gone until the next one drops in (set when the battle moves on).
      if (current && current.kind !== 'die' && time - current.at > (BEAT[current.kind] ?? 1) + 0.05) beat.current = null
      arena.draw(ctx, reduced ? 0 : time, frameOf(beat.current, time, FOES[battleRef.current.foe].sprite, prevFoe.current, LOOK, GEAR, arena.spark))
    }
    if (!live || reduced) {
      paint()
      return undefined
    }
    const loop = (now) => {
      frame = requestAnimationFrame(loop)
      if (last && now - last < 31) return
      last = now
      paint()
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
    // biome-ignore lint/correctness/useExhaustiveDependencies: seconds reads a ref.
  }, [live, reduced, size])

  function choose(choice, byHand) {
    if (resultRef.current) return
    if (byHand) quietUntil.current = Date.now() + QUIET_MS
    const before = battleRef.current
    const outcome = answer(before, choice, questions)
    prevFoe.current = FOES[before.foe].sprite
    beat.current = reduced ? null : { kind: outcome.outcome === 'kill' ? 'die' : outcome.outcome === 'hit' ? 'hit' : 'miss', at: seconds() }
    setResult({ choice, ...outcome, n: (resultRef.current?.n ?? 0) + 1 })
    // A hit shakes the arena as the blow lands.
    if (!reduced && outcome.outcome !== 'miss') {
      stage.current?.animate?.(
        [{ translate: '0 0' }, { translate: '-4px 1px' }, { translate: '4px -1px' }, { translate: '-2px 0' }, { translate: '2px 1px' }, { translate: '0 0' }],
        { duration: 340, delay: 200, easing: 'steps(5, end)' },
      )
    }
    setAuto(null)
    setTimeout(() => {
      battleRef.current = outcome.state
      if (outcome.outcome === 'kill' && !reduced) beat.current = { kind: 'spawn', at: seconds() }
      setBattle(outcome.state)
      setResult(null)
    }, reduced ? 1600 : NEXT_MS)
  }

  // Plays itself while on screen and nobody is playing.
  useEffect(() => {
    if (!live || reduced) return undefined
    const id = setInterval(() => {
      if (Date.now() < quietUntil.current || resultRef.current) return
      const q = questions[battleRef.current.q % questions.length]
      setAuto(q.answer)
      setTimeout(() => choose(q.answer, false), 420)
    }, AUTO_MS)
    return () => clearInterval(id)
    // choose reads refs only; the interval restarts when the card shows or hides.
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  }, [live, reduced, questions])

  const number = new Intl.NumberFormat(locale)
  // Bars move as soon as the answer lands; the question and monster change a beat later.
  const shown = result ? result.state : battle
  const foeHp = result ? (result.outcome === 'kill' ? 0 : result.state.foeHp) : battle.foeHp
  const xpShare = (shown.xp / LEVEL_XP) * 100
  const log = result
    ? result.outcome === 'miss'
      ? t('landing.v3.battle.miss', { foe: foeName, answer: question.options[question.answer] })
      : result.outcome === 'kill'
        ? t('landing.v3.battle.kill', { foe: foeName, xp: result.gained })
        : t('landing.v3.battle.hit', { subject: question.subject, foe: foeName, xp: result.gained })
    : t('landing.v3.battle.prompt')

  return (
    <div ref={box} role="group" aria-label={t('landing.v3.battle.label')}>
      {/* The fight, across the whole width, with the title in the sky above it. */}
      <div ref={stage} className="relative h-[500px] overflow-hidden sm:h-[460px] lg:h-[540px]">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={t('landing.v3.battle.scene', { foe: foeName })}
          className="absolute inset-0 block size-full"
          style={{ imageRendering: 'pixelated' }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#101318_0%,transparent_16%,transparent_78%,#101318_100%)]" />
        {heading ? <div className="absolute inset-x-0 top-[9%] px-4 text-center sm:top-[11%]">{heading}</div> : null}
        {result?.outcome === 'miss' ? <span key={result.n} aria-hidden="true" className="lp-flash-red absolute inset-0" /> : null}
        {result && result.outcome !== 'miss' ? (
          <p aria-hidden="true" data-go="" className="lp-pop absolute bottom-[42%] left-[55%] font-pixel text-2xl text-(--lp-gold) tabular-nums [text-shadow:0_2px_14px_rgb(0_0_0/0.85)] sm:text-3xl">
            +{result.gained} XP
          </p>
        ) : null}
        {result?.levelUp ? (
          <p aria-hidden="true" className="lp-levelup absolute inset-x-0 bottom-[30%] mx-auto w-fit rounded-full bg-(--lp-gold) px-4 py-1.5 font-semibold text-[#2a1606]">
            {t('landing.v3.battle.levelUp')}
          </p>
        ) : null}
      </div>

      {/* The panel under the fight: who you face, the question and the three answers. */}
      <div className={`${WRAP} relative z-2 -mt-6 sm:-mt-28`}>
        <div className="lp-glass mx-auto max-w-[1040px] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-white/8 pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="truncate font-pixel text-lg text-white">{foeName}</span>
              <span
                role="img"
                aria-label={t('landing.v3.battle.foeHp', { foe: foeName, hp: foeHp, max: foe.hp })}
                className="h-1.5 w-24 overflow-hidden rounded-full bg-white/12"
              >
                <i className="block h-full rounded-full bg-[#ff5a6e] transition-[width] duration-500" style={{ width: `${(foeHp / foe.hp) * 100}%` }} />
              </span>
              <span className="text-xs text-(--lp-muted) tabular-nums">{t('landing.v3.battle.foeCount', { n: battle.foe + 1, total: FOES.length })}</span>
            </div>
            <div className="flex items-center gap-4">
              {shown.streak >= 2 ? (
                <span key={shown.streak} className="lp-streak rounded-full bg-[rgb(242_193_78/0.14)] px-3 py-1 text-xs font-semibold text-(--lp-gold-hi)">
                  {t('landing.v3.battle.streak', { n: shown.streak })}
                </span>
              ) : null}
              <span className="flex items-center gap-2.5 text-xs text-(--lp-muted)">
                <span className="font-semibold text-white">{t('landing.v2.card.level', { n: shown.level })}</span>
                <span aria-hidden="true" className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10">
                  <i className="block h-full rounded-full bg-linear-to-r from-(--lp-gold-dark) to-(--lp-gold) transition-[width] duration-700" style={{ width: `${xpShare.toFixed(1)}%` }} />
                </span>
                <span className="tabular-nums">
                  {number.format(shown.xp)} / {number.format(LEVEL_XP)} XP
                </span>
              </span>
            </div>
          </div>

          <div role="group" aria-labelledby={questionId} className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.45fr] lg:items-center">
            <div>
              <p className="text-sm font-medium text-(--lp-gold)">{question.subject}</p>
              <p id={questionId} className="mt-1.5 font-pixel text-2xl leading-tight text-white sm:text-[28px]">
                {question.q}
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {question.options.map((option, i) => {
                const right = i === question.answer
                const state = result ? (right ? 'right' : i === result.choice ? 'wrong' : 'idle') : auto === i ? 'press' : 'idle'
                return (
                  <button key={`${battle.q}-${option}`} type="button" disabled={Boolean(result)} onClick={() => choose(i, true)} data-state={state} className="lp-choice lp-choice-lg">
                    <span aria-hidden="true" className="lp-choice-key">
                      {'ABC'[i]}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{option}</span>
                    {state === 'right' ? <PixelGlyph name="tick" className="h-2.5 w-3 text-[#6fe39a]" /> : null}
                  </button>
                )
              })}
            </div>
          </div>
          <p
            aria-live="polite"
            className={`mt-4 min-h-5 text-sm leading-snug ${result?.outcome === 'miss' ? 'text-[#ffb3bf]' : result ? 'text-[#a8f0c2]' : 'text-(--lp-muted)'}`}
          >
            {log}
          </p>
        </div>
      </div>
    </div>
  )
}

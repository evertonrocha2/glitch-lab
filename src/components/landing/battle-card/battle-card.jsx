import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import { useReducedMotion } from '../../game/use-reduced-motion.js'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import { useInView } from '../use-in-view.js'
import { answer, FOES, LEVEL_XP, newBattle, questionsFor } from './battle.js'
import { BEAT, frameOf } from './battle-frames.js'
import { createArena, H, W } from './battle-scene.js'

// The hero in the landing's first screen: a real Glitch World hero with a show-off kit.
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

// The hero card in the hero: a little battle you can play. Each question has three answers; a right
// one is a hit, a wrong one lets the monster hit back. Untouched, it plays itself while on screen.
// It draws only while on screen; reduced motion keeps still poses and never plays itself.
export default function BattleCard() {
  const { t, locale } = useI18n()
  const questions = questionsFor(locale)
  const box = useRef(null)
  const canvasRef = useRef(null)
  const reduced = useReducedMotion()
  const live = useInView(box)
  const [battle, setBattle] = useState(newBattle)
  const [result, setResult] = useState(null) // { choice, outcome, gained, levelUp, n }
  const [auto, setAuto] = useState(null) // the answer the card is "pressing" by itself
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

  // The arena, redrawn every frame while on screen (30 fps).
  useEffect(() => {
    const ctx = canvasRef.current?.getContext?.('2d')
    if (!ctx) return undefined
    const arena = createArena()
    let frame = 0
    let last = 0
    const paint = () => {
      const time = seconds()
      const current = beat.current
      // A beaten monster stays gone until the next one drops in (set when the battle moves on).
      if (current && current.kind !== 'die' && time - current.at > (BEAT[current.kind] ?? 1) + 0.05) beat.current = null
      arena.draw(ctx, reduced ? 0 : time, frameOf(beat.current, time, FOES[battleRef.current.foe].sprite, prevFoe.current, LOOK, GEAR))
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
  }, [live, reduced])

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
        [{ translate: '0 0' }, { translate: '-3px 1px' }, { translate: '3px -1px' }, { translate: '-2px 0' }, { translate: '2px 1px' }, { translate: '0 0' }],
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
    <aside ref={box} aria-label={t('landing.v3.battle.label')} className="w-full max-w-[440px] justify-self-start lg:justify-self-end">
      <div className="lp-glass p-2.5 sm:p-3">
        {/* The fight: the pixel scene, with the monster and the level laid over its top edge. */}
        <div ref={stage} className="relative overflow-hidden rounded-[10px]">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            role="img"
            aria-label={t('landing.v3.battle.scene', { foe: foeName })}
            className="block aspect-[8/5] w-full"
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-linear-to-b from-[rgb(8_10_16/0.7)] to-transparent px-3.5 pt-3 pb-6">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{foeName}</p>
              <div
                role="img"
                aria-label={t('landing.v3.battle.foeHp', { foe: foeName, hp: foeHp, max: foe.hp })}
                className="mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-white/15"
              >
                <i className="block h-full rounded-full bg-[#ff5a6e] transition-[width] duration-500" style={{ width: `${(foeHp / foe.hp) * 100}%` }} />
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white/90 tabular-nums backdrop-blur-sm">
              {t('landing.v2.card.level', { n: shown.level })}
            </span>
          </div>
          {result?.outcome === 'miss' ? <span key={result.n} aria-hidden="true" className="lp-flash-red absolute inset-0" /> : null}
          {result && result.outcome !== 'miss' ? (
            <p aria-hidden="true" data-go="" className="lp-pop absolute top-[34%] right-[12%] text-lg font-semibold text-(--lp-gold) tabular-nums [text-shadow:0_2px_12px_rgb(0_0_0/0.8)]">
              +{result.gained} XP
            </p>
          ) : null}
          {result?.levelUp ? (
            <p aria-hidden="true" className="lp-levelup absolute inset-x-0 top-[44%] mx-auto w-fit rounded-full bg-(--lp-gold) px-3 py-1 text-sm font-semibold text-[#2a1606]">
              {t('landing.v3.battle.levelUp')}
            </p>
          ) : null}
        </div>

        <fieldset className="px-1.5 pt-4">
          <legend className="block w-full px-1.5">
            <span className="block text-xs font-medium text-(--lp-arcane-hi)">{question.subject}</span>
            <span className="mt-1 block text-[17px] leading-snug font-medium text-white">{question.q}</span>
          </legend>
          <div className="mt-3 grid gap-1.5">
            {question.options.map((option, i) => {
              const right = i === question.answer
              const state = result ? (right ? 'right' : i === result.choice ? 'wrong' : 'idle') : auto === i ? 'press' : 'idle'
              return (
                <button key={`${battle.q}-${option}`} type="button" disabled={Boolean(result)} onClick={() => choose(i, true)} data-state={state} className="lp-choice">
                  <span aria-hidden="true" className="lp-choice-key">
                    {'ABC'[i]}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{option}</span>
                  {state === 'right' ? <PixelGlyph name="tick" className="h-2.5 w-3 text-[#6fe39a]" /> : null}
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="px-3 pt-3.5 pb-1.5">
          <p aria-live="polite" className={`min-h-5 text-[13px] leading-snug ${result?.outcome === 'miss' ? 'text-[#ffb3bf]' : result ? 'text-[#a8f0c2]' : 'text-(--lp-muted)'}`}>
            {log}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span className="text-xs font-medium text-(--lp-muted)">XP</span>
            <span aria-hidden="true" className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
              <i className="block h-full rounded-full bg-linear-to-r from-(--lp-arcane-deep) to-(--lp-arcane-hi) transition-[width] duration-700" style={{ width: `${xpShare.toFixed(1)}%` }} />
            </span>
            <span className="text-xs text-(--lp-muted) tabular-nums">
              {number.format(shown.xp)} / {number.format(LEVEL_XP)}
            </span>
          </div>
        </div>
      </div>
    </aside>
  )
}

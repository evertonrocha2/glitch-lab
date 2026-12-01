import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import { useReducedMotion } from '../../game/use-reduced-motion.js'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import { useInView } from '../use-in-view.js'
import { answer, FOES, LEVEL_XP, newBattle, questionsFor } from './battle.js'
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

// How long each beat lasts, in seconds.
const BEAT = { hit: 0.6, miss: 0.7, die: 0.9, spawn: 0.5 }
// Between an answer and the next question.
const NEXT_MS = 1100
// Nobody clicked yet: it plays itself this often while on screen.
const AUTO_MS = 3800
// After a click it waits this long before playing itself again.
const QUIET_MS = 12000

const clamp01 = (v) => Math.max(0, Math.min(1, v))

// What to draw at time t of the current beat.
function frameOf(beat, t, foeSprite, prevSprite) {
  const show = { look: LOOK, gear: GEAR, pose: Math.floor(t * 2) % 2 ? 'idle1' : 'idle0', heroDx: 0, sparks: [], foe: { sprite: foeSprite, anim: 'idle', p: 0, dx: 0, dy: 0, alpha: 1 } }
  if (!beat) return show
  const p = clamp01((t - beat.at) / (BEAT[beat.kind] ?? 1))
  if (beat.kind === 'hit' || beat.kind === 'die') {
    // The hero lunges, swings and steps back; the blow lands a third of the way in.
    const swing = clamp01(p / (beat.kind === 'die' ? 0.62 : 0.95))
    show.heroDx = Math.sin(Math.min(1, swing) * Math.PI) * 34
    show.pose = swing < 0.25 ? 'atk1' : swing < 0.5 ? 'atk2' : swing < 0.8 ? 'atk3' : show.pose
    const hit = clamp01((swing - 0.35) / 0.5)
    if (swing >= 0.35 && swing < 1) show.sparks = [{ x: 90, y: 46, age: hit, seed: beat.at }]
    if (beat.kind === 'die') {
      show.foe = { sprite: prevSprite, anim: p < 0.3 ? 'hurt' : 'death', p: p < 0.3 ? p / 0.3 : (p - 0.3) / 0.7, dx: 0, dy: 0, alpha: 1 }
      if (p >= 1) show.foe = { sprite: foeSprite, anim: 'idle', p: 0, dx: 0, dy: -30, alpha: 0 }
    } else if (swing >= 0.35) {
      show.foe.anim = 'hurt'
      show.foe.p = hit
    }
  } else if (beat.kind === 'miss') {
    // The monster lunges at the hero, who flinches.
    show.foe.anim = 'attack'
    show.foe.p = p
    show.foe.dx = -Math.sin(p * Math.PI) * 30
    if (p > 0.35 && p < 0.8) show.pose = 'hurt'
  } else if (beat.kind === 'spawn') {
    // The next monster drops in.
    const q = clamp01(p)
    show.foe.dy = -(1 - q) * (1 - q) * 34
    show.foe.alpha = q
  }
  return show
}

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
      arena.draw(ctx, reduced ? 0 : time, frameOf(beat.current, time, FOES[battleRef.current.foe].sprite, prevFoe.current))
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
      <div className="lp-frame lp-battle bg-[rgb(28_33_44/0.82)] p-3.5 backdrop-blur-md sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-pixel text-lg leading-none text-(--lp-text)">{foeName}</p>
            <div aria-label={t('landing.v3.battle.foeHp', { foe: foeName, hp: foeHp, max: foe.hp })} role="img" className="mt-2 flex gap-1">
              {Array.from({ length: foe.hp }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: hp pips never move.
                <i key={i} className={`block h-2.5 w-6 transition-colors duration-300 border border-(--lp-void) ${i < foeHp ? 'bg-(--lp-danger) shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]' : 'bg-(--lp-inset)'}`} />
              ))}
            </div>
          </div>
          <span className="shrink-0 bg-(--lp-gold) px-[7px] pt-[5px] pb-1 font-pixel text-sm leading-none text-[#2a1606] shadow-[inset_-2px_-2px_0_var(--lp-gold-dark),inset_2px_2px_0_var(--lp-gold-hi)]">
            {t('landing.v2.card.level', { n: shown.level })}
          </span>
        </div>

        <div ref={stage} className="lp-inset relative mt-3 overflow-hidden">
          {result?.outcome === 'miss' ? <span key={result.n} aria-hidden="true" className="lp-flash-red absolute inset-0 z-1" /> : null}
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            role="img"
            aria-label={t('landing.v3.battle.scene', { foe: foeName })}
            className="block aspect-[8/5] w-full"
            style={{ imageRendering: 'pixelated' }}
          />
          {result && result.outcome !== 'miss' ? (
            <p aria-hidden="true" data-go="" className="lp-pop absolute top-[18%] right-[14%] font-pixel text-xl text-(--lp-gold) [text-shadow:2px_2px_0_var(--lp-void)]">
              +{result.gained} XP
            </p>
          ) : null}
          {result?.outcome === 'miss' ? (
            <p aria-hidden="true" data-go="" className="lp-pop absolute top-[22%] left-[16%] font-pixel text-xl text-(--lp-danger) [text-shadow:2px_2px_0_var(--lp-void)]">
              -18
            </p>
          ) : null}
          {result?.levelUp ? (
            <p aria-hidden="true" className="lp-levelup absolute inset-x-0 top-[38%] text-center font-pixel text-2xl text-(--lp-gold-hi) [text-shadow:0_0_18px_rgb(242_193_78/0.8),2px_2px_0_var(--lp-void)]">
              {t('landing.v3.battle.levelUp')}
            </p>
          ) : null}
        </div>

        <fieldset className="mt-3">
          <legend className="flex w-full items-center gap-2 font-medium leading-snug text-(--lp-text)">
            <span className="shrink-0 border border-(--lp-line) px-1.5 py-[3px] font-mono text-[11px] leading-none tracking-[0.04em] text-(--lp-arcane-hi)">
              {question.subject}
            </span>
            <span className="min-w-0">{question.q}</span>
          </legend>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {question.options.map((option, i) => {
              const right = i === question.answer
              const state = result ? (right ? 'right' : i === result.choice ? 'wrong' : 'idle') : auto === i ? 'press' : 'idle'
              return (
                <button
                  key={`${battle.q}-${option}`}
                  type="button"
                  disabled={Boolean(result)}
                  onClick={() => choose(i, true)}
                  data-state={state}
                  className="lp-answer min-h-11 px-2 py-2 font-mono text-[13px] leading-tight"
                >
                  {state === 'right' && <PixelGlyph name="tick" className="mr-1.5 size-3" />}
                  {option}
                </button>
              )
            })}
          </div>
        </fieldset>

        <p aria-live="polite" className="lp-inset mt-3 flex min-h-10 items-center gap-2 px-3 py-2 font-mono text-xs leading-snug text-(--lp-muted)">
          <PixelGlyph name={result?.outcome === 'miss' ? 'bolt' : 'rune'} className={`size-3 ${result?.outcome === 'miss' ? 'text-(--lp-danger)' : 'text-(--lp-gold)'}`} />
          <span>{log}</span>
        </p>

        <div className="lp-bar mt-2.5" style={{ '--v': `${xpShare.toFixed(1)}%`, '--c': 'linear-gradient(90deg, #4f7aa6, #6f9bc6)' }}>
          <i />
          <span>
            <b className="font-normal">XP</b>
            <b className="font-normal">
              {number.format(shown.xp)} / {number.format(LEVEL_XP)}
            </b>
          </span>
        </div>
      </div>
    </aside>
  )
}

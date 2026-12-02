import { useCallback, useEffect, useRef, useState } from 'react'
import { ARENA_HEARTS, foeHp } from '../../../shared/arena.js'
import QuestionText from '../../components/exams/question-text/question-text.jsx'
import { useReducedMotion } from '../../components/game/use-reduced-motion.js'
import { FOES } from '../../components/landing/battle-card/battle.js'
import { BEAT, frameOf } from '../../components/landing/battle-card/battle-frames.js'
import { createArena, H, W } from '../../components/landing/battle-card/battle-scene.js'
import AppShell from '../../components/layout/app-shell/app-shell.jsx'
import ErrorNotice from '../../components/ui/error-notice/error-notice.jsx'
import PageHeader from '../../components/ui/page-header/page-header.jsx'
import PixelButton from '../../components/ui/pixel-button/pixel-button.jsx'
import PixelGlyph from '../../components/ui/pixel-glyph/pixel-glyph.jsx'
import Working from '../../components/ui/working/working.jsx'
import { answerArenaQuestion, AuthError, getArenaToday, nextArenaQuestion } from '../../lib/api.js'
import { useAuth } from '../../lib/auth/auth-provider.jsx'
import { localDay } from '../../lib/day.js'
import { showsEnem } from '../../components/world/enem-worlds.js'
import { useI18n } from '../../lib/i18n/I18nProvider.jsx'
import { useProgressRefresh } from '../../lib/progress/progress-provider.jsx'

const DEFAULT_LOOK = { skin: 1, hairStyle: 2, hairColor: 3, eyeStyle: 1, eyeColor: 1, outfit: 0 }
const GEAR = { weapon: { b: 'espada', r: 'rare' }, chest: { b: 'armadura', r: 'rare' }, offhand: { b: 'escudo', r: 'uncommon' } }
const BEST_KEY = 'sq:arena-best'
// A right answer moves on by itself after this long; a wrong one waits for the student.
const NEXT_MS = 1300

const readBest = () => {
  try {
    return Number(globalThis.localStorage?.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}
const saveBest = (value) => {
  try {
    globalThis.localStorage?.setItem(BEST_KEY, String(value))
  } catch {
    // Not kept.
  }
}

const newRun = () => ({ hearts: ARENA_HEARTS, foe: 0, foeHp: foeHp(0), kills: 0, right: 0, streak: 0, bestStreak: 0, xp: 0 })

// The arena: the hero against monster after monster, drawn by the landing's battle scene.
function Stage({ run, beat, prevFoe, look }) {
  const canvasRef = useRef(null)
  const reduced = useReducedMotion()
  const runRef = useRef(run)
  runRef.current = run
  useEffect(() => {
    const ctx = canvasRef.current?.getContext?.('2d')
    if (!ctx) return undefined
    const arena = createArena()
    const start = performance.now()
    let frame = 0
    let last = 0
    const paint = () => {
      const time = (performance.now() - beat.clock) / 1000
      const current = beat.current
      if (current && current.kind !== 'die' && time - current.at > (BEAT[current.kind] ?? 1) + 0.05) beat.current = null
      arena.draw(ctx, reduced ? 0 : (performance.now() - start) / 1000, frameOf(beat.current, time, FOES[runRef.current.foe % FOES.length].sprite, prevFoe.current, look, GEAR))
    }
    if (reduced) {
      paint()
      const id = setInterval(paint, 250)
      return () => clearInterval(id)
    }
    const loop = (now) => {
      frame = requestAnimationFrame(loop)
      if (last && now - last < 31) return
      last = now
      paint()
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [reduced, beat, prevFoe, look])
  return <canvas ref={canvasRef} width={W} height={H} aria-hidden="true" className="block aspect-[8/5] w-full" style={{ imageRendering: 'pixelated' }} />
}

function Hearts({ hearts, label }) {
  return (
    <span role="img" aria-label={label} className="flex gap-1">
      {Array.from({ length: ARENA_HEARTS }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: hearts never move.
        <PixelGlyph key={i} name="heart" className={`size-4 transition-colors ${i < hearts ? 'text-[#ff5a6e]' : 'text-line'}`} />
      ))}
    </span>
  )
}

// The question being asked: what to look at, then the options. A line option is its number over
// its code.
function Question({ question, result, picked, onPick, busy }) {
  const { t } = useI18n()
  const lineKind = question.kind === 'bugLine'
  const enem = question.kind === 'enem'
  return (
    <div>
      <p className="font-label text-xs text-secondary">{t(`arena.kind.${question.kind}`, { year: question.year, number: question.number })}</p>
      {question.symptom ? <p className="mt-3 text-ink">{question.symptom}</p> : null}
      {question.code ? (
        <pre className="mt-3 max-h-72 overflow-auto border-2 border-ink bg-mist p-3 font-mono text-[13px] leading-relaxed text-ink">
          {lineKind
            ? question.code.split('\n').map((line, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: lines never move.
                <span key={i} className={`block ${result?.explain?.line === i + 1 ? 'bg-primary-soft' : ''}`}>
                  <span aria-hidden="true" className="mr-3 inline-block w-5 text-right text-muted select-none">
                    {i + 1}
                  </span>
                  {line}
                </span>
              ))
            : question.code}
        </pre>
      ) : null}
      {enem ? (
        <div className="mt-3 max-h-80 overflow-auto">
          <QuestionText text={question.context} />
          <QuestionText text={question.statement} className="mt-3" />
        </div>
      ) : null}
      <div className={`mt-4 grid gap-2 ${enem || lineKind ? '' : 'sm:grid-cols-2'}`}>
        {question.options.map((option, i) => {
          const state = result ? (option.id === result.answer ? 'right' : option.id === picked ? 'wrong' : 'idle') : 'idle'
          return (
            <button
              key={option.id}
              type="button"
              disabled={Boolean(result) || busy}
              onClick={() => onPick(option.id)}
              className={`flex min-h-12 items-center gap-3 border-2 border-ink px-3 py-2.5 text-left text-sm transition-[translate,background-color] disabled:cursor-default ${
                state === 'right'
                  ? 'bg-[#1c4a30] text-[#d9ffe6]'
                  : state === 'wrong'
                    ? 'bg-[#4a1c26] text-[#ffd3d9]'
                    : 'bg-white text-ink enabled:hover:-translate-y-0.5 enabled:hover:bg-mist'
              } ${result && state === 'idle' ? 'opacity-55' : ''}`}
            >
              <span className="grid size-6 shrink-0 place-items-center border-2 border-ink bg-mist font-label text-[10px] text-ink">{enem ? option.id : i + 1}</span>
              <span className="min-w-0">
                {lineKind ? (
                  <>
                    <span className="block font-label text-[10px] opacity-75">{t('arena.line', { n: option.id })}</span>
                    <code className="block font-mono text-xs whitespace-pre-wrap wrap-break-word">{option.label}</code>
                  </>
                ) : (
                  option.label
                )}
                {option.image ? <img src={option.image} alt="" className="mt-1 max-h-32" /> : null}
              </span>
              {state === 'right' ? <PixelGlyph name="tick" className="ml-auto h-3 w-3.5" /> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// The endless arena (shared/arena.js): one question after another, each right answer a blow on
// the monster, three wrong ones and the run is over. XP lands per right answer up to a daily cap.
export default function ArenaPage() {
  const { t, locale } = useI18n()
  const { getToken, signOut } = useAuth()
  const refreshProgress = useProgressRefresh()
  const [mix, setMix] = useState('all')
  const [today, setToday] = useState(null)
  const [run, setRun] = useState(newRun)
  const [item, setItem] = useState(null) // { token, question }
  const [result, setResult] = useState(null)
  const [picked, setPicked] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [best, setBest] = useState(readBest)
  const beat = useRef({ current: null, clock: performance.now() }).current
  const prevFoe = useRef(FOES[0].sprite)
  const loading = useRef(false)
  const mixes = showsEnem(locale) ? ['all', 'code', 'enem'] : ['code']

  const fail = useCallback(
    async (err) => {
      if (err instanceof AuthError) await signOut()
      else setMessage(err.message)
    },
    [signOut],
  )

  const load = useCallback(
    async (which) => {
      if (loading.current) return
      loading.current = true
      setMessage('')
      try {
        setItem(await nextArenaQuestion(which, await getToken()))
        setResult(null)
        setPicked(null)
      } catch (err) {
        await fail(err)
      } finally {
        loading.current = false
      }
    },
    [getToken, fail],
  )

  useEffect(() => {
    getToken()
      .then((token) => getArenaToday(localDay(), token))
      .then(setToday)
      .catch(() => {})
  }, [getToken])

  useEffect(() => {
    load(showsEnem(locale) ? mix : 'code')
  }, [load, mix, locale])

  const over = run.hearts <= 0
  const sec = () => (performance.now() - beat.clock) / 1000

  async function pick(choice) {
    if (!item || result || busy || over) return
    setBusy(true)
    setPicked(choice)
    try {
      const graded = await answerArenaQuestion({ token: item.token, choice, day: localDay() }, await getToken())
      setResult(graded)
      setToday(graded.today)
      if (graded.xp) refreshProgress()
      const current = run
      if (!graded.correct) {
        beat.current = { kind: 'miss', at: sec() }
        setRun({ ...current, hearts: current.hearts - 1, streak: 0 })
      } else {
        const hp = current.foeHp - 1
        const streak = current.streak + 1
        const base = { ...current, right: current.right + 1, streak, bestStreak: Math.max(current.bestStreak, streak), xp: current.xp + graded.xp }
        if (hp > 0) {
          beat.current = { kind: 'hit', at: sec() }
          setRun({ ...base, foeHp: hp })
        } else {
          // Beaten: it falls, and the next one drops in once it's gone.
          prevFoe.current = FOES[current.foe % FOES.length].sprite
          beat.current = { kind: 'die', at: sec() }
          const next = current.foe + 1
          setTimeout(() => {
            beat.current = { kind: 'spawn', at: sec() }
          }, BEAT.die * 1000 + 150)
          setRun({ ...base, kills: current.kills + 1, foe: next, foeHp: foeHp(next) })
        }
      }
      if (graded.correct) setTimeout(() => load(showsEnem(locale) ? mix : 'code'), NEXT_MS)
    } catch (err) {
      // An expired or already answered question: simply take the next one.
      if (err.status === 409 || err.status === 404) load(showsEnem(locale) ? mix : 'code')
      else await fail(err)
    } finally {
      setBusy(false)
    }
  }

  // The run's best, kept in this browser.
  useEffect(() => {
    if (run.kills > best) {
      setBest(run.kills)
      saveBest(run.kills)
    }
  }, [run.kills, best])

  // Keys 1 to 5 answer; Enter moves on after a wrong answer.
  useEffect(() => {
    const onKey = (event) => {
      if (event.target.closest?.('input, textarea, [contenteditable="true"]')) return
      if (!item) return
      if (event.key === 'Enter' && result && !result.correct && !over) load(showsEnem(locale) ? mix : 'code')
      const n = Number(event.key)
      if (n >= 1 && n <= item.question.options.length && !result) pick(item.question.options[n - 1].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const foe = FOES[run.foe % FOES.length]
  const foeName = t(`landing.v3.foe.${foe.sprite}`)
  const maxHp = foeHp(run.foe)
  const answerOption = result && item ? item.question.options.find((o) => o.id === result.answer) : null
  const answerLabel = !result ? '' : item.question.kind === 'bugLine' ? t('arena.lineAnswer', { n: result.answer, code: answerOption?.label ?? '' }) : (answerOption?.label ?? result.answer)

  return (
    <AppShell>
      <PageHeader
        kicker={t('arena.kicker')}
        title={t('arena.title')}
        lead={t('arena.lead')}
        actions={
          today ? (
            <div className="min-w-56 border-2 border-ink bg-white px-3 py-2">
              <p className="flex justify-between font-label text-[10px] text-muted">
                <span>{t('arena.todayXp')}</span>
                <span className="text-ink">
                  {today.xp}/{today.cap} XP
                </span>
              </p>
              <span aria-hidden="true" className="mt-1.5 block h-2 border border-ink bg-mist">
                <i className="block h-full bg-gold transition-[width] duration-500" style={{ width: `${Math.min(100, (today.xp / today.cap) * 100)}%` }} />
              </span>
              {today.xp >= today.cap ? <p className="mt-1 text-xs text-muted">{t('arena.capped')}</p> : null}
            </div>
          ) : null
        }
      />

      {mixes.length > 1 ? (
        <div role="tablist" aria-label={t('arena.mix')} className="mt-6 flex flex-wrap gap-2">
          {mixes.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mix === id}
              onClick={() => setMix(id)}
              className={`border-2 border-ink px-4 py-2 font-label text-xs transition-colors ${mix === id ? 'bg-gold text-[#2a1606]' : 'bg-white text-ink hover:bg-mist'}`}
            >
              {t(`arena.mix.${id}`)}
            </button>
          ))}
        </div>
      ) : null}

      {message ? (
        <div className="mt-6">
          <ErrorNotice message={message} />
        </div>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section aria-label={t('arena.stage')} className="border-2 border-ink bg-white p-3 shadow-pixel sm:p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-pixel text-lg leading-none text-ink">{foeName}</p>
              <div role="img" aria-label={t('arena.foeHp', { hp: run.foeHp, max: maxHp })} className="mt-2 flex gap-1">
                {Array.from({ length: maxHp }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: pips never move.
                  <i key={i} className={`block h-2.5 w-5 border border-ink transition-colors ${i < run.foeHp ? 'bg-[#ff5a6e]' : 'bg-mist'}`} />
                ))}
              </div>
            </div>
            <Hearts hearts={run.hearts} label={t('arena.hearts', { hearts: run.hearts, max: ARENA_HEARTS })} />
          </div>
          <div className="relative mt-3 overflow-hidden border-2 border-ink">
            <Stage run={run} beat={beat} prevFoe={prevFoe} look={DEFAULT_LOOK} />
            {result?.xp ? (
              <p key={run.right} aria-hidden="true" className="arena-pop absolute top-[18%] right-[14%] font-pixel text-xl text-gold [text-shadow:2px_2px_0_#000]">
                +{result.xp} XP
              </p>
            ) : null}
            {over ? (
              <div className="absolute inset-0 grid place-items-center bg-[#05040c]/80 p-4 text-center">
                <div>
                  <p className="font-pixel text-2xl text-gold">{t('arena.over')}</p>
                  <p className="mt-2 text-sm text-white">{t('arena.summary', { kills: run.kills, right: run.right, streak: run.bestStreak })}</p>
                  <PixelButton
                    className="mt-4 px-5 py-3"
                    onClick={() => {
                      setRun(newRun())
                      beat.current = { kind: 'spawn', at: sec() }
                      load(showsEnem(locale) ? mix : 'code')
                    }}
                  >
                    {t('arena.again')}
                  </PixelButton>
                </div>
              </div>
            ) : null}
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[
              ['kills', run.kills],
              ['streak', run.streak],
              ['best', best],
            ].map(([id, value]) => (
              <div key={id} className="border-2 border-ink bg-mist px-2 py-2">
                <dt className="font-label text-[10px] text-muted">{t(`arena.stat.${id}`)}</dt>
                <dd className="mt-1 font-pixel text-xl text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-label={t('arena.question')} className="border-2 border-ink bg-white p-4 shadow-pixel sm:p-5">
          {!item ? (
            <Working label={t('arena.loading')} />
          ) : (
            <>
              <Question question={item.question} result={result} picked={picked} onPick={pick} busy={busy || over} />
              <div aria-live="polite" className="mt-4 min-h-12">
                {result ? (
                  <div className={`border-2 border-ink p-3 text-sm ${result.correct ? 'bg-[#1c4a30] text-[#d9ffe6]' : 'bg-[#4a1c26] text-[#ffd3d9]'}`}>
                    <p className="font-label text-xs">{result.correct ? t('arena.right', { xp: result.xp }) : t('arena.wrong', { answer: answerLabel })}</p>
                    {result.explain?.text ? <p className="mt-1">{result.explain.text}</p> : null}
                    {!result.correct && !over ? (
                      <PixelButton className="mt-3 px-4 py-2" onClick={() => load(showsEnem(locale) ? mix : 'code')}>
                        {t('arena.next')}
                      </PixelButton>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs text-muted">{t('arena.keys')}</p>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </AppShell>
  )
}

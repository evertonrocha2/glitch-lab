import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { LOOK_OPTIONS, randomLook } from '../../../../shared/game/look.js'
import { RARITIES } from '../../../../shared/game/items.js'
import { createRng } from '../../../../shared/game/rng.js'
import { useAuth } from '../../../lib/auth/auth-provider.jsx'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import { saveLandingLook } from '../../../lib/landing-look.js'
import { HeroCanvas } from '../../game/hero/hero-canvas.jsx'
import { BY_R, EYES, HAIR, OUTFIT, SKIN } from '../../game/hero/palette.js'
import { useReducedMotion } from '../../game/use-reduced-motion.js'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import ShaderBackdrop from '../../ui/shader/shader-backdrop.jsx'
import SectionHead, { WRAP } from '../section-head/section-head.jsx'
import { useInView } from '../use-in-view.js'

// Each color option as a ramp [shadow, mid, light, highlight], for the swatches.
const RAMPS = {
  skin: SKIN.map((skin) => skin.t),
  hairColor: HAIR,
  eyeColor: EYES.map(({ i, I }) => [i, i, I, '#ffffff']),
  outfit: OUTFIT,
}

const LOOK_GROUPS = [
  { field: 'skin', kind: 'swatch' },
  { field: 'hairStyle', kind: 'head' },
  { field: 'hairColor', kind: 'swatch' },
  { field: 'eyeStyle', kind: 'head' },
  { field: 'eyeColor', kind: 'swatch' },
  { field: 'outfit', kind: 'swatch' },
]

// The pieces the hero renderer draws, per slot. null: nothing in that slot.
const GEAR_SLOTS = [
  { slot: 'weapon', bases: ['espada', 'cajado', 'martelo'] },
  { slot: 'offhand', bases: ['escudo', 'livro-de-regras', null] },
  { slot: 'chest', bases: ['armadura', 'colete-de-dev', null] },
  { slot: 'helm', bases: [null, 'capuz', 'capacete-de-ferro'] },
]

const START_LOOK = { skin: 2, hairStyle: 1, hairColor: 5, eyeStyle: 2, eyeColor: 2, outfit: 3 }
const START_KIT = { weapon: 'espada', offhand: 'escudo', chest: 'armadura', helm: null, rarity: 'epic' }

const SWING = ['atk1', 'atk2', 'atk3', 'idle0']

// The kit as the renderer's gear: every chosen piece in the chosen rarity, plus boots and an amulet.
function gearOf(kit) {
  const gear = { boots: { b: 'botas', r: kit.rarity }, amulet: { b: 'amuleto', r: kit.rarity } }
  for (const { slot } of GEAR_SLOTS) if (kit[slot]) gear[slot] = { b: kit[slot], r: kit.rarity }
  return gear
}

const optionsOf = (field) => Array.from({ length: LOOK_OPTIONS[field] }, (_, id) => id)

function Swatch({ ramp, checked, name, group, onPick }) {
  const [shadow, mid, light, hi] = ramp
  return (
    <label className="relative grid size-10 cursor-pointer place-items-center transition-transform hover:-translate-y-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-(--lp-gold)">
      <input type="radio" name={group} checked={checked} onChange={onPick} aria-label={name} className="sr-only" />
      <span
        aria-hidden="true"
        className="block size-8 border-2 border-(--lp-void)"
        style={{ background: light, boxShadow: `inset 2px 2px 0 ${hi}, inset -2px -2px 0 ${shadow}, inset -4px -4px 0 ${mid}${checked ? ', 0 0 0 2px #f2c14e, 0 0 14px rgb(242 193 78 / .5)' : ''}` }}
      />
    </label>
  )
}

function HeadChip({ look, checked, name, group, onPick }) {
  return (
    <label
      className={`flex min-w-0 cursor-pointer flex-col items-center gap-1 border-2 border-(--lp-void) px-1 pt-1.5 pb-1 transition-[transform,background-color] hover:-translate-y-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--lp-gold) ${checked ? 'bg-(--lp-raised) shadow-[0_0_0_2px_var(--lp-gold)]' : 'bg-(--lp-inset)'}`}
    >
      <input type="radio" name={group} checked={checked} onChange={onPick} className="sr-only" />
      <HeroCanvas look={look} crop="head" scale={2} className="block size-12" />
      <span className={`max-w-full truncate text-center font-mono text-[10px] ${checked ? 'text-(--lp-gold)' : 'text-(--lp-muted)'}`}>{name}</span>
    </label>
  )
}

function Group({ label, value, children }) {
  const id = useId()
  return (
    <div role="radiogroup" aria-labelledby={id} className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p id={id} className="font-mono text-xs uppercase tracking-[0.08em] text-(--lp-arcane-hi)">
          {label}
        </p>
        {value ? <span className="truncate font-pixel text-xs text-(--lp-text)">{value}</span> : null}
      </div>
      {children}
    </div>
  )
}

// A slot's choices as pixel tabs: the base's name, or "none".
function GearPicker({ slot, bases, value, onPick, t }) {
  const group = useId()
  return (
    <Group label={t(`game.slot.${slot}`)}>
      <div className="grid grid-cols-3 gap-1.5">
        {bases.map((base) => {
          const checked = value === base
          return (
            <label
              key={base ?? 'none'}
              className={`flex min-h-10 cursor-pointer items-center justify-center border-2 border-(--lp-void) px-1.5 text-center text-[13px] leading-tight transition-[transform,background-color] hover:-translate-y-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--lp-gold) ${checked ? 'bg-(--lp-raised) text-(--lp-gold) shadow-[0_0_0_2px_var(--lp-gold)]' : 'bg-(--lp-inset) text-(--lp-muted) hover:text-(--lp-text)'}`}
            >
              <input type="radio" name={group} checked={checked} onChange={() => onPick(slot, base)} className="sr-only" />
              {base ? t(`game.base.${base}`) : t('landing.v3.forge.none')}
            </label>
          )
        })}
      </div>
    </Group>
  )
}

// The hero creator, on the landing: the same pickers as the game's, a stage where the hero breathes
// and can swing, a name plate, and a gear tab with the pieces and their rarity. The look is kept in
// this browser, so the game's first creator opens with it.
export default function Forge() {
  const { t } = useI18n()
  const { user } = useAuth()
  const reduced = useReducedMotion()
  const stage = useRef(null)
  const live = useInView(stage) && !reduced
  const [look, setLook] = useState(START_LOOK)
  const [kit, setKit] = useState(START_KIT)
  const [tab, setTab] = useState('look')
  const [name, setName] = useState('')
  const [pose, setPose] = useState('idle0')
  const [swings, setSwings] = useState(0)
  const swinging = useRef(false)
  const looksGroup = useId()
  const nameId = useId()

  // Breathing while on screen; a swing plays over it.
  useEffect(() => {
    if (!live) return undefined
    let idle = 0
    const id = setInterval(() => {
      if (swinging.current) return
      idle ^= 1
      setPose(idle ? 'idle1' : 'idle0')
    }, 520)
    return () => clearInterval(id)
  }, [live])

  function swing() {
    setSwings((n) => n + 1)
    if (reduced) return
    swinging.current = true
    SWING.forEach((p, i) => setTimeout(() => setPose(p), i * 110))
    setTimeout(() => {
      swinging.current = false
    }, SWING.length * 110)
  }

  function shuffle() {
    const rng = createRng(Date.now())
    setLook(randomLook(rng))
    const pick = (list) => list[rng.int(list.length)]
    setKit({
      weapon: pick(GEAR_SLOTS[0].bases),
      offhand: pick(GEAR_SLOTS[1].bases),
      chest: pick(GEAR_SLOTS[2].bases),
      helm: pick(GEAR_SLOTS[3].bases),
      rarity: pick(RARITIES),
    })
  }

  const gear = gearOf(kit)
  const lookName = (field, i) => t(`game.look.${field}.${i}`)
  const rc = BY_R.trim[kit.rarity][2]
  const shownName = name.trim() || t('landing.v3.forge.namePlaceholder')

  return (
    <section id="forge" aria-labelledby="forge-title" className="relative scroll-mt-16 overflow-hidden border-y border-[rgb(169_195_221/0.12)] py-20 sm:py-28">
      <ShaderBackdrop kind="portal" />
      <div aria-hidden="true" className="lp-forge-scrim pointer-events-none absolute inset-0 z-1" />
      <div className={`${WRAP} relative z-2`}>
        <SectionHead id="forge-title" kicker={t('landing.v3.forge.kicker')} title={t('landing.v3.forge.title')} body={t('landing.v3.forge.body')} />
        <div className="mt-12 grid items-start gap-7 sm:mt-14 lg:grid-cols-[0.9fr_1.1fr]">
          {/* The stage. */}
          <div ref={stage} className="lp-frame lp-reveal bg-[rgb(26_24_40/0.72)] p-4 backdrop-blur-sm sm:p-5" style={{ '--rc': rc }}>
            <div className="lp-stage relative grid place-items-center overflow-hidden pt-10 pb-4">
              <p className="relative z-2 mb-2 border-2 border-(--lp-void) bg-[rgb(18_21_27/0.85)] px-3 pt-1.5 pb-1 font-pixel text-base leading-none text-(--lp-gold-hi) shadow-[inset_1px_1px_0_var(--lp-line-hi)]">
                {shownName}
              </p>
              <div className="relative z-2">
                <HeroCanvas
                  look={look}
                  gear={gear}
                  pose={pose}
                  scale={6}
                  label={t('landing.v3.forge.preview', { name: shownName })}
                  className="block h-auto w-[min(100%,336px)]"
                />
                {swings > 0 && !reduced ? (
                  <span key={swings} aria-hidden="true" data-go="" className="lp-pop absolute top-[22%] right-0 font-pixel text-lg text-(--lp-gold) [text-shadow:2px_2px_0_var(--lp-void)]">
                    {t('landing.v3.forge.hit')}
                  </span>
                ) : null}
              </div>
              <div aria-hidden="true" className="lp-pedestal relative z-1 -mt-6 h-6 w-[62%]" />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <label htmlFor={nameId} className="mb-1.5 block font-mono text-xs uppercase tracking-[0.08em] text-(--lp-arcane-hi)">
                  {t('landing.v3.forge.name')}
                </label>
                <input
                  id={nameId}
                  value={name}
                  maxLength={16}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t('landing.v3.forge.namePlaceholder')}
                  className="lp-input w-full"
                />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={swing} className="lp-btn lp-btn-sm lp-btn-ghost">
                  <PixelGlyph name="bolt" className="size-3.5" />
                  {t('landing.v3.forge.swing')}
                </button>
                <button type="button" onClick={shuffle} className="lp-btn lp-btn-sm lp-btn-ghost" aria-label={t('landing.v3.forge.random')}>
                  <PixelGlyph name="dice" className="size-3.5" />
                  <span className="sm:sr-only">{t('landing.v3.forge.random')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* The pickers. */}
          <div className="lp-frame lp-reveal bg-[rgb(28_33_44/0.8)] backdrop-blur-sm">
            <div role="tablist" aria-label={t('landing.v3.forge.tabs')} className="grid grid-cols-2 border-b-2 border-(--lp-void)">
              {['look', 'gear'].map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`min-h-12 font-pixel text-sm uppercase tracking-[0.06em] transition-colors ${tab === id ? 'bg-(--lp-raised) text-(--lp-gold) shadow-[inset_0_-3px_0_var(--lp-gold)]' : 'text-(--lp-muted) hover:text-(--lp-text)'}`}
                >
                  {t(`landing.v3.forge.tab.${id}`)}
                </button>
              ))}
            </div>
            <div role="tabpanel" className="grid gap-5 p-4 sm:p-5">
              {tab === 'look'
                ? LOOK_GROUPS.map(({ field, kind }) => (
                    <Group key={field} label={t(`game.look.group.${field}`)} value={lookName(field, look[field])}>
                      {kind === 'swatch' ? (
                        <div className="flex flex-wrap gap-1">
                          {optionsOf(field).map((i) => (
                            <Swatch
                              key={i}
                              ramp={RAMPS[field][i]}
                              checked={look[field] === i}
                              name={lookName(field, i)}
                              group={`${looksGroup}-${field}`}
                              onPick={() => setLook((l) => ({ ...l, [field]: i }))}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                          {optionsOf(field).map((i) => (
                            <HeadChip
                              key={i}
                              look={{ ...look, [field]: i }}
                              checked={look[field] === i}
                              name={lookName(field, i)}
                              group={`${looksGroup}-${field}`}
                              onPick={() => setLook((l) => ({ ...l, [field]: i }))}
                            />
                          ))}
                        </div>
                      )}
                    </Group>
                  ))
                : [
                    ...GEAR_SLOTS.map(({ slot, bases }) => (
                      <GearPicker key={slot} slot={slot} bases={bases} value={kit[slot]} t={t} onPick={(s, base) => setKit((k) => ({ ...k, [s]: base }))} />
                    )),
                    <Group key="rarity" label={t('landing.v3.forge.rarity')} value={t(`game.rarity.${kit.rarity}`)}>
                      <div className="flex flex-wrap gap-1.5">
                        {RARITIES.map((rarity) => {
                          const [dark, mid, light, hi] = BY_R.trim[rarity]
                          const checked = kit.rarity === rarity
                          return (
                            <label key={rarity} className="relative grid size-10 cursor-pointer place-items-center transition-transform hover:-translate-y-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-(--lp-gold)">
                              <input type="radio" name={`${looksGroup}-rarity`} checked={checked} onChange={() => setKit((k) => ({ ...k, rarity }))} aria-label={t(`game.rarity.${rarity}`)} className="sr-only" />
                              <span
                                aria-hidden="true"
                                className="block size-7 rotate-45 border-2 border-(--lp-void)"
                                style={{ background: light, boxShadow: `inset 2px 2px 0 ${hi}, inset -2px -2px 0 ${dark}, inset -4px -4px 0 ${mid}${checked ? `, 0 0 0 2px #f2c14e, 0 0 16px ${light}` : ''}` }}
                              />
                            </label>
                          )
                        })}
                      </div>
                    </Group>,
                  ]}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-(--lp-void) px-4 py-4 sm:px-5">
              <p className="max-w-[34ch] text-sm text-(--lp-muted)">{t(user ? 'landing.v3.forge.keepIn' : 'landing.v3.forge.keep')}</p>
              <Link to={user ? '/mundo' : '/login?mode=signup'} onClick={() => saveLandingLook(look)} className="lp-btn lp-btn-gold max-sm:basis-full">
                {t(user ? 'landing.v3.forge.ctaIn' : 'landing.v3.forge.cta')}
                <PixelGlyph name="arrow" className="h-3.5 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

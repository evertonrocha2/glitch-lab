import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { DAILY_XP } from '../../../../shared/daily.js'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import { HeroCanvas } from '../../game/hero/hero-canvas.jsx'
import { useReducedMotion } from '../../game/use-reduced-motion.js'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import { showsEnem } from '../../world/enem-worlds.js'
import { CALENDAR, EXAM, PixelArt, SWORDS } from '../pixel-art/pixel-art.jsx'
import SectionHead, { WRAP } from '../section-head/section-head.jsx'
import { useInView } from '../use-in-view.js'

const HERO_LOOK = { skin: 1, hairStyle: 2, hairColor: 3, eyeStyle: 1, eyeColor: 1, outfit: 0 }
const HERO_GEAR = { weapon: { b: 'espada', r: 'legendary' }, chest: { b: 'armadura', r: 'epic' } }

// Each mode, rarest last. Text: landing.v2.mode.<id>.*. ENEM exists only in pt-BR.
// art: (size class) -> its pixel art.
const MODES = [
  { id: 'daily', rarity: 'common', to: '/daily', art: (c) => <PixelArt rows={CALENDAR} className={c} />, vars: { xp: DAILY_XP.hard } },
  { id: 'duel', rarity: 'rare', to: '/duel', art: (c) => <PixelArt rows={SWORDS} outline className={c} /> },
  { id: 'enem', rarity: 'epic', to: '/exams/enem', art: (c) => <PixelArt rows={EXAM} className={c} />, enem: true },
  { id: 'world', rarity: 'legendary', to: '/mundo', art: (c) => <HeroCanvas look={HERO_LOOK} gear={HERO_GEAR} crop="head" scale={4} className={c} /> },
]

// How long each mode stays up before the next one comes in, while nobody has picked one.
const TURN_MS = 6000

// One mode, big. The ones not picked stay in the layout but hidden (no space change, not focusable,
// not read out); the picked one fades in.
function ModeBody({ mode, shown }) {
  const { t } = useI18n()
  const key = (part) => `landing.v2.mode.${mode.id}.${part}`
  return (
    <div
      data-rarity={mode.rarity}
      aria-hidden={shown ? undefined : true}
      inert={shown ? undefined : true}
      style={shown ? undefined : { visibility: 'hidden' }}
      className={`lp-item col-start-1 row-start-1 grid items-center gap-6 p-6 sm:grid-cols-[auto_1fr] sm:gap-8 sm:p-8 ${shown ? 'lp-mode-swap' : ''}`}
    >
      <div aria-hidden="true" className="lp-mode-art grid size-32 place-items-center sm:size-40">
        {mode.art('size-24 sm:size-28')}
      </div>
      <div className="min-w-0">
        <span className="lp-rarity">{t(`game.rarity.${mode.rarity}`)}</span>
        <h3 className="lp-item-title mt-3 font-pixel text-[34px] leading-none sm:text-[40px]">{t(key('name'))}</h3>
        <p className="mt-4 max-w-[48ch] text-[16px] leading-relaxed text-[#d2d7df]">{t(key('body'), mode.vars)}</p>
        <ul className="mt-5 grid gap-2 text-sm text-[#c9cfd8]">
          {[1, 2, 3].map((n) => (
            <li key={n} className="flex items-center gap-2.5">
              <PixelGlyph name="tick" className="h-2.5 w-3 text-(--rc)" />
              {t(key(`stat${n}`), mode.vars)}
            </li>
          ))}
        </ul>
        <Link to={mode.to} tabIndex={shown ? undefined : -1} className="lp-btn lp-btn-rarity mt-7">
          {t(key('cta'))}
          <span aria-hidden="true" className="lp-btn-orb">
            <PixelGlyph name="arrow" className="size-3.5" />
          </span>
        </Link>
      </div>
    </div>
  )
}

// The modes as a showcase: the list on the left (each a tab, its rarity in its color), the one picked
// shown big on the right. It moves on by itself while on screen until someone picks one.
export default function Modes() {
  const { t, locale } = useI18n()
  const modes = MODES.filter((mode) => !mode.enem || showsEnem(locale))
  const [picked, setPicked] = useState(0)
  const [manual, setManual] = useState(false)
  const box = useRef(null)
  const live = useInView(box)
  const reduced = useReducedMotion()
  const mode = modes[picked]
  const auto = live && !manual && !reduced

  useEffect(() => {
    if (!auto) return undefined
    const id = setTimeout(() => setPicked((i) => (i + 1) % modes.length), TURN_MS)
    return () => clearTimeout(id)
  }, [auto, picked, modes.length])

  function pick(index) {
    setManual(true)
    setPicked(index)
  }

  // Arrow keys move along the tabs, as tabs do.
  function onKeyDown(event) {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (picked + step + modes.length) % modes.length
    pick(next)
    box.current?.querySelectorAll('[role="tab"]')[next]?.focus()
  }

  return (
    <section ref={box} id="modes" aria-labelledby="modes-title" className="lp-grain relative scroll-mt-16 py-20 sm:py-28">
      <div className={WRAP}>
        <SectionHead id="modes-title" title={t('landing.v2.modes.title')} body={t('landing.v2.modes.body')} />
        <div className="mt-12 grid gap-6 sm:mt-14 lg:grid-cols-[0.85fr_1.15fr] lg:gap-8">
          <div role="tablist" aria-label={t('landing.v2.modes.list')} aria-orientation="vertical" onKeyDown={onKeyDown} className="grid auto-rows-fr gap-2">
            {modes.map((m, i) => {
              const on = i === picked
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  id={`mode-tab-${m.id}`}
                  aria-selected={on}
                  aria-controls="mode-panel"
                  tabIndex={on ? 0 : -1}
                  data-rarity={m.rarity}
                  onClick={() => pick(i)}
                  className="lp-item lp-mode-tab"
                >
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center">
                    {m.art('size-10')}
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="lp-item-title block font-pixel text-xl leading-tight">{t(`landing.v2.mode.${m.id}.name`)}</span>
                    <span className="mt-0.5 block text-sm text-(--lp-muted)">{t(`game.rarity.${m.rarity}`)}</span>
                  </span>
                  {on && auto ? <span key={`${m.id}-${picked}`} aria-hidden="true" className="lp-mode-timer" style={{ animationDuration: `${TURN_MS}ms` }} /> : null}
                </button>
              )
            })}
          </div>

          <div
            id="mode-panel"
            role="tabpanel"
            aria-labelledby={`mode-tab-${mode.id}`}
            data-rarity={mode.rarity}
            className="lp-item lp-mode-panel grid items-center"
          >
            {/* Every mode sits in the same cell and only the picked one shows, so the panel always has
                the height of the longest one and nothing jumps when the mode changes. */}
            {modes.map((m, i) => (
              <ModeBody key={m.id} mode={m} shown={i === picked} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

import { Link } from 'react-router'
import { DAILY_XP } from '../../../../shared/daily.js'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import { HeroCanvas } from '../../game/hero/hero-canvas.jsx'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import { showsEnem } from '../../world/enem-worlds.js'
import { CALENDAR, EXAM, PixelArt, SWORDS } from '../pixel-art/pixel-art.jsx'
import SectionHead, { WRAP } from '../section-head/section-head.jsx'

const HERO_LOOK = { skin: 1, hairStyle: 2, hairColor: 3, eyeStyle: 1, eyeColor: 1, outfit: 0 }
const HERO_GEAR = { weapon: { b: 'espada', r: 'legendary' }, chest: { b: 'armadura', r: 'epic' } }

// Each mode is an item, rarest last. Text: landing.v2.mode.<id>.*. ENEM exists only in pt-BR.
const MODES = [
  { id: 'daily', rarity: 'common', to: '/daily', icon: <PixelArt rows={CALENDAR} className="size-20" />, vars: { xp: DAILY_XP.hard } },
  { id: 'duel', rarity: 'rare', to: '/duel', icon: <PixelArt rows={SWORDS} outline className="size-20" /> },
  { id: 'enem', rarity: 'epic', to: '/exams/enem', icon: <PixelArt rows={EXAM} className="size-20" />, enem: true },
  {
    id: 'world',
    rarity: 'legendary',
    to: '/mundo',
    icon: <HeroCanvas look={HERO_LOOK} gear={HERO_GEAR} crop="head" scale={3} className="size-[72px]" />,
  },
]

function ItemCard({ mode, t, index }) {
  const key = (part) => `landing.v2.mode.${mode.id}.${part}`
  return (
    <li data-rarity={mode.rarity} className="lp-item lp-reveal" style={{ '--i': index }}>
      <article aria-labelledby={`mode-${mode.id}`} className="lp-item-inner">
        <div className="flex h-full flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div aria-hidden="true" className="grid size-20 place-items-center">
              {mode.icon}
            </div>
            <span className="lp-rarity">{t(`game.rarity.${mode.rarity}`)}</span>
          </div>
          <h3 id={`mode-${mode.id}`} className="lp-item-title mt-4 font-pixel text-[28px] leading-none">
            {t(key('name'))}
          </h3>
          <p className="mt-3 text-[15px] leading-relaxed text-[#cfd4dc]">{t(key('body'), mode.vars)}</p>
          <ul className="lp-stats my-4 grid gap-2 py-3.5 text-sm leading-snug">
            {[1, 2, 3].map((n) => (
              <li key={n}>{t(key(`stat${n}`), mode.vars)}</li>
            ))}
          </ul>
          <div className="mt-auto pt-5">
            <Link to={mode.to} className="lp-btn lp-btn-sm lp-btn-rarity w-full justify-between">
              {t(key('cta'))}
              <PixelGlyph name="arrow" className="h-3 w-3.5" />
            </Link>
          </div>
        </div>
      </article>
    </li>
  )
}

// The modes as an inventory of item cards: common to legendary.
export default function Modes() {
  const { t, locale } = useI18n()
  const modes = MODES.filter((mode) => !mode.enem || showsEnem(locale))
  return (
    <section id="modes" aria-labelledby="modes-title" className="relative scroll-mt-16 py-20 sm:py-28">
      <div className={`${WRAP} relative`}>
        <SectionHead id="modes-title" title={t('landing.v2.modes.title')} body={t('landing.v2.modes.body')} />
        <ul
          aria-label={t('landing.v2.modes.list')}
          className={`mt-12 grid gap-7 sm:mt-14 md:grid-cols-2 ${modes.length === 4 ? 'xl:grid-cols-4 xl:gap-6' : 'lg:grid-cols-3'}`}
        >
          {modes.map((mode) => (
            <ItemCard key={mode.id} mode={mode} t={t} index={modes.indexOf(mode)} />
          ))}
        </ul>
      </div>
    </section>
  )
}

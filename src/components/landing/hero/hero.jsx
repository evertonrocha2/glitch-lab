import { Link } from 'react-router'
import { CONCEPTS } from '../../../../shared/concepts.js'
import { useAuth } from '../../../lib/auth/auth-provider.jsx'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import { showsEnem } from '../../world/enem-worlds.js'
import PixelSky from '../pixel-sky/pixel-sky.jsx'
import { WRAP } from '../section-head/section-head.jsx'
import { MonsterSticker, TagSticker } from '../sticker/sticker.jsx'

const ARROW = (
  <span aria-hidden="true" className="lp-btn-orb">
    <PixelGlyph name="arrow" className="h-3 w-3.5" />
  </span>
)

// The first screen: the headline gets the room (after monopo), with a slime and an XP tag stuck on it
// like two stickers (after Slush, lightly). Under it, one line and the way in. The pixel night behind.
export default function Hero() {
  const { user } = useAuth()
  const { t, locale } = useI18n()
  const chips = [
    showsEnem(locale) && t('landing.v2.hero.chip.enem'),
    t('landing.v2.hero.chip.daily'),
    t('landing.v2.hero.chip.duel'),
    !showsEnem(locale) && t('landing.v2.hero.chip.bugs', { count: CONCEPTS.length }),
  ].filter(Boolean)

  return (
    <section id="top" className="relative flex min-h-[100svh] flex-col overflow-hidden">
      <PixelSky />
      <div aria-hidden="true" className="lp-hero-scrim pointer-events-none absolute inset-0 z-1" />
      <div className={`${WRAP} relative z-2 flex flex-1 flex-col justify-center pt-32 pb-24 sm:pt-36`}>
        <h1 className="lp-display relative w-fit">
          <span className="block">{t('landing.v2.hero.line1')}</span>
          <span className="lp-h1-gold block">{t('landing.v2.hero.line2')}</span>
          <MonsterSticker sprite="slime" size="clamp(56px, 7vw, 104px)" style={{ '--r': '8deg', right: '-15%', bottom: '-2%' }} />
          <TagSticker style={{ '--r': '-6deg', right: '-4%', top: '6%' }}>+30 XP</TagSticker>
        </h1>

        <div className="mt-14 flex flex-col gap-8 sm:mt-16 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[44ch]">
            <p className="text-[17px] leading-relaxed text-[#d8dce3] sm:text-[19px]">{t('landing.v2.hero.body')}</p>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#b9c0cb]">
              {chips.map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {user ? (
              <Link to="/board" className="lp-btn lp-btn-gold lp-btn-lg max-sm:basis-full">
                {t('landing.nav.board')} {ARROW}
              </Link>
            ) : (
              <>
                <Link to="/login?mode=signup" className="lp-btn lp-btn-gold lp-btn-lg max-sm:basis-full">
                  {t('landing.hero.signUp')} {ARROW}
                </Link>
                <Link to="/login" className="lp-btn lp-btn-ghost lp-btn-lg max-sm:basis-full">
                  {t('landing.hero.signIn')}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

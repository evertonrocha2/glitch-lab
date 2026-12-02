import { Link } from 'react-router'
import { CONCEPTS } from '../../../../shared/concepts.js'
import { useAuth } from '../../../lib/auth/auth-provider.jsx'
import { useI18n } from '../../../lib/i18n/I18nProvider.jsx'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import PixelSky from '../pixel-sky/pixel-sky.jsx'
import { showsEnem } from '../../world/enem-worlds.js'
import BattleCard from '../battle-card/battle-card.jsx'
import { WRAP } from '../section-head/section-head.jsx'

const ARROW = (
  <span aria-hidden="true" className="lp-btn-orb">
    <PixelGlyph name="arrow" className="h-3 w-3.5" />
  </span>
)

// The first screen: a pixel night over the Glitch World behind, the pitch on the left, a battle you
// can play on the right. It slides up under the glassy sticky header.
export default function Hero() {
  const { user } = useAuth()
  const { t, locale } = useI18n()
  const chips = [
    showsEnem(locale) && { id: 'enem', text: t('landing.v2.hero.chip.enem'), color: 'var(--lp-mana)' },
    { id: 'daily', text: t('landing.v2.hero.chip.daily'), color: 'var(--lp-ok)' },
    { id: 'duel', text: t('landing.v2.hero.chip.duel'), color: 'var(--lp-ember)' },
    !showsEnem(locale) && { id: 'bugs', text: t('landing.v2.hero.chip.bugs', { count: CONCEPTS.length }), color: 'var(--lp-mana)' },
  ].filter(Boolean)

  return (
    <section id="top" className="relative -mt-[61px] flex min-h-[min(860px,100svh)] items-center overflow-hidden pt-[61px] sm:-mt-[69px] sm:pt-[69px]">
      <PixelSky />
      <div aria-hidden="true" className="lp-hero-scrim pointer-events-none absolute inset-0 z-1" />
      <div className={`${WRAP} relative z-2 grid items-center gap-10 pt-8 pb-16 sm:pt-10 lg:grid-cols-[1.3fr_0.7fr] lg:pb-24`}>
        <div>
          <h1 className="font-pixel text-[clamp(2.75rem,6.2vw,5.6rem)] leading-[0.95] [text-shadow:0_2px_16px_rgb(8_10_14/0.55)]">
            <span className="block">{t('landing.v2.hero.line1')}</span>{' '}
            <span className="lp-h1-gold block">{t('landing.v2.hero.line2')}</span>
          </h1>
          <p className="mt-6 max-w-[46ch] text-[17px] leading-relaxed text-[#d2d7df] sm:text-[19px]">{t('landing.v2.hero.body')}</p>
          <div className="mt-9 flex flex-wrap gap-4">
            {user ? (
              <Link to="/board" className="lp-btn lp-btn-gold max-sm:basis-full">
                {t('landing.nav.board')} {ARROW}
              </Link>
            ) : (
              <>
                <Link to="/login?mode=signup" className="lp-btn lp-btn-gold max-sm:basis-full">
                  {t('landing.hero.signUp')} {ARROW}
                </Link>
                <Link to="/login" className="lp-btn lp-btn-ghost max-sm:basis-full">
                  {t('landing.hero.signIn')}
                </Link>
              </>
            )}
          </div>
          <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2.5 text-sm leading-none text-[#c9cfd8]">
            {chips.map((chip) => (
              <li key={chip.id}>
                {chip.text}
              </li>
            ))}
          </ul>
        </div>
        <BattleCard />
      </div>
    </section>
  )
}

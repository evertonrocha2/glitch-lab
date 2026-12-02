import { Link } from 'react-router'
import { useAuth } from '../../../lib/auth/auth-provider.jsx'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import ShaderBackdrop from '../../ui/shader/shader-backdrop.jsx'
import { WRAP } from '../section-head/section-head.jsx'

// The last push, over brasas. Signed in, it points into the game instead of the sign up.
export default function CtaBand() {
  const { user } = useAuth()
  const t = useT()
  return (
    <section
      aria-labelledby="cta-title"
      className="relative overflow-hidden border-y border-[rgb(169_195_221/0.14)] py-28 text-center sm:pt-[150px] sm:pb-[140px]"
    >
      <ShaderBackdrop kind="embers" />
      <div aria-hidden="true" className="lp-cta-scrim pointer-events-none absolute inset-0 z-1" />
      <div className={`${WRAP} relative z-2`}>
        <h2
          id="cta-title"
          className="font-pixel text-[clamp(2.25rem,5.6vw,4.5rem)] leading-[1.02] [text-shadow:0_0_40px_rgb(14_17_22/0.8),0_2px_0_rgb(14_17_22/0.7)]"
        >
          {t('landing.v2.cta.line1')} <span className="text-(--lp-gold)">{t('landing.v2.cta.line2')}</span>
        </h2>
        <p className="mx-auto mt-[18px] max-w-[56ch] text-lg text-[#eef1f5] [text-shadow:0_1px_12px_rgb(14_17_22/0.9)]">{t('landing.v2.cta.body')}</p>
        <div className="mt-[34px] flex flex-wrap justify-center gap-4">
          {user ? (
            <>
              <Link to="/mundo" className="lp-btn lp-btn-gold max-sm:basis-full">
                {t('landing.v2.cta.world')}
                <span aria-hidden="true" className="lp-btn-orb">
                  <PixelGlyph name="arrow" className="h-3 w-3.5" />
                </span>
              </Link>
              <Link to="/board" className="lp-btn lp-btn-ghost max-sm:basis-full">
                {t('landing.nav.board')}
              </Link>
            </>
          ) : (
            <>
              <Link to="/login?mode=signup" className="lp-btn lp-btn-gold max-sm:basis-full">
                {t('landing.v2.cta.signUp')}
                <span aria-hidden="true" className="lp-btn-orb">
                  <PixelGlyph name="arrow" className="h-3 w-3.5" />
                </span>
              </Link>
              <a href="#modes" className="lp-btn lp-btn-ghost max-sm:basis-full">
                {t('landing.v2.cta.modes')}
              </a>
            </>
          )}
        </div>
        {!user && (
          <p className="mt-[26px] text-xs text-(--lp-gold-hi) [text-shadow:0_1px_8px_rgb(0_0_0/0.8)] font-medium">
            {t('landing.v2.cta.note')}
          </p>
        )}
      </div>
    </section>
  )
}

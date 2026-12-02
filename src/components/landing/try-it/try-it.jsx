import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import BattleCard from '../battle-card/battle-card.jsx'
import { WRAP } from '../section-head/section-head.jsx'

// The battle, on a band of its own right under the hero: the claim on the left in big type, the
// thing itself on the right, so a visitor plays a round before reading anything else.
export default function TryIt() {
  const t = useT()
  return (
    <section id="demo" aria-labelledby="demo-title" className="relative scroll-mt-24 overflow-hidden py-24 sm:py-32">
      <div className={`${WRAP} grid items-center gap-12 lg:grid-cols-[1fr_460px] lg:gap-16`}>
        <div className="relative">
          <h2 id="demo-title" className="lp-display-2 lp-reveal">
            {t('landing.v3.try.line1')}
            <br />
            <span className="text-(--lp-gold)">{t('landing.v3.try.line2')}</span>
          </h2>
          <p className="lp-reveal mt-6 max-w-[44ch] text-[17px] leading-relaxed text-(--lp-muted)" style={{ '--i': 1 }}>
            {t('landing.v3.try.body')}
          </p>
        </div>
        <div className="lp-reveal" style={{ '--i': 2 }}>
          <BattleCard />
        </div>
      </div>
    </section>
  )
}

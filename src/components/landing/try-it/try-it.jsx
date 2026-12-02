import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import BattleCard from '../battle-card/battle-card.jsx'

// The battle on its own band under the hero: the fight across the whole width, the title in the sky
// above the fighters, and the question with its answers in a panel underneath.
export default function TryIt() {
  const t = useT()
  return (
    <section id="demo" aria-labelledby="demo-title" className="lp-grain relative scroll-mt-24 pb-8 sm:pb-12">
      <BattleCard
        heading={
          <>
            <h2 id="demo-title" className="lp-display-2 [text-shadow:0_2px_24px_rgb(8_10_14/0.8)]">
              {t('landing.v3.try.lead')} <span className="text-(--lp-gold)">{t('landing.v3.try.accent')}</span>
            </h2>
            <p className="mx-auto mt-4 max-w-[52ch] text-[17px] leading-relaxed text-[#d8dce3] [text-shadow:0_1px_12px_rgb(8_10_14/0.9)]">
              {t('landing.v3.try.body')}
            </p>
          </>
        }
      />
    </section>
  )
}

import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import SectionHead, { WRAP } from '../section-head/section-head.jsx'

// Each step's text is landing.how.<icon>.title and landing.how.<icon>.body. They read as a quest
// chain: each one unlocks the next.
const STEPS = [
  { icon: 'investigate', color: 'var(--lp-arcane-hi)' },
  { icon: 'board', color: 'var(--lp-mana)' },
  { icon: 'gym', color: 'var(--lp-gold)' },
]

export default function HowItWorks() {
  const t = useT()
  return (
    <section id="how" aria-labelledby="how-title" className="lp-grain scroll-mt-16 py-20 sm:py-28">
      <div className={`${WRAP} grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16`}>
        {/* Not sticky: the list is short, so a pinned heading only lined up with it as you left. */}
        <SectionHead id="how-title" title={t('landing.how.title')} body={t('landing.how.body')} />
        {/* The steps in their real order: each one opens the next, and lights up as you reach it. */}
        <ol aria-label={t('landing.how.list')} className="border-t border-white/8">
          {STEPS.map((step, index) => (
            <li key={step.icon} className="lp-reveal grid grid-cols-[3.5rem_1fr] gap-x-4 border-b border-white/8 py-7 sm:grid-cols-[4.5rem_1fr]" style={{ '--i': index }}>
              <span aria-hidden="true" className="lp-scroll-lit font-pixel text-4xl leading-none sm:text-5xl" style={{ color: step.color }}>
                {index + 1}
              </span>
              <div className="lp-scroll-lit">
                <h3 className="font-pixel text-2xl leading-tight">{t(`landing.how.${step.icon}.title`)}</h3>
                <p className="mt-2 max-w-[52ch] leading-relaxed text-(--lp-muted)">{t(`landing.how.${step.icon}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

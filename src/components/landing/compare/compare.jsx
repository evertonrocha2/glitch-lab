import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import SectionHead, { WRAP } from '../section-head/section-head.jsx'

// Each row is landing.why.<n>.bot (the chatbot) and landing.why.<n>.us (StudyQuest).
const ROWS = [1, 2, 3, 4, 5, 6]

function Mark({ good }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[11px] leading-none font-semibold ${good ? 'bg-[#1c4a30] text-(--lp-ok)' : 'bg-white/6 text-(--lp-danger)'}`}
    >
      {good ? '✓' : '×'}
    </span>
  )
}

// A chatbot on the left, dim; StudyQuest on the right, in a gold frame.
export default function Compare() {
  const t = useT()
  return (
    <section id="why" aria-labelledby="why-title" className="lp-band scroll-mt-16 py-20 sm:py-28">
      <div className={WRAP}>
        <SectionHead id="why-title" title={t('landing.why.title')} body={t('landing.why.body')} />
        <div className="lp-frame lp-reveal mt-12 sm:mt-14">
          <div aria-hidden="true" className="hidden grid-cols-2 border-b border-white/8 sm:grid">
            <p className="border-r border-white/8 px-5 py-3.5 text-sm font-medium text-(--lp-muted)">
              {t('landing.why.chatbot')}
            </p>
            <p className="bg-[linear-gradient(90deg,rgb(242_193_78/0.16),transparent)] px-5 py-3.5 font-pixel text-sm text-(--lp-gold)">
              StudyQuest
            </p>
          </div>
          <ul aria-label={t('landing.why.list')}>
            {ROWS.map((row) => (
              <li key={row} className="grid border-b border-dashed border-(--lp-line) last:border-b-0 sm:grid-cols-2">
                <p className="flex gap-3 px-5 py-4 text-(--lp-muted) sm:border-r sm:border-white/8">
                  <Mark />
                  <span>
                    <span className="sr-only">{t('landing.why.chatbotSr')}</span>
                    {t(`landing.why.${row}.bot`)}
                  </span>
                </p>
                <p className="flex gap-3 bg-[rgb(111_155_198/0.1)] px-5 py-4">
                  <Mark good />
                  <span>
                    <span className="sr-only">StudyQuest: </span>
                    {t(`landing.why.${row}.us`)}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

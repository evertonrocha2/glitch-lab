import { BADGES } from '../../../../shared/badges.js'
import { CONCEPTS } from '../../../../shared/concepts.js'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'

// Each item is landing.marquee.<id>; the counts fill {count}.
const ITEMS = [
  ['bugTypes', CONCEPTS.length],
  ['arena'],
  ['hints'],
  ['passes'],
  ['mentions'],
  ['timer'],
  ['badges', BADGES.length],
  ['trails'],
  ['export'],
  ['languages'],
]

function Row({ hidden = false }) {
  const t = useT()
  return (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {ITEMS.map(([id, count]) => (
        <li key={id} className="flex items-center gap-8 pr-8 font-pixel text-lg whitespace-nowrap text-[#2a1606] sm:text-xl">
          {t(`landing.marquee.${id}`, { count })}
          <span aria-hidden="true" className="size-2.5 rotate-45 bg-[#2a1606]" />
        </li>
      ))}
    </ul>
  )
}

// A ticker of what's inside, on a strip of gold tape stuck across the page at a slight angle, half
// over the hero (after Slush's marquee band). The second copy makes the loop seamless; reduced
// motion keeps it still.
export default function Marquee() {
  const t = useT()
  return (
    <section aria-label={t('landing.marquee.label')} className="lp-tape relative z-4 -mt-7 overflow-hidden py-3.5">
      <div className="lp-marquee flex w-max">
        <Row />
        <Row hidden />
      </div>
    </section>
  )
}

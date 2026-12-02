import { useId } from 'react'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'

// A round badge whose text runs around its edge and turns slowly, with an arrow in the middle: a
// way down the page that doubles as the hero's one ornament (after monopo's scroll badge).
export default function ScrollBadge({ href, text, label, className = '' }) {
  const path = useId()
  return (
    <a href={href} aria-label={label} className={`lp-scroll-badge group grid size-32 place-items-center ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 100 100" className="lp-scroll-ring absolute inset-0 size-full">
        <defs>
          <path id={path} d="M50,50 m-40,0 a40,40 0 1,1 80,0 a40,40 0 1,1 -80,0" />
        </defs>
        <text className="fill-current text-[9.5px] font-medium tracking-[0.18em]">
          <textPath href={`#${path}`}>{text}</textPath>
        </text>
      </svg>
      <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-(--lp-gold) text-[#2a1606] transition-transform duration-500 group-hover:translate-y-1">
        <PixelGlyph name="arrow" className="h-3.5 w-4 rotate-90" />
      </span>
    </a>
  )
}

import { useState } from 'react'
import { logoParts } from '../pixel-logo/logo-pixels.js'

const { rune, book } = logoParts()

// Both animations (1.6s and 1.2s) repeat every 4.8s. Starting each screen at the page clock's place
// in that loop keeps two screens shown one after the other (the splash, then the game's) in step.
const LOOP_MS = 4800
const phase = () => `-${Math.round((globalThis.performance?.now?.() ?? 0) % LOOP_MS)}ms`

const Run = ({ x, y, width, fill }) => <rect x={x} y={y} width={width} height="1" fill={fill} />

// StudyQuest's loading screen: the mark with its rune floating, the name and a small pixel bar.
// The same screen index.html shows before the app arrives (its styles, .sq-load, live there).
// Props: label (what is loading: read by screen readers, and shown under the bar with showLabel),
// page (covers the whole window), className (size and place when it sits inside a box).
export default function BrandLoading({ label, showLabel = false, page = false, className = '' }) {
  const [delay] = useState(phase)
  return (
    <div role="status" aria-busy="true" aria-label={label} className={`sq-load ${page ? 'sq-load--page' : ''} ${className}`} style={{ '--sq-t': delay }}>
      <div className="sq-load__in" aria-hidden="true">
        <svg className="sq-load__logo" viewBox="0 0 16 16" shapeRendering="crispEdges">
          <g className="sq-load__rune">
            {rune.map((run) => (
              <Run key={`${run.x}-${run.y}`} {...run} />
            ))}
          </g>
          {book.map((run) => (
            <Run key={`${run.x}-${run.y}`} {...run} />
          ))}
        </svg>
        <div className="sq-load__name">
          Study<b>Quest</b>
        </div>
        <div className="sq-load__bar">
          <i />
        </div>
        {showLabel && label && <div className="sq-load__label">{label}</div>}
      </div>
    </div>
  )
}

import { TONES, UI } from './tokens.js'

// The game's box: a flat fill with a hairline edge and a small radius, like the site's panels. The
// fill and the edge are drawn by ::before / ::after (`.gw-frame` in src/index.css), so children are
// never clipped and the edge stays on top. `--f-hi` tints the edge (a branch or rarity color).
//
// Props:
// - as: the element to render ('div' by default; 'button', 'section', 'li'...).
// - tone: 'panel' | 'raised' | 'inset' | 'gold' (unknown falls back to panel).
// - className: layout and padding. Give it at least 4px of padding: outline and bevel take 4px.
//   A child that must sit above the outline (a corner badge) needs z-10.
// - anything else (type, role, aria-*, onClick, ref...) goes to the element.
export default function Frame({ as: Tag = 'div', tone = 'panel', className = '', style, children, ...rest }) {
  const key = Object.hasOwn(TONES, tone) ? tone : 'panel'
  const { bg, hi, lo } = TONES[key]
  return (
    <Tag data-tone={key} className={`gw-frame ${className}`} style={{ '--f-bg': bg, '--f-hi': hi, '--f-lo': lo, '--f-ink': UI.ink, ...style }} {...rest}>
      {children}
    </Tag>
  )
}

// Each tone: the tag's color (--chip) and its text.
const CHIP = {
  gold: { '--chip': '#f2c14e', color: '#2a1606' },
  danger: { '--chip': '#ff5a6e', color: '#ffffff' },
  ok: { '--chip': '#6fe39a', color: '#0e1a12' },
  muted: { '--chip': '#2a3040', color: '#e8eaee' },
  ink: { '--chip': '#0f1115', color: '#e8eaee' },
}

// A small pixel tag (a key hint, a count badge, a level), with notched pixel corners like the
// landing's element tags (`.gw-chip` in src/index.css). tone: 'gold' | 'danger' | 'ok' | 'muted' | 'ink'.
export function Chip({ tone = 'muted', className = '', style, children, ...rest }) {
  return (
    <span className={`gw-chip ${className}`} style={{ ...(CHIP[tone] ?? CHIP.muted), ...style }} {...rest}>
      {children}
    </span>
  )
}

// A block heading inside a panel: the pixel font in normal case, with a hairline running to the right
// edge. level: the heading level (3 by default). id: for aria-labelledby.
export function SectionTitle({ level = 3, id, className = '', children }) {
  const Heading = `h${level}`
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <Heading id={id} className="m-0 shrink-0 font-pixel text-[13px] font-normal leading-none text-[#c9cfd8]">
        {children}
      </Heading>
      <i aria-hidden="true" className="block h-px min-w-4 flex-1 bg-white/8" />
    </div>
  )
}

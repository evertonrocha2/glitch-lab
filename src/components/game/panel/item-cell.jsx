import GameIcon from '../icons/game-icon.jsx'
import { gemTierOf } from '../../../../shared/game/items.js'
import { gemColors, iconOf, tierMark } from '../item-tooltip/item-text.js'
import { RARITY_TRIM, UI } from '../ui/tokens.js'

const CELL = 'relative grid aspect-square w-full min-h-11 min-w-11 place-items-center rounded-md'
// An empty square: a hairline edge and a faint shade at the top, sunk into the panel.
const SUNK = `inset 0 1px 0 rgb(0 0 0 / 0.35)`

// The glow inside a filled square: a soft light of the trim color, stronger for the top rarities.
function glowOf(trim, rarity) {
  const near = rarity === 'legendary' ? 55 : rarity === 'epic' ? 42 : 28
  return `inset 0 0 14px -4px color-mix(in srgb, ${trim} ${near}%, transparent)`
}

// One item square (bag, forge, the Hero tab's doll): its icon on a flat fill tinted by the rarity
// trim (the color the hero's gear wears), a 2px trim border and a soft inner glow. A button,
// so the whole grid is keyboard reachable. pressed: aria-pressed for multi-select; selected: the white ring.
// onPeek(on): the pointer or the keyboard focus came onto the cell (true) or left it (false), for the
// hover tooltip; a touch never peeks (it has no hover, and its tap opens the popover).
// describedBy: the tooltip's id while it shows. popup: a click opens the item's popover; expanded: it is open.
export default function ItemCell({ item, label, selected = false, pressed, onClick, disabled = false, badge, onPeek, describedBy, popup = false, expanded = false }) {
  const trim = gemColors(item)?.border ?? RARITY_TRIM[item.rarity] ?? RARITY_TRIM.common
  const ring = selected || pressed ? ' outline-2 outline-white' : ''
  const peek = onPeek && {
    onPointerEnter: (event) => event.pointerType !== 'touch' && onPeek(true),
    onPointerLeave: () => onPeek(false),
    onFocus: (event) => keyboardFocus(event.currentTarget) && onPeek(true),
    onBlur: () => onPeek(false),
  }
  return (
    <button
      type="button"
      data-item-id={item.id}
      aria-label={label}
      aria-pressed={pressed}
      aria-current={selected ? 'true' : undefined}
      aria-describedby={describedBy}
      aria-haspopup={popup ? 'dialog' : undefined}
      aria-expanded={popup ? expanded : undefined}
      disabled={disabled}
      onClick={onClick}
      {...peek}
      className={`${CELL} border-2${ring} cursor-pointer focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60`}
      style={{ borderColor: trim, backgroundColor: `color-mix(in srgb, ${trim} 10%, ${UI.inset})`, boxShadow: glowOf(trim, item.rarity) }}
    >
      <GameIcon name={iconOf(item)} size={2} />
      {item.kind === 'gem' && gemTierOf(item) > 1 && (
        <b data-part="tier" aria-hidden="true" className="absolute bottom-0.5 right-1 font-pixel text-[9px] font-normal leading-none text-[#c4fff1] [text-shadow:1px_1px_0_#0e1116]">
          {tierMark(gemTierOf(item))}
        </b>
      )}
      {item.upgrade > 0 && <b className="absolute bottom-0.5 right-1 font-pixel text-[9px] font-normal leading-none text-white [text-shadow:1px_1px_0_#120c22]">+{item.upgrade}</b>}
      {badge}
    </button>
  )
}

// A focus that came from the keyboard (a click focuses the button too, but that one peeks by hover).
function keyboardFocus(element) {
  try {
    return element.matches(':focus-visible')
  } catch {
    return true
  }
}

// An empty square: not a control, just the place, sunk into the panel. icon: a faded silhouette of
// what goes there; name: a caption under it (the doll's slot names). Without a label it is hidden
// from screen readers (the bag's free cells, whose count is said once).
export function EmptyCell({ label, icon, name }) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }
  return (
    <span {...a11y} className={`${CELL} border border-white/8 bg-[#0f1115]`} style={{ boxShadow: SUNK }}>
      {icon && <GameIcon name={icon} size={2} className={`opacity-20 [filter:brightness(0)_invert(1)] ${name ? '-translate-y-1' : ''}`} />}
      {name && (
        <span aria-hidden="true" className="absolute inset-x-0.5 bottom-1 truncate text-center font-pixel text-[8px] leading-none text-[#9a8fd0]">
          {name}
        </span>
      )}
    </span>
  )
}

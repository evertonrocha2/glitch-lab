import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Frame from '../ui/frame.jsx'

const BUTTON =
  'gw-pill inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 px-4 font-label text-[13px] font-semibold leading-tight disabled:cursor-not-allowed disabled:opacity-60'
// Each tone is a pill like the site's buttons: plain (raised, hairline edge), solid gold with a light
// top edge (the main action or the pressed choice) and a dark red one for what destroys or fights.
const TONES = {
  default: { style: undefined, text: 'text-[#e8eaee]' },
  gold: {
    style: { '--f-bg': 'linear-gradient(180deg, #ffd977, #f2c14e 55%, #e2a53a)', '--f-hi': 'rgb(255 241 176 / 0.7)' },
    text: 'text-[#2a1606] shadow-[0_0_22px_-8px_rgb(242_193_78/0.8)]',
  },
  danger: { style: { '--f-bg': '#3a121d', '--f-hi': 'rgb(255 90 110 / 0.55)' }, text: 'text-[#ffd3d9]' },
}
// A button that is off for a reason drops its color: a dim gold or red fill read as mud, not as "off".
const OFF = { style: undefined, text: 'text-[#9aa1ad]' }

// A panel button: a pill on the game's flat kit. why: the reason it is off, shown as text under
// it and tied to it with aria-describedby, so a disabled button always says why. busy: an action is
// running. quiet: the why is a plain state (nothing to save), not a problem, so it shows muted.
export function ActionButton({ children, onClick, why = null, busy = false, tone = 'default', pressed, quiet = false }) {
  const whyId = useId()
  const look = why ? OFF : (TONES[tone] ?? TONES.default)
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Frame
        as="button"
        type="button"
        tone="raised"
        disabled={busy || Boolean(why)}
        aria-describedby={why ? whyId : undefined}
        aria-pressed={pressed}
        onClick={onClick}
        style={look.style}
        className={`${BUTTON} ${look.text}`}
      >
        {children}
      </Frame>
      {why && (
        <small id={whyId} className={`text-[10px] ${quiet ? 'text-[#9a93b8]' : 'text-[#ff9aa6]'}`}>
          {why}
        </small>
      )}
    </span>
  )
}


// Salvage destroys the item, so it asks once: the first press shows "Yes" and "Cancel".
export function ConfirmButton({ children, confirmLabel, cancelLabel, onConfirm, why = null, busy = false }) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <ActionButton tone="danger" why={why} busy={busy} onClick={() => setAsking(true)}>
        {children}
      </ActionButton>
    )
  }
  return (
    <span className="inline-flex gap-1.5">
      <ActionButton
        tone="danger"
        busy={busy}
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
      >
        {confirmLabel}
      </ActionButton>
      <ActionButton busy={busy} onClick={() => setAsking(false)}>
        {cancelLabel}
      </ActionButton>
    </span>
  )
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'

// A modal over the page: focus moves in and comes back to the opener, Tab stays inside, Escape and
// the dimmed backdrop close it.
export function GameDialog({ titleId, title, closeLabel, onClose, children, width = 'w-[min(760px,95vw)]' }) {
  const panel = useRef(null)

  useEffect(() => {
    const opener = document.activeElement
    panel.current?.focus()
    return () => opener?.focus?.()
  }, [])

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const items = [...panel.current.querySelectorAll(FOCUSABLE)]
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2">
      <button type="button" tabIndex={-1} aria-label={closeLabel} onClick={onClose} className="absolute inset-0 cursor-default bg-[#05060a]/70 backdrop-blur-[2px]" />
      <Frame
        ref={panel}
        tone="panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        style={{ '--f-radius': '12px' }}
        className={`relative flex max-h-[calc(100dvh-16px)] ${width} flex-col p-1 font-mono text-xs text-[#e8eaee] shadow-[0_24px_60px_-12px_rgb(0_0_0/0.7)] focus-visible:outline-none`}
      >
        <header className="flex items-center justify-between gap-2 border-b border-white/8 px-3 pb-2.5 pt-2.5">
          <h2 id={titleId} className="m-0 font-pixel text-[18px] font-normal leading-none text-white">
            {title}
          </h2>
          <ActionButton onClick={onClose}>{closeLabel}</ActionButton>
        </header>
        <div className="gw-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden p-2">{children}</div>
      </Frame>
    </div>,
    document.body,
  )
}

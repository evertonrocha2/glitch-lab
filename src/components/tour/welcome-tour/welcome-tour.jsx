import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { markTourSeen } from '../../../lib/api.js'
import { useAuth } from '../../../lib/auth/auth-provider.jsx'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import { rememberMyProfile, useMyProfile } from '../../../lib/profile/my-profile.js'
import { closeTour, openTour, rememberSeenHere, seenHere, useTourOpen } from '../../../lib/tour/tour.js'
import BadgeIcon from '../../ui/badge-icon/badge-icon.jsx'
import PixelButton from '../../ui/pixel-button/pixel-button.jsx'

// The steps, in order. nav: the sidebar links to light up (when the sidebar is on screen).
// to: where "Go there" leads. icon: a badge glyph (src/components/ui/badge-icon).
export const TOUR_STEPS = [
  { id: 'welcome', icon: 'first-clue', nav: [] },
  { id: 'board', icon: 'case-closed', nav: ['/board'], to: '/board' },
  { id: 'notes', icon: 'note-taker', nav: ['/notes', '/trail'], to: '/notes' },
  { id: 'daily', icon: 'daily-grinder', nav: ['/daily', '/glitchdle'], to: '/daily' },
  { id: 'arena', icon: 'duelist', nav: ['/arena', '/duel'], to: '/arena' },
  { id: 'world', icon: 'champion', nav: ['/mundo'], to: '/mundo' },
]

const FOCUSABLE = 'a[href], button:not(:disabled)'

// The sidebar links of a step, as one box around them, or null when none is on screen (a phone,
// where the sidebar is a closed drawer, or a test without layout).
function navBox(paths) {
  if (!paths.length) return null
  const links = [...document.querySelectorAll('[data-nav]')].filter((link) => paths.includes(link.dataset.nav))
  const boxes = []
  for (const link of links) {
    if (link.checkVisibility && !link.checkVisibility({ visibilityProperty: true })) continue
    link.scrollIntoView?.({ block: 'nearest' })
    const box = link.getBoundingClientRect()
    if (box.width > 0 && box.height > 0 && box.right > 0 && box.left < window.innerWidth) boxes.push(box)
  }
  if (!boxes.length) return null
  const pad = 4
  const top = Math.min(...boxes.map((box) => box.top)) - pad
  const left = Math.min(...boxes.map((box) => box.left)) - pad
  return {
    top,
    left,
    width: Math.max(...boxes.map((box) => box.right)) + pad - left,
    height: Math.max(...boxes.map((box) => box.bottom)) + pad - top,
  }
}

// Opens the tour on its own once: the first time an account signs in (the server says it hasn't
// seen it, and this browser hasn't either). Then renders it while open.
export default function WelcomeTour() {
  const { user } = useAuth()
  const data = useMyProfile()
  const open = useTourOpen()
  const userId = user?.id

  useEffect(() => {
    if (userId && data?.tourSeen === false && !seenHere(userId)) openTour()
  }, [userId, data?.tourSeen])

  // A sign out closes it.
  useEffect(() => {
    if (!userId) closeTour()
  }, [userId])

  if (!open || !userId) return null
  return <TourDialog userId={userId} data={data} />
}

function TourDialog({ userId, data }) {
  const t = useT()
  const { getToken } = useAuth()
  const navigate = useNavigate()
  const id = useId()
  const [index, setIndex] = useState(0)
  const [spot, setSpot] = useState(null)
  const panel = useRef(null)
  const next = useRef(null)
  const opener = useRef(document.activeElement)
  const step = TOUR_STEPS[index]
  const last = index === TOUR_STEPS.length - 1

  // Closing in any way (skip, done, Escape, "Go there") counts as seen, here and on the server.
  const finish = useCallback(
    (to) => {
      closeTour()
      rememberSeenHere(userId)
      if (data && data.tourSeen !== true) rememberMyProfile(userId, { ...data, tourSeen: true })
      if (data?.tourSeen !== true) {
        ;(async () => {
          try {
            await markTourSeen(await getToken())
          } catch {
            // The browser remembers it anyway; the next device just shows it once more.
          }
        })()
      }
      if (to) navigate(to)
    },
    [userId, data, getToken, navigate],
  )

  const go = useCallback((delta) => setIndex((current) => Math.min(TOUR_STEPS.length - 1, Math.max(0, current + delta))), [])

  // Focus moves in on open and goes back to where it was on close.
  useEffect(() => {
    next.current?.focus()
    const back = opener.current
    return () => {
      if (back && back !== document.body && back.isConnected) back.focus?.()
    }
  }, [])

  // A step that removed the focused button (Back on the first step) hands focus to Next.
  useEffect(() => {
    if (!panel.current?.contains(document.activeElement)) next.current?.focus()
  }, [index])

  // Escape skips, the arrows move, Tab stays inside the window.
  const finishRef = useRef(finish)
  finishRef.current = finish
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        finishRef.current()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        go(1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        go(-1)
      } else if (event.key === 'Tab') {
        const items = [...(panel.current?.querySelectorAll(FOCUSABLE) ?? [])]
        if (!items.length) return
        const first = items[0]
        const end = items.at(-1)
        const inside = panel.current.contains(document.activeElement)
        if (event.shiftKey && (document.activeElement === first || !inside)) {
          event.preventDefault()
          end.focus()
        } else if (!event.shiftKey && (document.activeElement === end || !inside)) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [go])

  // The step's sidebar links get a spotlight; it follows the window's size. The sidebar slides into
  // a drawer (or back) over 200ms when the width crosses 1024px, so a resize measures again after it.
  useLayoutEffect(() => {
    let later = null
    const measure = () => setSpot(navBox(step.nav))
    const onResize = () => {
      measure()
      clearTimeout(later)
      later = setTimeout(measure, 260)
    }
    measure()
    window.addEventListener('resize', onResize)
    return () => {
      clearTimeout(later)
      window.removeEventListener('resize', onResize)
    }
  }, [step])

  return (
    <div className="fixed inset-0 z-80 grid place-items-center overflow-y-auto p-4">
      {spot ? (
        <div
          aria-hidden="true"
          data-testid="tour-spotlight"
          className="pointer-events-none fixed rounded-md shadow-[0_0_0_9999px_rgb(11_13_16/0.78)] ring-2 ring-focus motion-safe:transition-[top,left,width,height] motion-safe:duration-200"
          style={spot}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-void/78" />
      )}
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        className="relative w-full max-w-md rounded-md border border-white/10 bg-panel shadow-[0_24px_60px_-20px_rgb(0_0_0/0.8)] motion-safe:animate-panel-in"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/8 px-5 py-3">
          <div className="flex items-center gap-3">
            <ol aria-hidden="true" className="m-0 flex list-none gap-1.5 p-0">
              {TOUR_STEPS.map((item, at) => (
                <li key={item.id} className={`h-1.5 rounded-full ${at === index ? 'w-4 bg-arcane-hi' : at < index ? 'w-1.5 bg-arcane' : 'w-1.5 bg-line-hi'}`} />
              ))}
            </ol>
            <p className="m-0 text-xs text-muted">{t('tour.count', { step: index + 1, total: TOUR_STEPS.length })}</p>
          </div>
          <button type="button" onClick={() => finish()} className="min-h-10 rounded-md px-2 text-sm text-muted transition-colors hover:text-ink">
            {t('tour.skip')}
          </button>
        </div>

        <div key={step.id} aria-live="polite" className="px-5 pt-5 pb-4">
          <div className="flex items-start gap-4">
            <span className="kit-inset grid size-14 shrink-0 place-items-center">
              <BadgeIcon id={step.icon} className="size-9" />
            </span>
            <div className="min-w-0">
              <h2 id={`${id}-title`} className="m-0 font-pixel text-lg leading-tight text-ink sm:text-xl">
                {t(`tour.${step.id}.title`)}
              </h2>
              <p id={`${id}-body`} className="mt-2 mb-0 text-sm leading-relaxed text-muted">
                {t(`tour.${step.id}.body`)}
              </p>
            </div>
          </div>
          {step.to && (
            <div className="mt-4 sm:pl-18">
              <PixelButton variant="ghost" onClick={() => finish(step.to)} className="px-3.5 py-2 text-sm">
                {t(`tour.${step.id}.go`)}
              </PixelButton>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/8 px-5 py-3">
          {index > 0 ? (
            <PixelButton variant="ghost" onClick={() => go(-1)}>
              {t('tour.back')}
            </PixelButton>
          ) : (
            <span />
          )}
          <PixelButton ref={next} onClick={() => (last ? finish() : go(1))}>
            {last ? t('tour.done') : t('tour.next')}
          </PixelButton>
        </div>
      </div>
    </div>
  )
}

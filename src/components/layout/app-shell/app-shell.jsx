import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { isEmbedded } from '../../../app/embed.js'
import { useAuth } from '../../../lib/auth/auth-provider.jsx'
import { useUnreadMessages } from '../../../lib/chat/unread.js'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import { useMyProfile } from '../../../lib/profile/my-profile.js'
import { useProgressData } from '../../../lib/progress/progress-provider.jsx'
import AssistantPanel, { AssistantButton } from '../../assistant/assistant-panel/assistant-panel.jsx'
import BadgeToasts from '../badge-toasts/badge-toasts.jsx'
import MessageToasts from '../message-toasts/message-toasts.jsx'
import LanguageSelect from '../../ui/language-select/language-select.jsx'
import CommunityIcon from '../../community/community-icon/community-icon.jsx'
import NotificationBell from '../../community/notification-bell/notification-bell.jsx'
import PixelAvatar from '../../ui/pixel-avatar/pixel-avatar.jsx'
import PixelButton from '../../ui/pixel-button/pixel-button.jsx'
import PixelLogo, { Wordmark } from '../../ui/pixel-logo/pixel-logo.jsx'
import StudyTimer from '../study-timer/study-timer.jsx'
import AppNav from '../app-nav/app-nav.jsx'
import { prefetchWorld } from '../../world/world-prefetch.js'

// The page's column: roomy side margins, and wide screens stop at 88rem.
const COLUMN = 'mx-auto max-w-[88rem] px-5 sm:px-8 xl:px-12'

// The sidebar stays hidden on a desktop when the reader hid it (remembered per browser; storage can
// be missing or blocked, then it just shows).
const HIDDEN_KEY = 'sq:nav-hidden'
function readHidden() {
  try {
    return window.localStorage.getItem(HIDDEN_KEY) === '1'
  } catch {
    return false
  }
}

// The signed-in pages: the sidebar with the pages on the left, and beside it the top bar (language,
// assistant, notifications, your account) over the page. Plus the study timer, the message and badge
// toasts and the assistant. The bars and the corner widgets are memoized: a page re-rendering its own
// content (opening a drawer, typing) doesn't redraw them.
// From 1280px the sidebar sits beside the page and a button hides it (the game likes the room);
// below that it is a drawer the menu button opens.
// Inside the game's study window (embed mode, src/app/embed.js) the page shows alone.
export default function AppShell({ children }) {
  const { search, pathname } = useLocation()
  const embedded = isEmbedded(search)
  useWorldPrefetch(!embedded)
  const [hidden, setHidden] = useState(readHidden)
  // The page the drawer was opened on: going to another page closes it.
  const [openAt, setOpenAt] = useState(null)
  const open = openAt === pathname
  const closeDrawer = useCallback(() => setOpenAt(null), [])
  const openDrawer = useCallback(() => setOpenAt(pathname), [pathname])
  const toggleHidden = useCallback(() => {
    setHidden((was) => {
      try {
        window.localStorage.setItem(HIDDEN_KEY, was ? '0' : '1')
      } catch {
        // Remembered for this page only.
      }
      return !was
    })
  }, [])

  if (embedded) {
    return (
      <div className="min-h-screen bg-mist">
        <main className="px-3 pt-4 pb-10 sm:px-5">{children}</main>
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-mist xl:flex">
      <AppSidebar open={open} hidden={hidden} onClose={closeDrawer} />
      <div className="min-w-0 flex-1">
        <AppHeader hidden={hidden} open={open} onOpen={openDrawer} onToggle={toggleHidden} />
        <main className={`${COLUMN} pt-8 pb-28 sm:pt-10`}>{children}</main>
      </div>
      <ShellWidgets />
    </div>
  )
}

// Starts loading the world page's first data (where the hero stands, the game View) once signed in, so
// /mundo opens without waiting (world-prefetch.js). Inside the game's study window the world is open.
function useWorldPrefetch(enabled) {
  const { user, getToken } = useAuth()
  const id = user?.id ?? null
  useEffect(() => {
    if (!enabled || !id || globalThis.navigator?.connection?.saveData) return
    try {
      prefetchWorld(id, getToken)
    } catch {
      // A prefetch is a bonus: the world page loads its own.
    }
  }, [enabled, id, getToken])
}

const ShellWidgets = memo(function ShellWidgets() {
  return (
    <>
      <StudyTimer />
      {/* Message and badge toasts share the corner, in one stack. Empty, it lets clicks through. */}
      <div className="pointer-events-none fixed right-4 bottom-4 z-40 flex w-[calc(100vw-2rem)] max-w-80 flex-col gap-3">
        <MessageToasts />
        <BadgeToasts />
      </div>
      <AssistantPanel />
    </>
  )
})

// The level chip (the spike's): your avatar, the level in gold and a thin XP bar toward the next one.
// It leads to your profile; its name stays "Your profile" for screen readers.
function LevelChip({ avatar, progress }) {
  const t = useT()
  const share = progress?.nextLevelXp ? Math.min(1, Math.max(0, (progress.xp - progress.levelXp) / (progress.nextLevelXp - progress.levelXp))) : progress ? 1 : 0
  return (
    <Link
      to="/profile"
      aria-label={t('app.shell.profile')}
      className="kit-inset flex shrink-0 items-center gap-2.5 p-1 transition-transform hover:-translate-y-0.5 sm:pr-2.5"
    >
      {avatar ? (
        <PixelAvatar seed={avatar.seed} color={avatar.color} className="size-8" />
      ) : (
        <span aria-hidden="true" className="block size-8 border-2 border-ink bg-line motion-safe:animate-skeleton" />
      )}
      <span aria-hidden="true" className="hidden gap-1.5 sm:grid">
        <span className="font-pixel text-xs leading-none text-gold">{progress ? t('app.nav.levelChip', { level: progress.level }) : ' '}</span>
        <span className="block h-[5px] w-[72px] bg-void shadow-[0_0_0_1px_#363e4c]">
          <span className="block h-full bg-linear-to-r from-arcane to-arcane-hi" style={{ width: `${Math.round(share * 100)}%` }} />
        </span>
      </span>
    </Link>
  )
}

// The three bars of a menu button, in pixels.
function MenuIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 7 5" shapeRendering="crispEdges" className="h-3.5 w-5 fill-current">
      <rect x="0" y="0" width="7" height="1" />
      <rect x="0" y="2" width="7" height="1" />
      <rect x="0" y="4" width="7" height="1" />
    </svg>
  )
}

const MENU_BUTTON = 'size-10 shrink-0 cursor-pointer items-center justify-center text-muted transition-colors hover:text-ink'

// full: the name always shows (the sidebar has the room).
function Brand({ className = '', full = false }) {
  return (
    <Link to="/" className={`min-w-0 items-center gap-2 whitespace-nowrap font-pixel text-lg text-ink sm:gap-2.5 sm:text-[22px] ${className}`}>
      <PixelLogo className="size-7 shrink-0 sm:size-8" />
      {/* In the top bar of a narrow phone the right side fills the row, so only the logo shows; the name stays for screen readers. */}
      <Wordmark className={full ? 'truncate' : 'sr-only min-[440px]:not-sr-only min-[440px]:truncate'} />
    </Link>
  )
}

// The sidebar: the brand over the pages. Below 1280px it is a drawer over the page (open), with a
// dimmed backdrop that closes it; from 1280px it sits beside the page unless hidden.
const AppSidebar = memo(function AppSidebar({ open, hidden, onClose }) {
  const progress = useProgressData()
  const unread = useUnreadMessages()
  const t = useT()
  const panel = useRef(null)

  // Open, the drawer takes the focus, and Escape closes it.
  useEffect(() => {
    if (!open) return undefined
    panel.current?.querySelector('nav a[aria-current="page"], nav a')?.focus()
    const onKey = (event) => event.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <>
      {open && <button type="button" aria-label={t('app.nav.close')} onClick={onClose} className="fixed inset-0 z-40 cursor-default bg-void/70 xl:hidden" />}
      <aside
        ref={panel}
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-arcane-hi/15 bg-[#14171d] transition-[translate,visibility] duration-200 xl:sticky xl:top-0 xl:z-auto xl:h-screen xl:w-56 xl:shrink-0 xl:translate-x-0 xl:transition-none ${
          open ? 'translate-x-0' : 'max-xl:invisible max-xl:-translate-x-full'
        } ${hidden ? 'xl:hidden' : 'xl:visible'}`}
      >
        <div className="flex h-16 shrink-0 items-center px-5">
          <Brand full className="flex" />
        </div>
        <div className="gw-scroll min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-6">
          <AppNav level={progress?.level ?? null} unread={unread} onNavigate={onClose} />
        </div>
      </aside>
    </>
  )
})

// The top bar: the menu button (and the brand, while the sidebar is out of sight) on the left; the
// language, the assistant, notifications and your account on the right.
const AppHeader = memo(function AppHeader({ hidden, open, onOpen, onToggle }) {
  const { signOut } = useAuth()
  const progress = useProgressData()
  const avatar = useMyProfile()?.profile.avatar
  const t = useT()
  return (
    <header className="border-b border-arcane-hi/15 bg-[#14171d]">
      <div className={`${COLUMN} flex h-16 items-center justify-between gap-2 sm:gap-3`}>
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <button type="button" aria-label={t('app.nav.open')} aria-expanded={open} onClick={onOpen} className={`-ml-2.5 flex xl:hidden ${MENU_BUTTON}`}>
            <MenuIcon />
          </button>
          <button
            type="button"
            aria-label={t(hidden ? 'app.nav.show' : 'app.nav.hide')}
            aria-expanded={!hidden}
            onClick={onToggle}
            className={`-ml-2.5 hidden xl:flex ${MENU_BUTTON}`}
          >
            <MenuIcon />
          </button>
          <Brand className={`flex ${hidden ? '' : 'xl:hidden'}`} />
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <LanguageSelect compact className="shrink-0" />
          <AssistantButton />
          <NotificationBell />
          <LevelChip avatar={avatar} progress={progress} />
          {/* Phones show just an exit icon; the name stays "Sign out". */}
          <PixelButton variant="ghost" onClick={signOut} aria-label={t('app.shell.signOut')} className="min-w-10 px-1.5 py-1.5 sm:px-3 sm:py-2">
            <CommunityIcon name="exit" className="size-4 sm:hidden" />
            <span className="hidden sm:inline">{t('app.shell.signOut')}</span>
          </PixelButton>
        </div>
      </div>
    </header>
  )
})

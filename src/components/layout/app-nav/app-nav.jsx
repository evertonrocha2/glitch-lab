import { NavLink } from 'react-router'
import { ENEM_ENABLED } from '../../../../shared/features.js'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import { MessagesNavLabel } from '../../chat/messages-nav-link/messages-nav-link.jsx'

// The signed-in pages, grouped as the sidebar shows them.
export const NAV_GROUPS = [
  {
    id: 'study',
    label: 'app.nav.group.study',
    items: [
      { to: '/board', label: 'app.nav.board' },
      ...(ENEM_ENABLED ? [{ to: '/exams/enem', label: 'app.nav.enem' }] : []),
      { to: '/daily', label: 'app.nav.daily' },
      { to: '/glitchdle', label: 'app.nav.glitchdle' },
      { to: '/notes', label: 'app.nav.notes' },
      { to: '/trail', label: 'app.nav.trail' },
    ],
  },
  {
    id: 'play',
    label: 'app.nav.group.play',
    items: [
      { to: '/mundo', label: 'world.nav' },
      { to: '/arena', label: 'arena.nav' },
      { to: '/duel', label: 'duel.nav' },
    ],
  },
  {
    id: 'community',
    label: 'app.nav.group.community',
    items: [
      { to: '/articles', label: 'app.nav.articles' },
      { to: '/events', label: 'events.nav' },
      { to: '/communities', label: 'chat.nav.communities' },
      { to: '/messages', label: 'chat.nav.messages' },
    ],
  },
  {
    id: 'you',
    label: 'app.nav.group.you',
    items: [{ to: '/progress', label: 'app.nav.progress' }],
  },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items)

// Plain reading text, in the case the names are written in; the current page gets a gold edge.
const linkClass = ({ isActive }) =>
  `flex items-center gap-2 border-l-2 px-3 py-2 text-sm transition-colors ${
    isActive ? 'border-gold bg-raised font-medium text-ink' : 'border-transparent text-muted hover:bg-panel hover:text-ink'
  }`

function ItemLabel({ item, level, unread }) {
  const t = useT()
  if (item.to === '/messages') return <MessagesNavLabel unread={unread} />
  if (item.to !== '/progress') return t(item.label)
  return (
    <>
      {t(item.label)}{' '}
      {level != null ? (
        <>
          <span aria-hidden="true" className="bg-gold px-1 py-0.5 font-pixel text-[10px] leading-none text-gold-ink">
            {t('app.nav.levelChip', { level })}
          </span>
          <span className="sr-only">{t('app.nav.levelSr', { level })}</span>
        </>
      ) : (
        // Until the level loads, a gray chip of the same size holds its place.
        <span aria-hidden="true" className="bg-line px-1 py-0.5 font-pixel text-[10px] leading-none text-transparent motion-safe:animate-skeleton">
          {t('app.nav.levelChip', { level: 1 })}
        </span>
      )}
    </>
  )
}

// The pages of the app, as the sidebar's list: one short group after another.
// level: the progress chip (null while loading). unread: unread conversations.
// onNavigate: called when a link is followed (the phone drawer closes on it).
export default function AppNav({ level = null, unread = 0, onNavigate }) {
  const t = useT()
  return (
    <nav aria-label={t('app.nav.main')} className="grid gap-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.id}>
          <p className="m-0 px-3 pb-1.5 text-xs text-muted/70">{t(group.label)}</p>
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {group.items.map((item) => (
              <li key={item.to}>
                {/* data-nav: the welcome tour finds the links it lights up by it. */}
                <NavLink to={item.to} onClick={onNavigate} className={linkClass} data-nav={item.to}>
                  <ItemLabel item={item} level={level} unread={unread} />
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

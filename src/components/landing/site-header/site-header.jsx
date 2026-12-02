import { Link } from 'react-router'
import { useAuth } from '../../../lib/auth/auth-provider.jsx'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import LanguageSelect from '../../ui/language-select/language-select.jsx'
import PixelLogo from '../../ui/pixel-logo/pixel-logo.jsx'

const navLink =
  'block whitespace-nowrap rounded-full px-3.5 py-2 text-sm text-[#c9cfd8] transition-colors duration-300 hover:bg-white/8 hover:text-white'

// The wordmark: "Study" in the text color, "Quest" in gold.
export function Wordmark({ className = 'text-[22px]' }) {
  return (
    <span className={`font-pixel leading-none text-(--lp-text) ${className}`}>
      Study<span className="text-(--lp-gold)">Quest</span>
    </span>
  )
}

// A glass pill floating over the page (after the floating nav of General Intelligence): the night
// shows through it, and a thin gold line along its bottom edge fills as you scroll down.
export default function SiteHeader() {
  const { user } = useAuth()
  const t = useT()
  return (
    <header className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4 sm:px-6">
      <div className="lp-nav-pill relative mx-auto flex h-16 max-w-[1180px] items-center gap-3 overflow-hidden rounded-full pr-3 pl-5 sm:gap-6 sm:pr-4 sm:pl-8">
        <a href="#top" aria-label={t('landing.nav.home')} className="flex shrink-0 items-center gap-2.5">
          <PixelLogo className="size-7 sm:size-8" />
          <Wordmark className="text-lg sm:text-[22px]" />
        </a>
        <nav aria-label={t('landing.nav.label')} className="ml-auto flex items-center gap-2 sm:gap-3 lg:ml-0 lg:flex-1">
          <ul className="mr-auto hidden items-center gap-1 lg:flex">
            <li>
              <a href="#modes" className={navLink}>
                {t('landing.nav.modes')}
              </a>
            </li>
            <li>
              <a href="#how" className={navLink}>
                {t('landing.nav.how')}
              </a>
            </li>
            <li>
              <a href="#quests" className={navLink}>
                {t('landing.nav.quests')}
              </a>
            </li>
            <li>
              <a href="#faq" className={navLink}>
                {t('landing.nav.faq')}
              </a>
            </li>
            <li>
              <Link to="/articles" className={navLink}>
                {t('landing.nav.articles')}
              </Link>
            </li>
          </ul>
          {user ? (
            <Link to="/board" className={navLink}>
              {t('landing.nav.board')}
            </Link>
          ) : (
            <Link to="/login" className={navLink}>
              {t('landing.nav.signIn')}
            </Link>
          )}
          <LanguageSelect compact className="lp-lang" />
          {!user && (
            <Link to="/login?mode=signup" className="lp-btn lp-btn-gold lp-btn-sm hidden sm:inline-flex">
              {t('landing.nav.signUp')}
            </Link>
          )}
        </nav>
        <span aria-hidden="true" className="lp-progress absolute inset-x-6 bottom-0 h-px bg-linear-to-r from-transparent via-(--lp-gold) to-transparent" />
      </div>
    </header>
  )
}

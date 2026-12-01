import { Link } from 'react-router'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'

// A way into the endless arena from pages whose content runs out (the dailies, the trail).
export default function ArenaTeaser({ className = '' }) {
  const t = useT()
  return (
    <Link
      to="/arena"
      className={`group flex items-center gap-4 border-2 border-ink bg-white p-4 shadow-pixel transition-transform hover:-translate-y-0.5 sm:gap-5 sm:p-5 ${className}`}
    >
      <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center border-2 border-ink bg-mist text-gold">
        <PixelGlyph name="bolt" className="size-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-label text-[10px] text-secondary">{t('arena.teaser.kicker')}</span>
        <span className="mt-0.5 block font-pixel text-xl font-bold text-ink group-hover:text-primary">{t('arena.teaser.title')}</span>
        <span className="mt-0.5 block text-sm text-muted">{t('arena.teaser.lead')}</span>
      </span>
      <PixelGlyph name="arrow" className="hidden h-3.5 w-4 text-primary sm:block" />
    </Link>
  )
}

import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import BrandLoading from '../../ui/brand-loading/brand-loading.jsx'
import Frame from '../ui/frame.jsx'

// The game while it loads: the console's own frame, at the size the game arrives in, with the
// StudyQuest mark in the middle. The world page shows it while it asks where the hero stands and
// the game view while it asks for the hero: the same box both times, so nothing moves or grows.
//
// The hidden boxes only hold the size, and mirror game-view.jsx: the scene (16:10 on a wide screen,
// 4:5 on a phone, with the walking pad under it) over the status line with the words it opens on,
// and the 400px panel beside them from 1024px up.
export default function GameLoading({ label }) {
  const t = useT()
  return (
    <div className="mt-6 pb-16 lg:pb-0">
      <Frame tone="panel" className="relative grid gap-2 p-1.5 shadow-pixel lg:grid-cols-[minmax(0,1fr)_400px] lg:p-2">
        <div aria-hidden="true" className="invisible flex min-w-0 flex-col gap-2">
          <div className="border-2 border-transparent">
            <div className="aspect-[4/5] w-full lg:aspect-[16/10]" />
          </div>
          {/* The phone's walking pad: three 48px keys a side, 4px apart. */}
          <div className="h-[152px] sm:hidden" />
          <Frame tone="inset" className="flex min-h-11 flex-wrap items-center px-3 py-1.5 font-mono text-xs">
            <div className="m-0 min-w-0 flex-1 leading-relaxed">
              <p className="m-0">
                <b className="font-pixel text-[12px] font-normal">{t('world.view.idle')}</b>
              </p>
              <p className="m-0 text-[11px]">{t('world.view.help')}</p>
            </div>
          </Frame>
        </div>
        <div aria-hidden="true" className="hidden min-h-[440px] lg:block" />
        <BrandLoading
          label={label ?? t('game.view.loading')}
          showLabel
          className="absolute inset-1.5 rounded-md border border-white/10 !bg-[#0d1017] shadow-[-2px_-2px_0_#0a0818,2px_2px_0_#3e3170] lg:inset-2"
        />
      </Frame>
    </div>
  )
}

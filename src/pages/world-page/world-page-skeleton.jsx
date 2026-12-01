import GameLoading from '../../components/game/loading/game-loading.jsx'
import { useT } from '../../lib/i18n/I18nProvider.jsx'

// Glitch World while it loads: the game's own loading screen, the one the game view carries on with.
export default function WorldPageSkeleton() {
  const t = useT()
  return <GameLoading label={t('world.page.loading')} />
}

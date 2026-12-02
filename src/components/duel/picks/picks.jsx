import { DUEL_CONCEPTS, DUEL_LANGUAGES } from '../../../../shared/duel.js'
import { languageById } from '../../../../shared/riddle/languages.js'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import { useLabels } from '../../../lib/i18n/labels.js'

const languageName = (id) => languageById(id)?.name ?? id

// What a duel is about, as one short line: "JavaScript, Off by one", or "a bit of everything".
export function usePicksText() {
  const t = useT()
  const labels = useLabels()
  return (picks) => {
    const parts = [...(picks?.languages ?? []).map(languageName), ...(picks?.concepts ?? []).map(labels.concept)]
    return parts.length ? parts.join(', ') : t('duel.picks.anything')
  }
}

// The line the waiting room and the invitation show.
export function PicksLine({ picks }) {
  const t = useT()
  const text = usePicksText()
  return (
    <p className="mt-3 text-sm text-ink">
      <span className="font-label text-[10px] text-secondary">{t('duel.picks.label')}: </span>
      {text(picks)}
    </p>
  )
}

function Chip({ pressed, onClick, children, disabled }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-9 border-2 border-ink px-3 py-1.5 font-label text-xs transition-colors disabled:opacity-60 ${pressed ? 'bg-primary text-white' : 'bg-white text-ink hover:bg-primary-soft'}`}
    >
      {children}
    </button>
  )
}

// One list of options: "Any" clears it, every other chip goes on and off.
function Group({ title, ids, chosen, name, onChange, disabled }) {
  const t = useT()
  const toggle = (id) => onChange(chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id])
  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="font-label text-xs text-ink">{title}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        <Chip pressed={chosen.length === 0} onClick={() => onChange([])} disabled={disabled}>
          {t('duel.picks.any')}
        </Chip>
        {ids.map((id) => (
          <Chip key={id} pressed={chosen.includes(id)} onClick={() => toggle(id)} disabled={disabled}>
            {name(id)}
          </Chip>
        ))}
      </div>
    </fieldset>
  )
}

// Before a duel: which languages and bug types it is about (shared/duel.js has the rules).
export function PicksPicker({ picks, onChange, disabled = false }) {
  const t = useT()
  const labels = useLabels()
  return (
    <section aria-labelledby="duel-picks" className="border-b-2 border-dashed border-line pb-5">
      <h3 id="duel-picks" className="font-label text-sm text-ink">
        {t('duel.picks.title')}
      </h3>
      <p className="mt-1 text-sm text-muted">{t('duel.picks.how')}</p>
      <Group
        title={t('duel.picks.languages')}
        ids={DUEL_LANGUAGES}
        chosen={picks.languages}
        name={languageName}
        onChange={(languages) => onChange({ ...picks, languages })}
        disabled={disabled}
      />
      <Group
        title={t('duel.picks.concepts')}
        ids={DUEL_CONCEPTS}
        chosen={picks.concepts}
        name={labels.concept}
        onChange={(concepts) => onChange({ ...picks, concepts })}
        disabled={disabled}
      />
      <p className="mt-4 text-xs text-muted">{t('duel.picks.rule')}</p>
    </section>
  )
}

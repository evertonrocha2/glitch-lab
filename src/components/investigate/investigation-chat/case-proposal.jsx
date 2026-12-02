import { useEffect, useRef } from 'react'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import { useLabels } from '../../../lib/i18n/labels.js'
import PixelButton from '../../ui/pixel-button/pixel-button.jsx'

const textClass = 'whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-ink'

// The case card the investigator proposes: a preview, then Add to board or Not quite.
// message: the answer that carries it ({ proposal, cardState, caseId, cardError }).
export default function CaseProposal({ message, creating, onAccept, onDismiss, onReopen, onOpenCase }) {
  const t = useT()
  const labels = useLabels()
  const { proposal, cardState } = message
  const openButton = useRef(null)
  const wasCreated = useRef(cardState === 'created')

  // Once the card is on the board, focus goes to the way to open it (the Add button is gone).
  useEffect(() => {
    if (cardState === 'created' && !wasCreated.current) openButton.current?.focus()
    wasCreated.current = cardState === 'created'
  }, [cardState])

  if (cardState === 'dismissed') {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>{t('investigate.card.dismissed')}</span>
        <PixelButton variant="ghost" onClick={() => onReopen(message.id)} className="px-2.5 py-1.5 text-xs">
          {t('investigate.card.undo')}
        </PixelButton>
      </div>
    )
  }

  const created = cardState === 'created'
  const busy = creating === message.id
  return (
    <section aria-label={t('investigate.card.kicker')} className="mt-3 border-2 border-ink bg-primary-soft p-3">
      <p className="font-label text-[10px] text-primary">{t('investigate.card.kicker')}</p>
      {!created && <p className="mt-1 text-sm text-ink">{t('investigate.card.lead')}</p>}

      <div className="mt-2.5 border-2 border-ink bg-white p-3">
        <p className="flex flex-wrap items-center gap-1.5">
          <span className="bg-primary-soft px-1.5 py-0.5 text-xs font-semibold text-primary">{labels.concept(proposal.concept)}</span>
          {proposal.language !== 'unknown' && <span className="border border-line px-1.5 py-0.5 font-mono text-xs text-muted">{proposal.language}</span>}
        </p>
        <p className="mt-2 wrap-break-word font-pixel text-lg font-bold leading-tight text-ink">{proposal.title}</p>
        {proposal.error && <pre className="mt-1.5 max-h-24 overflow-auto whitespace-pre-wrap wrap-break-word font-mono text-xs text-ink/80">{proposal.error}</pre>}
        {proposal.context && (
          <p className="mt-1.5 text-sm text-ink">
            <span className="font-label text-[10px] text-muted">{t('investigate.card.tryingTo')}</span> {proposal.context}
          </p>
        )}
        <p className={`mt-2 ${textClass}`}>{proposal.summary}</p>
        <details className="mt-2 text-sm">
          <summary className="flex min-h-10 cursor-pointer items-center font-label text-[10px] text-primary">{t('investigate.card.why')}</summary>
          <p className={textClass}>{proposal.cause}</p>
        </details>
      </div>

      {created ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-ink">{t('investigate.card.created')}</p>
          <PixelButton ref={openButton} variant="secondary" onClick={() => onOpenCase(message.caseId)} className="px-3 py-2 text-xs">
            {t('investigate.card.open')}
          </PixelButton>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <PixelButton onClick={() => onAccept(message.id)} disabled={Boolean(creating)} className="px-3 py-2 text-xs">
            {busy ? t('investigate.card.adding') : t('investigate.card.add')}
          </PixelButton>
          <PixelButton variant="ghost" onClick={() => onDismiss(message.id)} disabled={busy} className="px-3 py-2 text-xs">
            {t('investigate.card.notQuite')}
          </PixelButton>
        </div>
      )}
      {message.cardError && (
        <p role="alert" className="mt-2 text-sm text-ink">
          {message.cardError}
        </p>
      )}
    </section>
  )
}

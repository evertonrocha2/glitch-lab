import { useEffect, useRef, useState } from 'react'
import { INVESTIGATE_LIMITS } from '../../../../shared/investigate.js'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import { turnsUsed } from '../../../lib/investigate/investigation-chat.js'
import { useInvestigationChat } from '../../../lib/investigate/use-investigation-chat.js'
import ReplyText, { TypingCaret } from '../../assistant/reply-text/reply-text.jsx'
import PixelButton from '../../ui/pixel-button/pixel-button.jsx'
import CaseProposal from './case-proposal.jsx'

const EXAMPLES = ['loop', 'undefined', 'wait']
const fieldClass = 'block w-full border-2 border-ink px-2.5 py-2 text-ink placeholder:text-muted focus-visible:rounded-none focus-visible:outline-offset-0'
const pasted = 'mt-1 max-h-48 overflow-auto whitespace-pre-wrap wrap-break-word border-2 border-ink bg-white p-2.5 font-mono text-xs leading-relaxed text-ink'

function StudentBubble({ message }) {
  const t = useT()
  return (
    <div className="flex flex-col items-end gap-1.5">
      {message.content && (
        <p className="max-w-[85%] whitespace-pre-line wrap-break-word border-2 border-ink bg-primary-soft px-3 py-2 text-sm text-ink shadow-pixel">
          <span className="sr-only">{t('investigate.you')}: </span>
          {message.content}
        </p>
      )}
      {message.error && (
        <figure className="w-full max-w-[85%]">
          <figcaption className="font-label text-[10px] text-muted">{t('investigate.yourError')}</figcaption>
          <pre className={pasted}>{message.error}</pre>
        </figure>
      )}
      {message.code && (
        <figure className="w-full max-w-[85%]">
          <figcaption className="font-label text-[10px] text-muted">{t('investigate.yourCode')}</figcaption>
          <pre className={pasted}>{message.code}</pre>
        </figure>
      )}
    </div>
  )
}

function InvestigatorBubble({ text, children }) {
  const t = useT()
  return (
    <div className="border-2 border-ink bg-white p-3 shadow-pixel-muted">
      <p className="font-label text-[10px] text-primary">{t('investigate.investigator')}</p>
      <div className="mt-1.5">
        <ReplyText text={text} />
      </div>
      {children}
    </div>
  )
}

// "New investigation" as a chat: the student tells the bug in their own words (an error or code is
// optional), the AI asks at most a couple of short questions, then proposes a case card they add to
// the board. onCreated(case) once a card is on the board; onOpenCase(id) shows it there.
export default function InvestigationChat({ onCreated, onOpenCase }) {
  const t = useT()
  const chat = useInvestigationChat({ onCreated })
  const { messages, pending, error, announcement, creating, atCap, created } = chat
  const [draft, setDraft] = useState('')
  const [errorText, setErrorText] = useState('')
  const [code, setCode] = useState('')
  const [withError, setWithError] = useState(false)
  const [withCode, setWithCode] = useState(false)
  const input = useRef(null)
  const log = useRef(null)
  const empty = messages.length === 0 && !pending
  const done = Boolean(created)
  const locked = atCap || done
  const canSend = !pending && !locked && Boolean(draft.trim() || (withError && errorText.trim()) || (withCode && code.trim()))

  // biome-ignore lint/correctness/useExhaustiveDependencies: these are the moments the log grows.
  useEffect(() => {
    log.current?.scrollTo?.({ top: log.current.scrollHeight })
  }, [messages.length, pending, error])

  function submit() {
    if (!canSend) return
    if (chat.send(draft, { error: withError ? errorText : '', code: withCode ? code : '' })) {
      setDraft('')
      setErrorText('')
      setCode('')
      setWithError(false)
      setWithCode(false)
    }
  }

  function startOver() {
    chat.startOver()
    input.current?.focus()
  }

  // Said once per answer (and once when a card is added), never while the student types.
  const spoken = !announcement
    ? ''
    : announcement.created
      ? t('investigate.card.announceCreated', { title: announcement.created.title })
      : [announcement.text, announcement.proposal && t('investigate.card.announce', { title: announcement.proposal.title })].filter(Boolean).join(' ')

  return (
    <section aria-labelledby="investigate-title" className="flex flex-col">
      <header className="flex items-center gap-3 border-b-2 border-ink px-4 py-3 sm:px-5">
        <span className="min-w-0 flex-1">
          <h2 id="investigate-title" className="font-label text-sm text-primary">
            {t('investigate.title')}
          </h2>
          <span className="block truncate text-xs text-muted">{t('investigate.subtitle')}</span>
        </span>
        {!empty && (
          <PixelButton variant="ghost" onClick={startOver} className="shrink-0 px-3 py-2 text-xs">
            {t('investigate.startOver')}
          </PixelButton>
        )}
      </header>

      <p className="sr-only" aria-live="polite" aria-atomic="true" data-testid="investigate-announcer">
        {spoken}
      </p>
      <div ref={log} role="log" aria-live="off" aria-busy={pending} aria-label={t('investigate.log')} className="max-h-[32rem] min-h-40 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
        <InvestigatorBubble text={t('investigate.hello')}>
          <p className="mt-2 text-sm text-muted">{t('investigate.helloMore')}</p>
          {empty && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted">{t('investigate.examples')}</span>
              {EXAMPLES.map((id) => (
                <PixelButton
                  key={id}
                  variant="ghost"
                  onClick={() => {
                    setDraft(t(`investigate.example.${id}`))
                    input.current?.focus()
                  }}
                  className="px-2.5 py-1.5 text-xs"
                >
                  {t(`investigate.example.${id}`)}
                </PixelButton>
              ))}
            </div>
          )}
        </InvestigatorBubble>

        {messages.map((message) =>
          message.role === 'user' ? (
            <StudentBubble key={message.id} message={message} />
          ) : (
            <InvestigatorBubble key={message.id} text={message.content}>
              {message.proposal && (
                <CaseProposal
                  message={message}
                  creating={creating}
                  onAccept={chat.acceptCard}
                  onDismiss={chat.dismissCard}
                  onReopen={chat.reopenCard}
                  onOpenCase={onOpenCase}
                />
              )}
            </InvestigatorBubble>
          ),
        )}

        {pending && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted">
            {t('investigate.thinking')}
            <TypingCaret />
          </p>
        )}

        {error && (
          <div role="alert" className="border-2 border-ink bg-white p-3 text-sm shadow-pixel-muted">
            <p>{error}</p>
            <PixelButton variant="secondary" onClick={chat.retry} className="mt-2.5 px-3 py-1.5 text-xs">
              {t('investigate.retry')}
            </PixelButton>
          </div>
        )}

        {atCap && !done && !pending && <p className="border-2 border-dashed border-ink bg-white p-3 text-sm text-ink">{t('investigate.capReached')}</p>}
      </div>

      {done ? (
        <div className="flex flex-wrap items-center gap-2 border-t-2 border-ink px-4 py-3 sm:px-5">
          <PixelButton onClick={startOver} className="px-4 py-2.5">
            {t('investigate.card.another')}
          </PixelButton>
        </div>
      ) : (
        <form
          className="border-t-2 border-ink px-4 py-3 sm:px-5"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <label htmlFor="investigate-message" className="sr-only">
            {t('investigate.label')}
          </label>
          <textarea
            id="investigate-message"
            ref={input}
            rows={2}
            value={draft}
            disabled={locked}
            maxLength={INVESTIGATE_LIMITS.message}
            placeholder={t('investigate.placeholder')}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                submit()
              }
            }}
            className={`${fieldClass} min-h-11 resize-none bg-white text-sm disabled:bg-mist`}
          />
          {withError && (
            <>
              <label htmlFor="investigate-error" className="mt-2 block font-label text-[10px] text-ink">
                {t('investigate.errorLabel')}
              </label>
              <textarea
                id="investigate-error"
                rows={3}
                value={errorText}
                maxLength={INVESTIGATE_LIMITS.error}
                spellCheck={false}
                placeholder={t('investigate.errorPlaceholder')}
                onChange={(event) => setErrorText(event.target.value)}
                className={`${fieldClass} mt-1 resize-y bg-mist font-mono text-xs`}
              />
            </>
          )}
          {withCode && (
            <>
              <label htmlFor="investigate-code" className="mt-2 block font-label text-[10px] text-ink">
                {t('investigate.codeLabel')}
              </label>
              <textarea
                id="investigate-code"
                rows={5}
                value={code}
                maxLength={INVESTIGATE_LIMITS.code}
                spellCheck={false}
                placeholder={t('investigate.codePlaceholder')}
                onChange={(event) => setCode(event.target.value)}
                className={`${fieldClass} mt-1 resize-y bg-mist font-mono text-xs`}
              />
            </>
          )}
          {(withError || withCode) && <p className="mt-1.5 text-xs text-muted">{t('investigate.secrets')}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <PixelButton variant="ghost" onClick={() => setWithError(!withError)} aria-expanded={withError} disabled={locked} className="px-3 py-2 text-xs">
              {withError ? t('investigate.removeError') : t('investigate.addError')}
            </PixelButton>
            <PixelButton variant="ghost" onClick={() => setWithCode(!withCode)} aria-expanded={withCode} disabled={locked} className="px-3 py-2 text-xs">
              {withCode ? t('investigate.removeCode') : t('investigate.addCode')}
            </PixelButton>
            <span className="ml-auto text-xs text-muted">{t('investigate.turns', { used: turnsUsed(messages), max: INVESTIGATE_LIMITS.turns })}</span>
            <PixelButton type="submit" disabled={!canSend} className="px-4 py-2.5">
              {t('investigate.send')}
            </PixelButton>
          </div>
          <p className="mt-2 hidden text-xs text-muted sm:block">{t('investigate.keys')}</p>
        </form>
      )}
    </section>
  )
}

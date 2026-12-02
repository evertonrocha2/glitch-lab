import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthError, createCaseFromChat, investigateTurn } from '../api.js'
import { useAuth } from '../auth/auth-provider.jsx'
import { atTurnCap, createdCard, loadInvestigation, saveInvestigation, toApiMessages } from './investigation-chat.js'

const newId = () => crypto.randomUUID()

// The investigation chat's state: messages ({ id, role, content, error?, code?, proposal?, token?,
// cardState?, caseId?, cardError?, guarded? }), whether an answer is on its way, the last error,
// and what screen readers should hear once. Nothing is sent until the student sends a message.
// onCreated(case): a proposed card was confirmed and is on the board now.
export function useInvestigationChat({ onCreated } = {}) {
  const { user, getToken, signOut } = useAuth()
  const userId = user?.id
  const [messages, setMessages] = useState(() => (userId ? loadInvestigation(userId) : []))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [announcement, setAnnouncement] = useState(null)
  const [creating, setCreating] = useState(null)
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  const pendingRef = useRef(false)
  const creatingRef = useRef(null)
  const callRef = useRef(null)
  // Bumped by Start over, so a late answer can't land in the wrong chat.
  const chat = useRef(0)

  const update = useCallback(
    (next) => {
      messagesRef.current = next
      setMessages(next)
      if (userId) saveInvestigation(userId, next)
    },
    [userId],
  )

  const abandon = useCallback(() => {
    chat.current++
    callRef.current?.abort()
    callRef.current = null
    pendingRef.current = false
  }, [])

  // Leaving the page drops the answer in flight; what was said stays for next time.
  useEffect(() => abandon, [abandon])

  const ask = useCallback(
    async (history) => {
      const call = chat.current
      pendingRef.current = true
      setPending(true)
      setError('')
      try {
        const answer = await investigateTurn({ messages: toApiMessages(history) }, await getToken())
        if (call !== chat.current) return
        const reply = {
          id: newId(),
          role: 'assistant',
          content: answer.reply,
          ...(answer.proposal && answer.token ? { proposal: answer.proposal, token: answer.token, cardState: 'open' } : {}),
          ...(answer.guard ? { guarded: true } : {}),
        }
        // A message the guard turned away is kept on screen, but never sent again.
        const asked = answer.guard ? messagesRef.current.map((item, index, list) => (index === list.length - 1 ? { ...item, guarded: true } : item)) : messagesRef.current
        update([...asked, reply])
        setAnnouncement({ id: reply.id, text: answer.reply, proposal: reply.proposal ?? null })
      } catch (err) {
        if (call !== chat.current) return
        if (err instanceof AuthError) await signOut()
        else setError(err.message)
      } finally {
        if (call === chat.current) {
          pendingRef.current = false
          setPending(false)
        }
      }
    },
    [getToken, signOut, update],
  )

  // false when there is nothing to send, an answer is still coming, the chat is at its cap or its
  // card is already on the board.
  const send = useCallback(
    (text, { error: pastedError = '', code = '' } = {}) => {
      const content = text.trim()
      const errorText = pastedError.trim()
      if (!content && !errorText && !code.trim()) return false
      if (pendingRef.current || atTurnCap(messagesRef.current) || createdCard(messagesRef.current)) return false
      const message = { id: newId(), role: 'user', content, ...(errorText ? { error: errorText } : {}), ...(code.trim() ? { code } : {}) }
      const history = [...messagesRef.current, message]
      update(history)
      ask(history)
      return true
    },
    [update, ask],
  )

  // After a failed answer the last message is still the student's: send it again.
  const retry = useCallback(() => {
    if (pendingRef.current || messagesRef.current.at(-1)?.role !== 'user') return
    ask(messagesRef.current)
  }, [ask])

  const startOver = useCallback(() => {
    abandon()
    update([])
    setPending(false)
    setError('')
    setAnnouncement(null)
  }, [abandon, update])

  const setCard = useCallback((id, patch) => update(messagesRef.current.map((item) => (item.id === id ? { ...item, ...patch } : item))), [update])
  const dismissCard = useCallback((id) => setCard(id, { cardState: 'dismissed' }), [setCard])
  const reopenCard = useCallback((id) => setCard(id, { cardState: 'open', cardError: '' }), [setCard])

  // The proposed card goes on the board as the AI wrote it (the server signed it). No AI call.
  const acceptCard = useCallback(
    async (id) => {
      const message = messagesRef.current.find((item) => item.id === id)
      if (!message?.token || creatingRef.current) return
      creatingRef.current = id
      setCreating(id)
      setCard(id, { cardError: '' })
      try {
        const made = await createCaseFromChat(message.token, await getToken())
        setCard(id, { cardState: 'created', caseId: made.id })
        setAnnouncement({ id: `${id}:created`, created: message.proposal })
        onCreated?.(made)
      } catch (err) {
        if (err instanceof AuthError) await signOut()
        else setCard(id, { cardError: err.message })
      } finally {
        creatingRef.current = null
        setCreating(null)
      }
    },
    [getToken, onCreated, setCard, signOut],
  )

  return {
    messages,
    pending,
    error,
    announcement,
    creating,
    send,
    retry,
    startOver,
    acceptCard,
    dismissCard,
    reopenCard,
    atCap: atTurnCap(messages),
    created: createdCard(messages),
  }
}

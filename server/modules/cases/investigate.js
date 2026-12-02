import { INVESTIGATE_LIMITS, PROPOSAL_HOURS } from '../../../shared/investigate.js'
import { LIMITS } from '../../../shared/limits.js'
import { readSigned, signData } from '../../infra/security/session.js'
import { noEmDash } from '../assistant/specialists.js'
import { clip } from '../assistant/text.js'
import { parseAnalysis } from './analysis.js'

// "New investigation" as a chat: the request (the chat so far), the AI's answer (a short question
// or a case card), and the signed proposal the student confirms.

const INVALID = { status: 400, message: 'Invalid request.' }
const ROLES = ['user', 'assistant']
const isText = (value) => typeof value === 'string'
const tooLong = (message) => ({ status: 413, message })

export const investigateCapMessage = () => `This investigation reached its limit of ${INVESTIGATE_LIMITS.turns} messages. Start over to keep going.`

// One message with only what the API reads: role and text, and the error or code a student pasted.
// Code is never trimmed: indentation can be the bug itself.
function cleanMessage(item) {
  if (!item || !ROLES.includes(item.role) || !isText(item.content)) return INVALID
  if (item.content.length > INVESTIGATE_LIMITS.message) return tooLong(`Too long. Keep each message under ${INVESTIGATE_LIMITS.message} characters.`)
  const clean = { role: item.role, content: item.content }
  if (item.role !== 'user') return { value: clean }
  for (const field of ['error', 'code']) {
    if (item[field] === undefined || item[field] === '') continue
    if (!isText(item[field])) return INVALID
    if (item[field].length > INVESTIGATE_LIMITS[field]) {
      return tooLong(`Too long. Keep the error under ${INVESTIGATE_LIMITS.error} characters and the code under ${INVESTIGATE_LIMITS.code}.`)
    }
    if (item[field].trim()) clean[field] = field === 'error' ? item[field].trim() : item[field]
  }
  return { value: clean }
}

const said = (item) => item.content.trim() !== '' || Boolean(item.error) || Boolean(item.code)
export const studentTurns = (messages) => messages.filter((item) => item.role === 'user').length

// { value: { messages } } or { status, message }. The chat opens with the student's description,
// ends with their newest message, and every message of theirs says something (words, an error or
// code). Past the turn cap: 409.
export function parseInvestigation(body) {
  const list = body?.messages
  if (!Array.isArray(list) || list.length === 0) return INVALID
  if (list.filter((item) => item?.role === 'user').length > INVESTIGATE_LIMITS.turns) return { status: 409, message: investigateCapMessage() }
  if (list.length > INVESTIGATE_LIMITS.turns * 2) return INVALID
  const messages = []
  for (const item of list) {
    const clean = cleanMessage(item)
    if (!clean.value) return clean
    messages.push(clean.value)
  }
  if (messages[0].role !== 'user' || messages.at(-1).role !== 'user') return INVALID
  if (messages.some((item) => item.role === 'user' && !said(item))) return { status: 400, message: 'Tell me what is going wrong first.' }
  return { value: { messages } }
}

const filled = (value) => isText(value) && value.trim() !== ''
// A trimmed text with no em dash, cut to max, or ''.
const tidy = (value, max) => (filled(value) ? clip(noEmDash(value.trim()), max) : '')

export const TITLE_MAX = 100
const REPLY_MAX = 600

// The error a case keeps: the last one the student pasted in the error box, or one the AI quoted
// that really is in what they wrote (pasted inside their words). Never one the AI made up.
function caseError(messages, quoted) {
  const pasted = messages.findLast((item) => item.role === 'user' && item.error)?.error
  if (pasted) return pasted.slice(0, LIMITS.error)
  const text = filled(quoted) ? quoted.trim() : ''
  if (!text) return ''
  const wrote = messages.filter((item) => item.role === 'user').some((item) => item.content.includes(text) || item.code?.includes(text))
  return wrote ? text.slice(0, LIMITS.error) : ''
}

// The case the AI's card makes, in the shape the store and the rest of the app read. Throws when
// the card misses a required field (parseAnalysis) or its title.
export function chatCase(answer, messages) {
  const parsed = parseAnalysis(answer)
  const title = tidy(answer?.title, TITLE_MAX)
  if (!title) throw new Error('AI case card has no title')
  const first = messages.find((item) => item.role === 'user')
  const context = tidy(answer?.context, LIMITS.context) || clip(first.content.trim().split('\n')[0], LIMITS.context)
  return {
    kind: 'error',
    error: caseError(messages, answer?.error_text),
    code: messages.findLast((item) => item.role === 'user' && item.code)?.code ?? '',
    context,
    files: [],
    title,
    ...parsed,
  }
}

// The AI's answer to one turn: { reply, case } with case null for a follow-up question.
// final: the student used their last message, so the answer must be a card. A card that doesn't
// hold up becomes the question in its reply, unless it is the final turn: then it throws.
export function parseTurn(answer, messages, { final = false } = {}) {
  const reply = tidy(answer?.reply, REPLY_MAX)
  if (answer?.ready === true || final) {
    try {
      return { reply, case: chatCase(answer, messages) }
    } catch (err) {
      if (final || !reply) throw err
    }
  }
  if (!reply) throw new Error('AI investigation answer has no question')
  return { reply, case: null }
}

// What the browser shows of a proposed case before the student confirms it.
export const proposalView = (item) => ({
  title: item.title,
  concept: item.concept,
  language: item.language,
  context: item.context,
  error: item.error,
  summary: item.analysis.explicacao,
  cause: item.analysis.causa,
})

const PROPOSAL = 'case-chat'

// The case, signed for this student: confirming sends it back as is, so the card added to the
// board is exactly the one the AI wrote, with no second AI call.
export function signProposal(userId, item, now = Date.now()) {
  return signData({ k: PROPOSAL, u: userId, x: now + PROPOSAL_HOURS * 3_600_000, c: item })
}

// The case in a signed proposal, or null when it was changed, expired or is someone else's.
export function readProposal(token, userId, now = Date.now()) {
  const data = readSigned(token)
  if (!data || data.k !== PROPOSAL || data.u !== userId || typeof data.x !== 'number' || data.x <= now) return null
  const item = data.c
  if (!item || typeof item !== 'object' || !filled(item.title) || !item.analysis || typeof item.analysis !== 'object') return null
  return item
}

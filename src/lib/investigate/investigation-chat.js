import { INVESTIGATE_LIMITS } from '../../../shared/investigate.js'

// "New investigation" as a chat: it lives in the browser session, one per signed-in user, and the
// whole chat goes with each turn.
const keyFor = (userId) => `gd:investigate:${userId}`

export function loadInvestigation(userId) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(keyFor(userId)))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export function saveInvestigation(userId, messages) {
  try {
    if (messages.length) sessionStorage.setItem(keyFor(userId), JSON.stringify(messages))
    else sessionStorage.removeItem(keyFor(userId))
  } catch {
    // Storage blocked: the chat still works, it just won't survive a reload.
  }
}

// A message the guard turned away (and its reply) stays on screen but is never sent again and
// doesn't use up a turn.
const counted = (messages) => messages.filter((item) => !item.guarded)

export const turnsUsed = (messages) => counted(messages).filter((item) => item.role === 'user').length
export const atTurnCap = (messages) => turnsUsed(messages) >= INVESTIGATE_LIMITS.turns

// The card made from this chat, once there is one.
export const createdCard = (messages) => messages.find((item) => item.cardState === 'created') ?? null

// What the API accepts: role and text, and the error and code a student pasted.
export const toApiMessages = (messages) =>
  counted(messages).map((item) => {
    const clean = { role: item.role, content: item.content.slice(0, INVESTIGATE_LIMITS.message) }
    if (item.role === 'user' && item.error) clean.error = item.error.slice(0, INVESTIGATE_LIMITS.error)
    if (item.role === 'user' && item.code) clean.code = item.code.slice(0, INVESTIGATE_LIMITS.code)
    return clean
  })

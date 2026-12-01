import { isLook } from '../../shared/game/look.js'

// The hero someone builds on the landing, kept in this browser so the game's first look dialog
// opens with it. Storage can be missing or blocked: then it is simply not kept.
const KEY = 'sq:landing-look'

export function saveLandingLook(look) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(look))
  } catch {
    // Not kept; the creator in the game still works.
  }
}

// The saved look, or null when there is none (or it is not a valid look).
export function readLandingLook() {
  try {
    const look = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null')
    return isLook(look) ? look : null
  } catch {
    return null
  }
}

import { useSyncExternalStore } from 'react'

// Whether the welcome tour is open. One flag for the whole app, so the sidebar's "replay" button and
// the first sign in both open the same window (src/components/tour/welcome-tour).
let open = false
const listeners = new Set()

function set(next) {
  if (open === next) return
  open = next
  for (const listener of listeners) listener()
}

export const openTour = () => set(true)
export const closeTour = () => set(false)

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useTourOpen = () => useSyncExternalStore(subscribe, () => open)

// The browser also remembers the tour per account, so a server that can't save the flag doesn't
// show it on every visit. Storage can be blocked (private windows): then the server's word is all.
const key = (userId) => `sq:tour-seen:${userId}`

export function seenHere(userId) {
  try {
    return localStorage.getItem(key(userId)) === '1'
  } catch {
    return false
  }
}

export function rememberSeenHere(userId) {
  try {
    localStorage.setItem(key(userId), '1')
  } catch {
    // Storage blocked: the server flag still holds.
  }
}

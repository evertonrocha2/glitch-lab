// The splash index.html shows while the app's code arrives (the mark, the name, a bar). It stays
// until the first real screen is up, then fades out.
//
// The app says it is up (appReady, from App's first effect). A screen that is still waiting for its
// own code holds the splash (holdSplash, from the Suspense fallback) and lets go when it is done.

// Shown at least this long since the page began, so a fast load doesn't flash it.
const MIN_MS = 500
// Web fonts get this long to arrive before the page shows without them.
const FONTS_MS = 1500
const FADE_MS = 240

let ready = false
let holds = 0
let leaving = false

const splash = () => globalThis.document?.getElementById('splash') ?? null

// True while the splash covers the page (a screen that waits can then show nothing of its own).
export const splashShowing = () => Boolean(splash()) && !leaving

function leave() {
  const el = splash()
  if (!el || leaving || !ready || holds > 0) return
  leaving = true
  const wait = Math.max(0, MIN_MS - (globalThis.performance?.now?.() ?? MIN_MS))
  const fonts = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((done) => setTimeout(done, FONTS_MS))])
  Promise.all([fonts, new Promise((done) => setTimeout(done, wait))]).then(() => {
    el.classList.add('sq-load--out')
    setTimeout(() => el.remove(), FADE_MS)
  })
}

// Checked a tick later: React's strict mode runs an effect, undoes it and runs it again in one go.
const check = () => setTimeout(leave, 0)

export function appReady() {
  ready = true
  check()
}

// Returns the function that lets go.
export function holdSplash() {
  holds += 1
  let held = true
  return () => {
    if (!held) return
    held = false
    holds -= 1
    check()
  }
}

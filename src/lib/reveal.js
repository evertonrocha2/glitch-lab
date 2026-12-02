import { useEffect } from 'react'

// Reveal once: marks each `selector` element inside rootRef with data-shown the first time it comes
// into view, and puts `readyClass` on the root so the CSS can hide what isn't shown yet. Without
// IntersectionObserver (or before this runs) nothing is hidden, so the page never depends on JS.
// `deps` re-scan for elements added later (a list that loads).
export function useRevealOnce(rootRef, selector, readyClass, deps = []) {
  useEffect(() => {
    const root = rootRef.current
    if (!root || typeof IntersectionObserver !== 'function') return undefined
    root.classList.add(readyClass)
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.dataset.shown = ''
          watcher.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -6% 0px' },
    )
    for (const el of root.querySelectorAll(`${selector}:not([data-shown])`)) watcher.observe(el)
    return () => watcher.disconnect()
    // biome-ignore lint/correctness/useExhaustiveDependencies: deps are the caller's re-scan triggers.
  }, [rootRef, selector, readyClass, ...deps])
}

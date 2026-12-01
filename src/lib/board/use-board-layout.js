import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_LAYOUT, normalizeLayout } from '../../../shared/board-layout.js'
import { getBoardLayout, saveBoardLayout } from '../api.js'

// Wait this long after the last edit before saving, so a burst of moves is one request.
const SAVE_MS = 500

// The board's layout for the signed-in student: the default board until theirs arrives. edit(fn)
// applies an edit from shared/board-layout.js right away and saves it a moment later; when a save
// fails, error says so and the next edit tries again.
export function useBoardLayout(getToken) {
  const [layout, setLayout] = useState(DEFAULT_LAYOUT)
  const [error, setError] = useState(null)
  const latest = useRef(DEFAULT_LAYOUT)
  const timer = useRef(null)
  const touched = useRef(false)

  useEffect(() => {
    let alive = true
    getToken()
      .then(getBoardLayout)
      .then((saved) => {
        // An edit made before the saved layout arrived wins.
        if (!alive || touched.current) return
        const clean = normalizeLayout(saved)
        latest.current = clean
        setLayout(clean)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [getToken])

  // Save what is pending when the page goes away.
  useEffect(
    () => () => {
      if (!timer.current) return
      clearTimeout(timer.current)
      getToken()
        .then((token) => saveBoardLayout(latest.current, token))
        .catch(() => {})
    },
    [getToken],
  )

  const edit = useCallback(
    (fn) => {
      const next = fn(latest.current)
      if (next === latest.current) return
      touched.current = true
      latest.current = next
      setLayout(next)
      clearTimeout(timer.current)
      timer.current = setTimeout(async () => {
        timer.current = null
        try {
          await saveBoardLayout(latest.current, await getToken())
          setError(null)
        } catch (err) {
          setError(err.message)
        }
      }, SAVE_MS)
    },
    [getToken],
  )

  return { layout, edit, error }
}

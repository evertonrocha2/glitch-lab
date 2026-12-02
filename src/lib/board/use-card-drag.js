import { useCallback, useEffect, useRef, useState } from 'react'

// A mouse or pen press turns into a drag once it moves this far, so a plain click still opens the card.
const MOVE_TOLERANCE = 6
// A finger has to hold still this long to pick a card up; moving first scrolls the page as usual.
const TOUCH_HOLD_MS = 220
const TOUCH_SLOP = 8
// Near the board's sides (or the window's top and bottom) the view scrolls by itself, this fast.
const EDGE = 56
const EDGE_SPEED = 14

const frame = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16))
const cancelFrame = (id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id))

// The column under a point: its data-column, or null.
function columnAt(x, y, fallback) {
  const hit = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(x, y) : null
  return (hit ?? fallback)?.closest?.('[data-column]')?.getAttribute('data-column') ?? null
}

// A click right after a drop lands on whatever is under the pointer: swallowed, so dropping a
// card never opens it (or anything else).
function swallowNextClick() {
  const swallow = (event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  window.addEventListener('click', swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
}

// Dragging board cards with pointer events, so mouse, pen and touch all work.
// onPress(event, caseId) goes on a card's pointerdown. While a card is up, active is
// { caseId, from, width, x, y, over, accepts } (x, y: where the preview starts) and previewRef
// moves the preview under the pointer without re-rendering the board.
// canDrop(caseId, columnId) says whether a column takes the card; onDrop(caseId, columnId) moves it.
// scroller: a ref to the element that scrolls the columns sideways.
export function useCardDrag({ scroller, canDrop, onDrop }) {
  const [active, setActive] = useState(null)
  const previewRef = useRef(null)
  const press = useRef(null)
  const latest = useRef({ canDrop, onDrop })
  latest.current = { canDrop, onDrop }

  // A drag in flight when the board goes away just stops.
  useEffect(() => () => press.current?.stop(), [])

  const onPress = useCallback(
    (event, caseId, from) => {
      if (press.current || event.button !== 0 || event.target.closest?.('[data-no-drag]')) return
      const touch = event.pointerType === 'touch'
      const rect = event.currentTarget.getBoundingClientRect()
      const state = {
        x: event.clientX,
        y: event.clientY,
        dx: event.clientX - rect.left,
        dy: event.clientY - rect.top,
        dragging: false,
        over: null,
        accepts: false,
        timer: null,
        tick: null,
        userSelect: '',
      }

      const track = (target) => {
        const over = columnAt(state.x, state.y, target)
        if (over === state.over) return
        state.over = over
        state.accepts = over !== null && latest.current.canDrop(caseId, over)
        setActive((current) => current && { ...current, over, accepts: state.accepts })
      }

      const loop = () => {
        const preview = previewRef.current
        if (preview) preview.style.transform = `translate3d(${state.x - state.dx}px, ${state.y - state.dy}px, 0)`
        const box = scroller?.current
        let scrolled = false
        if (box) {
          const edges = box.getBoundingClientRect()
          if (state.x < edges.left + EDGE && box.scrollLeft > 0) {
            box.scrollLeft -= EDGE_SPEED
            scrolled = true
          } else if (state.x > edges.right - EDGE && box.scrollLeft + box.clientWidth < box.scrollWidth) {
            box.scrollLeft += EDGE_SPEED
            scrolled = true
          }
        }
        if (state.y < EDGE / 2) {
          window.scrollBy?.(0, -EDGE_SPEED)
          scrolled = true
        } else if (state.y > window.innerHeight - EDGE / 2) {
          window.scrollBy?.(0, EDGE_SPEED)
          scrolled = true
        }
        // What sits under the pointer changed with the scroll.
        if (scrolled) track(null)
        state.tick = frame(loop)
      }

      const begin = () => {
        state.dragging = true
        state.userSelect = document.body.style.userSelect
        document.body.style.userSelect = 'none'
        setActive({ caseId, from, width: rect.width, x: rect.left, y: rect.top, over: null, accepts: false })
        state.tick = frame(loop)
      }

      const stop = () => {
        clearTimeout(state.timer)
        if (state.tick !== null) cancelFrame(state.tick)
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', stop)
        window.removeEventListener('keydown', key, true)
        document.removeEventListener('touchmove', holdStill)
        document.removeEventListener('contextmenu', noMenu)
        if (state.dragging) {
          document.body.style.userSelect = state.userSelect
          swallowNextClick()
        }
        press.current = null
        setActive(null)
      }

      function move(next) {
        if (next.pointerId !== event.pointerId) return
        state.x = next.clientX
        state.y = next.clientY
        if (!state.dragging) {
          const far = Math.hypot(state.x - event.clientX, state.y - event.clientY) > (touch ? TOUCH_SLOP : MOVE_TOLERANCE)
          if (!far) return
          // A finger that moves before the hold is scrolling, not dragging.
          if (touch) return stop()
          begin()
        }
        track(next.target)
      }

      function up(next) {
        if (next.pointerId !== event.pointerId) return
        if (state.dragging) track(next.target)
        const drop = state.dragging && state.accepts ? state.over : null
        stop()
        if (drop) latest.current.onDrop(caseId, drop)
      }

      function key(next) {
        if (next.key !== 'Escape' || !state.dragging) return
        next.preventDefault()
        next.stopPropagation()
        stop()
      }

      // Once a card is up, the finger moves it instead of scrolling the page.
      function holdStill(next) {
        if (state.dragging) next.preventDefault()
      }

      // A long press would open the phone's own menu on top of the card.
      function noMenu(next) {
        next.preventDefault()
      }

      press.current = { stop }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', stop)
      window.addEventListener('keydown', key, true)
      if (touch) {
        document.addEventListener('touchmove', holdStill, { passive: false })
        document.addEventListener('contextmenu', noMenu)
        state.timer = setTimeout(begin, TOUCH_HOLD_MS)
      }
    },
    [scroller],
  )

  return { active, onPress, previewRef }
}

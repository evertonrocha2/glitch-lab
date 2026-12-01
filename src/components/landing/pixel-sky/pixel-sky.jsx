import { useEffect, useRef } from 'react'
import { createSky } from './sky-painter.js'

// About this many art pixels tall, whatever the screen: each one is 4 to 5 CSS pixels on a laptop.
const ART_HEIGHT = 200
const FRAME_MS = 1000 / 30

// The hero's pixel night (sky-painter.js), filling its positioned parent. It animates at 30 frames
// a second only while on screen with the tab shown; reduced motion shows one still frame. The
// pointer over the parent and the scroll move its layers apart (parallax).
export default function PixelSky({ className = '' }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext?.('2d')
    if (!ctx) return undefined
    const host = canvas.parentElement ?? canvas
    const win = canvas.ownerDocument.defaultView ?? globalThis
    const reduced = win.matchMedia?.('(prefers-reduced-motion: reduce)')
    let sky = null
    let frame = 0
    let last = 0
    let time = 7
    let visible = true
    const view = { px: 0, py: 0, scroll: 0 }
    const target = { px: 0, py: 0 }

    const paint = () => sky?.draw(ctx, time, view)
    const build = () => {
      const box = host.getBoundingClientRect()
      if (!box.width || !box.height) return
      // Wide screens: about 200 art pixels tall. Phones (a tall hero): 4 CSS pixels per art pixel,
      // so the night is drawn to the screen's own shape instead of a landscape cropped to a sliver.
      const scale = box.width >= 768 ? box.height / ART_HEIGHT : 4
      const width = Math.round(box.width / scale)
      const height = Math.round(box.height / scale)
      if (sky && sky.width === width && sky.height === height) return
      sky = createSky(width, height)
      canvas.width = sky.width
      canvas.height = sky.height
      paint()
    }

    const running = () => visible && !win.document.hidden && !reduced?.matches
    const loop = (now) => {
      frame = 0
      if (!running()) return
      frame = win.requestAnimationFrame(loop)
      if (last && now - last < FRAME_MS - 2) return
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      time += dt
      const k = 1 - Math.exp(-dt * 4)
      view.px += (target.px - view.px) * k
      view.py += (target.py - view.py) * k
      paint()
    }
    const wake = () => {
      if (running() && !frame) {
        last = 0
        frame = win.requestAnimationFrame(loop)
      }
    }

    const onPointer = (event) => {
      if (event.pointerType === 'touch') return
      const box = host.getBoundingClientRect()
      target.px = (event.clientX - box.left) / box.width - 0.5
      target.py = (event.clientY - box.top) / box.height - 0.5
    }
    const onScroll = () => {
      const box = host.getBoundingClientRect()
      view.scroll = Math.min(1, Math.max(0, -box.top / box.height))
      if (!running()) paint()
    }
    const onVisibility = () => wake()

    build()
    const resizer = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(build) : null
    resizer?.observe(host)
    const watcher =
      typeof win.IntersectionObserver === 'function'
        ? new win.IntersectionObserver((entries) => {
            visible = entries[entries.length - 1].isIntersecting
            wake()
          })
        : null
    watcher?.observe(host)
    host.addEventListener('pointermove', onPointer, { passive: true })
    win.addEventListener('scroll', onScroll, { passive: true })
    win.document.addEventListener('visibilitychange', onVisibility)
    reduced?.addEventListener?.('change', wake)
    onScroll()
    wake()

    return () => {
      if (frame) win.cancelAnimationFrame(frame)
      resizer?.disconnect()
      watcher?.disconnect()
      host.removeEventListener('pointermove', onPointer)
      win.removeEventListener('scroll', onScroll)
      win.document.removeEventListener('visibilitychange', onVisibility)
      reduced?.removeEventListener?.('change', wake)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 block size-full bg-[#121b30] object-cover ${className}`}
      style={{ imageRendering: 'pixelated' }}
    />
  )
}

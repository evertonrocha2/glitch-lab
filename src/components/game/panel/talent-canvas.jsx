import { useCallback, useEffect, useRef, useState } from 'react'
import { PASSIVES } from '../../../../shared/game/skill-mods.js'
import { TALENTS, TREE_HEIGHT, TREE_WIDTH } from '../../../../shared/game/talents.js'
import { iconCanvas } from '../icons/sprite.js'
import { useReducedMotion } from '../use-reduced-motion.js'
import { supportColor, supportIcon } from './support-gem.js'

// The talent tree drawn like the approved mockup (game-depth.html, #tree): owned path in gold, nodes
// you can take now glowing (a still white outline with reduced motion), queued nodes in cyan,
// keystones octagonal with a 2x icon. Fase 2c: skill passives wear a second, cyan ring; sockets are
// hexagonal gem slots, sunk and empty or filled with their support gem's color and icon. The canvas is
// decoration plus a mouse target: the tab's hidden node list is the accessible version, so the canvas
// is aria-hidden.

export const BRANCH_COLORS = { logica: '#ff5a6e', sintaxe: '#5fd38a', algoritmos: '#a98bff', bridge: '#f2c14e', root: '#f2c14e' }
const RADIUS = { root: 20, small: 8, notable: 15, keystone: 22, socket: 13 }
const QUEUED = '#7fffe9'
const PASSIVE_RING = '#7fe9ff'
const NODE_BY_ID = new Map(TALENTS.nodes.map((node) => [node.id, node]))
const ROOT = NODE_BY_ID.get('root')
const KEYSTONES = TALENTS.nodes.filter((node) => node.kind === 'keystone')

// The node under a point in tree units, or null. Small nodes get a generous target: on a narrow
// panel they are only a few pixels wide.
export function nodeAt(x, y) {
  let best = null
  let bestDist = Infinity
  for (const node of TALENTS.nodes) {
    const dist = Math.hypot(node.x - x, node.y - y)
    if (dist <= Math.max(RADIUS[node.kind] + 4, 18) && dist < bestDist) {
      best = node
      bestDist = dist
    }
  }
  return best
}

// A regular polygon around the node: sides, turned by `turn` radians.
function polygon(ctx, node, r, sides, turn) {
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + turn
    ctx[i ? 'lineTo' : 'moveTo'](node.x + Math.cos(a) * r, node.y + Math.sin(a) * r)
  }
  ctx.closePath()
}

function shape(ctx, node, r) {
  ctx.beginPath()
  if (node.kind === 'keystone') polygon(ctx, node, r, 8, Math.PI / 8)
  else if (node.kind === 'socket') polygon(ctx, node, r, 6, Math.PI / 6)
  else ctx.arc(node.x, node.y, r, 0, Math.PI * 2)
}

// A socket: a sunk slot, filled with its gem (color and icon) or showing a faint gem outline.
function drawSocket(ctx, node, support, lit) {
  const r = RADIUS.socket
  ctx.beginPath()
  polygon(ctx, node, r - 4, 6, Math.PI / 6)
  ctx.fillStyle = support ? supportColor(support) : '#0a0818'
  ctx.fill()
  const sprite = iconCanvas(support ? supportIcon(support) : 'gem')
  if (sprite) {
    ctx.globalAlpha = support ? 1 : lit ? 0.35 : 0.2
    ctx.drawImage(sprite, node.x - 9, node.y - 9, 18, 18)
    ctx.globalAlpha = 1
  }
}

// One frame. state: { owned, queued, open (Sets of ids), selected, labels, sockets ({ node id: support
// id }) }. t: seconds, or null when still (reduced motion). labelScale: how much bigger to draw the
// branch labels (1 at full size).
export function drawTree(ctx, { owned, queued, open, selected, labels, sockets = {} }, t, labelScale = 1) {
  const pulse = t === null ? 0 : Math.sin(t * 4)
  const bg = ctx.createRadialGradient(ROOT.x, ROOT.y, 20, ROOT.x, ROOT.y, TREE_WIDTH * 0.6)
  bg.addColorStop(0, '#1d1640')
  bg.addColorStop(1, '#0a0818')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, TREE_WIDTH, TREE_HEIGHT)
  for (let i = 0; i < 280; i++) {
    const alpha = t === null ? 0.22 : 0.15 + 0.15 * Math.sin(t * 1.3 + i)
    ctx.fillStyle = `rgba(200,190,255,${alpha})`
    ctx.fillRect((i * 197) % TREE_WIDTH, (i * 131) % TREE_HEIGHT, 2, 2)
  }

  const has = (id) => owned.has(id) || queued.has(id)
  for (const [a, b] of TALENTS.edges) {
    const A = NODE_BY_ID.get(a)
    const B = NODE_BY_ID.get(b)
    const gold = owned.has(a) && owned.has(b)
    const cyan = !gold && has(a) && has(b)
    ctx.strokeStyle = gold ? '#f2c14e' : cyan ? QUEUED : '#3a3358'
    ctx.lineWidth = gold || cyan ? 5 : 3
    ctx.beginPath()
    if (A.branch === 'bridge' || B.branch === 'bridge') {
      // Bridges ride the ring of the first notables, around the root.
      // The short way round, also across the left side where the angles wrap.
      const r = Math.hypot(A.x - ROOT.x, A.y - ROOT.y)
      const a1 = Math.atan2(A.y - ROOT.y, A.x - ROOT.x)
      const a2 = Math.atan2(B.y - ROOT.y, B.x - ROOT.x)
      const turn = Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))
      ctx.arc(ROOT.x, ROOT.y, r, a1, a1 + turn, turn < 0)
    } else {
      ctx.moveTo(A.x, A.y)
      ctx.lineTo(B.x, B.y)
    }
    ctx.stroke()
  }

  for (const node of TALENTS.nodes) {
    const r = RADIUS[node.kind]
    const col = BRANCH_COLORS[node.branch]
    const mine = owned.has(node.id)
    const inQueue = queued.has(node.id)
    const can = open.has(node.id)
    if (mine || inQueue || can) {
      ctx.save()
      ctx.shadowColor = mine ? col : inQueue ? QUEUED : '#ffffff'
      ctx.shadowBlur = mine ? 12 : 8 + 6 * pulse
      shape(ctx, node, r)
      ctx.fillStyle = '#000'
      ctx.fill()
      ctx.restore()
    }
    shape(ctx, node, r)
    ctx.fillStyle = mine || inQueue ? (node.kind === 'small' ? (mine ? col : QUEUED) : '#2a1f5a') : '#17122e'
    ctx.fill()
    ctx.lineWidth = node.kind === 'small' ? 2 : 3
    ctx.strokeStyle = mine ? '#f2c14e' : inQueue ? QUEUED : can ? `rgba(255,255,255,${0.6 + 0.4 * pulse})` : '#4a4266'
    ctx.stroke()
    if (PASSIVES[node.effect]) {
      ctx.save()
      ctx.globalAlpha = mine || inQueue ? 0.95 : 0.55
      ctx.lineWidth = 1.5
      ctx.strokeStyle = PASSIVE_RING
      ctx.beginPath()
      ctx.arc(node.x, node.y, r + 4, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    if (node.kind === 'socket') drawSocket(ctx, node, Object.hasOwn(sockets, node.id) ? sockets[node.id] : null, mine || can)
    else if (node.kind !== 'small') {
      const sprite = iconCanvas(node.icon)
      const size = node.kind === 'keystone' || node.kind === 'root' ? 36 : 18
      if (sprite) {
        ctx.globalAlpha = mine || inQueue ? 1 : can ? 0.85 : 0.4
        ctx.drawImage(sprite, node.x - size / 2, node.y - size / 2, size, size)
        ctx.globalAlpha = 1
      }
    }
    if (node.id === selected) {
      ctx.save()
      ctx.setLineDash?.([4, 3])
      ctx.lineWidth = 2
      ctx.strokeStyle = '#ffd76a'
      shape(ctx, node, r + 6)
      ctx.stroke()
      ctx.restore()
    }
  }

  // Branch labels just past their keystone, on the side away from the root. Zoomed out, the canvas
  // draws them bigger (labelScale) so they stay readable.
  const nameSize = Math.round(14 * labelScale)
  const subSize = Math.round(10 * labelScale)
  const text = (line, size, bold, color, x, y) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px ui-monospace, Menlo, monospace`
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(line, x, y)
  }
  for (const key of KEYSTONES) {
    const label = labels?.[key.branch]
    if (!label) continue
    const r = RADIUS.keystone
    const d = Math.hypot(key.x - ROOT.x, key.y - ROOT.y) || 1
    const ux = (key.x - ROOT.x) / d
    const uy = (key.y - ROOT.y) / d
    const x = key.x + ux * (r + 14 + nameSize)
    const y = key.y + uy * (r + 14 + nameSize)
    text(label.name, nameSize, true, BRANCH_COLORS[key.branch], x, y)
    text(label.sub, subSize, false, '#9a93b8', x, y + subSize + 4)
  }
}

// The view: which point of the tree sits in the middle of the canvas (cx, cy) and how big (scale,
// screen pixels per tree unit). It opens on the first ring around the root.
const START_SPAN = 820
const MAX_SCALE = 3
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
function settleView(view) {
  const fit = Math.min(view.w, view.h) / TREE_WIDTH
  view.scale = clamp(view.scale, fit * 0.9, MAX_SCALE)
  view.cx = clamp(view.cx, 0, TREE_WIDTH)
  view.cy = clamp(view.cy, 0, TREE_HEIGHT)
  return view
}
export const startView = (w, h) => settleView({ w, h, cx: ROOT.x, cy: ROOT.y, scale: Math.min(w, h) / START_SPAN })

const CONTROL_LABELS = { zoomIn: 'Zoom in', zoomOut: 'Zoom out', recenter: 'Back to the start', hint: 'Drag to move, scroll or pinch to zoom.' }
// How far a press may move and still count as a click on a node.
const CLICK_SLOP = 5

// Props: owned, queued, open (Sets of node ids), selected (id or null), labels ({ [branch]: { name, sub } }),
// sockets ({ [node id]: support id }), onSelect(id), controls (the zoom buttons' labels), tall (the
// bigger frame of the expanded dialog). The tree is bigger than the frame: drag to move it, the wheel,
// a pinch or the buttons to zoom. The node picked from the list is brought into view.
// onOpen: makes it a preview (the panel's small tree): the whole tree is one button that opens the big
// one (openLabel names it), with no moving or zooming of its own.
export default function TalentCanvas({ owned, queued, open, selected, labels, sockets, onSelect, controls = CONTROL_LABELS, tall = false, onOpen, openLabel }) {
  const ref = useRef(null)
  const reduced = useReducedMotion()
  const view = useRef(startView(760, 520))
  const state = useRef(null)
  state.current = { owned, queued, open, selected, labels, sockets }
  const press = useRef(null)
  const dragged = useRef(false)
  const [, redraw] = useState(0)

  // One frame with the current view: the screen is cleared, then the tree drawn through the view.
  const paint = useCallback((t) => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!ctx || !state.current) return
    const { w, h, scale, cx, cy } = view.current
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform?.(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#0a0818'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform?.(dpr * scale, 0, 0, dpr * scale, dpr * (w / 2 - cx * scale), dpr * (h / 2 - cy * scale))
    ctx.imageSmoothingEnabled = false
    drawTree(ctx, state.current, t, clamp(0.9 / scale, 1, 3))
  }, [])

  // The frame's size: the view keeps its center and refits its limits.
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return undefined
    const measure = () => {
      const w = canvas.clientWidth || 760
      const h = canvas.clientHeight || 520
      const fresh = view.current.w === 760 && view.current.h === 520 && view.current.cx === ROOT.x
      view.current = fresh ? startView(w, h) : settleView({ ...view.current, w, h })
      if (reduced) paint(null)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [paint, reduced])

  // The node picked from the list (or the canvas) comes into view when it is outside it.
  useEffect(() => {
    const node = selected ? NODE_BY_ID.get(selected) : null
    if (!node) return
    const { w, h, scale, cx, cy } = view.current
    const sx = (node.x - cx) * scale + w / 2
    const sy = (node.y - cy) * scale + h / 2
    if (sx < 24 || sy < 24 || sx > w - 24 || sy > h - 24) {
      view.current = settleView({ ...view.current, cx: node.x, cy: node.y })
      if (reduced) paint(null)
    }
  }, [selected, reduced, paint])

  // Animated: every frame. Reduced motion: once now, and again after each move or zoom.
  useEffect(() => {
    if (reduced) {
      paint(null)
      return undefined
    }
    let frame = 0
    const loop = (ms) => {
      paint(ms / 1000)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [owned, queued, open, selected, labels, sockets, reduced, paint])

  const changed = () => (reduced ? paint(null) : redraw((n) => n + 1))

  // Zoom by `factor` keeping the tree point under (px, py) (canvas pixels) where it is.
  const zoomAt = useCallback(
    (factor, px, py) => {
      const v = view.current
      const tx = v.cx + (px - v.w / 2) / v.scale
      const ty = v.cy + (py - v.h / 2) / v.scale
      const scale = v.scale * factor
      const next = settleView({ ...v, scale })
      next.cx = clamp(tx - (px - v.w / 2) / next.scale, 0, TREE_WIDTH)
      next.cy = clamp(ty - (py - v.h / 2) / next.scale, 0, TREE_HEIGHT)
      view.current = next
      if (reduced) paint(null)
    },
    [paint, reduced],
  )

  // The wheel zooms (a listener of our own: React's is passive and can't stop the page scrolling).
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return undefined
    const onWheel = (event) => {
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top)
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  // A tree point from a pointer event, through the view.
  const treePoint = (event) => {
    const rect = ref.current.getBoundingClientRect()
    const v = view.current
    const sx = rect.width ? ((event.clientX - rect.left) / rect.width) * v.w : 0
    const sy = rect.height ? ((event.clientY - rect.top) / rect.height) * v.h : 0
    return { x: v.cx + (sx - v.w / 2) / v.scale, y: v.cy + (sy - v.h / 2) / v.scale, sx, sy }
  }

  function onPointerDown(event) {
    const p = press.current ?? { pointers: new Map(), moved: false }
    p.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    p.start = { cx: view.current.cx, cy: view.current.cy, scale: view.current.scale, pointers: new Map(p.pointers) }
    press.current = p
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onPointerMove(event) {
    const p = press.current
    if (!p?.pointers.has(event.pointerId)) return
    p.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const [a, b] = [...p.pointers.values()]
    const [a0, b0] = [...p.start.pointers.values()]
    if (b && b0) {
      // Two fingers: pinch to zoom around their middle.
      p.moved = true
      const rect = ref.current.getBoundingClientRect()
      const factor = Math.hypot(a.x - b.x, a.y - b.y) / (Math.hypot(a0.x - b0.x, a0.y - b0.y) || 1)
      view.current = settleView({ ...view.current, scale: p.start.scale })
      zoomAt(factor, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top)
      return
    }
    const dx = a.x - a0.x
    const dy = a.y - a0.y
    if (!p.moved && Math.hypot(dx, dy) < CLICK_SLOP) return
    p.moved = true
    view.current = settleView({ ...view.current, cx: p.start.cx - dx / view.current.scale, cy: p.start.cy - dy / view.current.scale })
    if (reduced) paint(null)
  }

  function onPointerUp(event) {
    const p = press.current
    if (!p) return
    p.pointers.delete(event.pointerId)
    if (p.pointers.size) {
      p.start = { cx: view.current.cx, cy: view.current.cy, scale: view.current.scale, pointers: new Map(p.pointers) }
      return
    }
    press.current = null
    dragged.current = p.moved
  }

  // A click picks the node under it, unless it ends a drag.
  function onClick(event) {
    if (dragged.current) {
      dragged.current = false
      return
    }
    const { x, y } = treePoint(event)
    const node = nodeAt(x, y)
    if (node) onSelect(node.id)
  }

  const zoomButton = 'grid size-9 cursor-pointer place-items-center rounded-md border border-white/12 bg-[#120c22]/85 text-[15px] leading-none text-[#e9e4ff] backdrop-blur-sm hover:bg-[#2a1f5a]'
  return (
    <div className={`relative w-full overflow-hidden ${tall ? 'h-[min(72vh,720px)]' : 'h-[min(62vh,520px)]'}`}>
      {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: the canvas takes no focus (no tabindex); the hidden node list is the keyboard path. */}
      <canvas
        ref={ref}
        data-tree=""
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          press.current = null
        }}
        onClick={onClick}
        className="block size-full cursor-grab touch-none active:cursor-grabbing"
      />
      {onOpen ? (
        <button type="button" data-tree-open="" aria-label={openLabel} onClick={onOpen} className="group absolute inset-0 cursor-zoom-in">
          <span
            aria-hidden="true"
            className="absolute right-2 bottom-2 flex items-center gap-1.5 rounded-full border border-white/12 bg-[#120c22]/85 px-3 py-1.5 text-[11px] font-semibold text-[#e8eaee] backdrop-blur-sm transition-colors group-hover:bg-[#2a1f5a]"
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M10 2h4v4M6 14H2v-4M14 2 9.5 6.5M2 14l4.5-4.5" />
            </svg>
            {openLabel}
          </span>
        </button>
      ) : null}
      <div className={`absolute top-2 right-2 flex flex-col gap-1.5 ${onOpen ? 'hidden' : ''}`}>
        <button type="button" aria-label={controls.zoomIn} className={zoomButton} onClick={() => (zoomAt(1.35, view.current.w / 2, view.current.h / 2), changed())}>
          +
        </button>
        <button type="button" aria-label={controls.zoomOut} className={zoomButton} onClick={() => (zoomAt(1 / 1.35, view.current.w / 2, view.current.h / 2), changed())}>
          −
        </button>
        <button
          type="button"
          aria-label={controls.recenter}
          className={zoomButton}
          onClick={() => {
            view.current = startView(view.current.w, view.current.h)
            changed()
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="8" cy="8" r="2.5" />
            <path d="M8 1v3M8 12v3M1 8h3M12 8h3" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {onOpen ? null : <p className="pointer-events-none absolute bottom-2 left-2 m-0 rounded-md bg-[#120c22]/80 px-2 py-1 text-[10px] text-[#a89fd0]">{controls.hint}</p>}
    </div>
  )
}

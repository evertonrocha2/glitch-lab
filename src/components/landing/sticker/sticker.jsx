import { useEffect, useRef } from 'react'
import { drawEnemy } from '../../game/scene/actors.js'

// Stickers, used sparingly: the game's own pixel art cut out with a thin pale rim, slightly tilted
// (--r) and stuck on the big type. They float a little (landing.css .lp-sticker); reduced motion
// keeps them still. Decoration only: hidden from screen readers.
//   style: where it sits ({ left, top, right, bottom } in % of the headline) and --r, its tilt.

function Frame({ className = '', style, children }) {
  return (
    <span aria-hidden="true" className={`lp-sticker ${className}`} style={style}>
      {children}
    </span>
  )
}

// One frame of a monster, drawn once: the 32px around its tile, scaled up crisp.
export function MonsterSticker({ sprite, size = 96, className, style }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext?.('2d')
    if (!ctx) return
    const scratch = document.createElement('canvas')
    scratch.width = 48
    scratch.height = 48
    const s = scratch.getContext('2d')
    if (!s) return
    drawEnemy(s, 16, 28, { sprite, anim: 'idle', t: 0.4, p: 0, facing: -1 })
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(scratch, 8, 14, 32, 32, 0, 0, canvas.width, canvas.height)
  }, [sprite])
  return (
    <Frame className={className} style={style}>
      <canvas ref={ref} width={128} height={128} className="block" style={{ width: size, height: size, imageRendering: 'pixelated' }} />
    </Frame>
  )
}

// A label cut out like a sticker: "+30 XP".
export function TagSticker({ children, className = '', style }) {
  return (
    <Frame className={`lp-sticker-tag ${className}`} style={style}>
      {children}
    </Frame>
  )
}

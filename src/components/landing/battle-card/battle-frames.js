// The battle's beats as frames: what the arena (battle-scene.js) draws at time t of a beat. Shared
// by the landing's battle card and the endless arena page.
//   beat: { kind: 'hit' | 'miss' | 'die' | 'spawn', at } (seconds on the caller's clock) or null.
//   foeSprite: the monster now; prevSprite: the one being beaten (for 'die').

// How long each beat lasts, in seconds.
export const BEAT = { hit: 0.6, miss: 0.7, die: 0.9, spawn: 0.5 }
const clamp01 = (v) => Math.max(0, Math.min(1, v))

// What to draw at time t of the current beat. spark: where a blow lands (the arena's own spark).
export function frameOf(beat, t, foeSprite, prevSprite, look, gear, spark = { x: 90, y: 46 }) {
  const show = { look, gear, pose: Math.floor(t * 2) % 2 ? 'idle1' : 'idle0', heroDx: 0, sparks: [], foe: { sprite: foeSprite, anim: 'idle', p: 0, dx: 0, dy: 0, alpha: 1 } }
  if (!beat) return show
  const p = clamp01((t - beat.at) / (BEAT[beat.kind] ?? 1))
  if (beat.kind === 'hit' || beat.kind === 'die') {
    // The hero lunges, swings and steps back; the blow lands a third of the way in.
    const swing = clamp01(p / (beat.kind === 'die' ? 0.62 : 0.95))
    show.heroDx = Math.sin(Math.min(1, swing) * Math.PI) * 34
    show.pose = swing < 0.25 ? 'atk1' : swing < 0.5 ? 'atk2' : swing < 0.8 ? 'atk3' : show.pose
    const hit = clamp01((swing - 0.35) / 0.5)
    if (swing >= 0.35 && swing < 1) show.sparks = [{ x: spark.x, y: spark.y, age: hit, seed: beat.at }]
    if (beat.kind === 'die') {
      show.foe = { sprite: prevSprite, anim: p < 0.3 ? 'hurt' : 'death', p: p < 0.3 ? p / 0.3 : (p - 0.3) / 0.7, dx: 0, dy: 0, alpha: 1 }
      if (p >= 1) show.foe = { sprite: foeSprite, anim: 'idle', p: 0, dx: 0, dy: -30, alpha: 0 }
    } else if (swing >= 0.35) {
      show.foe.anim = 'hurt'
      show.foe.p = hit
    }
  } else if (beat.kind === 'miss') {
    // The monster lunges at the hero, who flinches.
    show.foe.anim = 'attack'
    show.foe.p = p
    show.foe.dx = -Math.sin(p * Math.PI) * 30
    if (p > 0.35 && p < 0.8) show.pose = 'hurt'
  } else if (beat.kind === 'spawn') {
    // The next monster drops in.
    const q = clamp01(p)
    show.foe.dy = -(1 - q) * (1 - q) * 34
    show.foe.alpha = q
  }
  return show
}

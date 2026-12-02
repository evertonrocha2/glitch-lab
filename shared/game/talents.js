// Talent tree for Glitch World: one root in the middle, three branches (logica, sintaxe, algoritmos) a third
// of the circle each, three bridges and one keystone per branch. Pure data and rules: the server validates
// allocations with canAllocate and the client draws the tree from the x/y layout (a TREE_WIDTH square).
// Ids and stat keys only, labels live in i18n.
// Fase 2c: some side paths end in a skill passive (a notable whose effect changes a skill, skill-mods.js)
// or a socket (kind 'socket', holds one support gem: the hero's treeSockets).
// The level 400 tree: past the first ring each branch grows constellations (a path in, a ring of ten and a
// core in the middle), three rings of them, stronger the farther out. Their notables are named by their
// stats (auto: true). The first ring's ids never change, so saved trees keep working.
import { STATS_KEYS } from './items.js'
import { PASSIVES } from './skill-mods.js'

export const MAX_KEYSTONES = 1
export const RESPEC_GOLD_PER_POINT = 50

export const TREE_WIDTH = 1800
export const TREE_HEIGHT = 1800
const ROOT = { x: TREE_WIDTH / 2, y: TREE_HEIGHT / 2 }
const BRANCH_ANGLES = { logica: 150, sintaxe: -90, algoritmos: 30 }
// The constellation rings: distance from the root, where each one sits in the branch (degrees off the
// branch's line) and how much stronger its nodes are.
const CLUSTER_RINGS = [
  { r: 480, at: [-40, -20, 20, 40], mult: 1.2 },
  { r: 630, at: [-30, 0, 30], mult: 1.5 },
  { r: 800, at: [-44, -22, 0, 22, 44], mult: 1.9 },
]
const RING_SIZE = 10
const RING_RADIUS = 56
const PATH_STEP = 44
const CHAIN_DIST = [50, 93, 136, 179, 222, 265, 308, 351]
const CHAIN_KINDS = ['small', 'small', 'notable', 'small', 'small', 'notable', 'small', 'keystone']
const FORK_STEP = 34
const FORK_ALONG = 12

// The icon of a node follows its first stat. All names are recipe names.
const STAT_ICON = {
  attack: 'sword', attackPct: 'hammer', critChance: 'target', critDamage: 'flame', attackSpeed: 'feather',
  magicPct: 'staff', mana: 'mppot', hp: 'hppot', hpPct: 'heart', armor: 'armor', dodge: 'boot',
  resFire: 'flame', resIce: 'barrier', resLightning: 'bolt', resPoison: 'poison',
}

// Per branch: the small stats (cycled), the notable stats (chain first, then fork ends), the keystone and
// the forks as [chain index, side, length, notable at the end].
const BRANCHES = {
  logica: {
    smalls: [{ attack: 2 }, { attackPct: 1.5 }, { critDamage: 3 }, { attackSpeed: 1.5 }],
    notables: [
      { attackPct: 6, critDamage: 8 },
      { attack: 8, attackSpeed: 4 },
      { critChance: 3, attackPct: 4 },
      { attackPct: 8, hp: 20 },
    ],
    keystone: { id: 'forca-bruta', icon: 'hammer', stats: { attackPct: 60 }, effect: 'bruteForce' },
    forks: [[1, 1, 1, false], [1, -1, 2, false], [3, 1, 4, true], [3, -1, 4, false], [4, -1, 4, true], [5, -1, 3, false], [6, -1, 3, false]],
  },
  sintaxe: {
    smalls: [{ hp: 8 }, { hpPct: 1.5 }, { armor: 3 }, { resFire: 2 }, { resIce: 2 }, { resPoison: 2 }],
    notables: [
      { hpPct: 6, armor: 8 },
      { hp: 40, resLightning: 6 },
      { armor: 12, dodge: 3 },
      { hpPct: 8, resFire: 6 },
    ],
    keystone: { id: 'tipagem-forte', icon: 'shield', stats: { hpPct: 40, attackSpeed: -15 }, effect: 'strongTyping' },
    forks: [[2, 1, 3, false], [2, -1, 3, false], [3, 1, 3, true], [3, -1, 3, true], [4, 1, 3, false], [5, -1, 3, false], [6, 1, 3, false]],
  },
  algoritmos: {
    smalls: [{ magicPct: 2 }, { mana: 6 }, { critChance: 0.8 }, { resLightning: 2 }],
    notables: [
      { magicPct: 8, mana: 15 },
      { critChance: 3, critDamage: 8 },
      { magicPct: 6, critChance: 2 },
      { mana: 30, magicPct: 5 },
    ],
    keystone: {
      id: 'recursao', icon: 'book', stats: {}, effect: 'recursion', requires: { branch: 'algoritmos', correct: 40 },
    },
    forks: [[1, -1, 1, false], [1, 1, 2, false], [3, 1, 4, true], [3, -1, 4, false], [4, 1, 4, true], [5, 1, 3, false], [6, 1, 3, false]],
  },
}

// Where each skill passive sits: one cheap per branch (golpe, raio and cura come early), the rest deep.
const PASSIVE_AT = {
  'logica-f1-2': 'golpeTwice',
  'logica-f3-4': 'critBlast',
  'logica-f5-3': 'quickCache',
  'logica-f6-3': 'globalScope',
  'sintaxe-f1-3': 'garbageCollector',
  'sintaxe-f4-3': 'rethrow',
  'sintaxe-f5-3': 'endlessWinter',
  'algoritmos-f1-2': 'breadthFirst',
  'algoritmos-f3-4': 'parallelFire',
  'algoritmos-f5-3': 'fork',
  'algoritmos-f6-3': 'memoryLeak',
}
// The socket nodes: one near the root of each branch, and one deep in sintaxe.
export const SOCKET_NODES = ['logica-f0-1', 'sintaxe-f0-3', 'sintaxe-f6-3', 'algoritmos-f0-1']

const round = (n) => Math.round(n * 10) / 10
const iconFor = (stats) => STAT_ICON[Object.keys(stats)[0]] || 'gem'
const scaled = (stats, mult) => Object.fromEntries(Object.entries(stats).map(([key, value]) => [key, round(value * mult)]))
const merged = (a, b) => {
  const out = { ...a }
  for (const [key, value] of Object.entries(b)) out[key] = round((out[key] ?? 0) + value)
  return out
}

// One constellation: a path from the anchor to the ring, the ring of ten (the one across from the way in
// is a notable) and the core in the middle, reached from two ring nodes halfway round. Returns its ring
// nodes, the anchors for the next ring out.
// Where the way in from this anchor would put its nodes: the ring's first node and the path between.
function wayIn(hub, anchor) {
  const towards = Math.atan2(anchor.y - hub.y, anchor.x - hub.x)
  const entry = { x: hub.x + Math.cos(towards) * RING_RADIUS, y: hub.y + Math.sin(towards) * RING_RADIUS }
  const steps = Math.max(0, Math.round(Math.hypot(entry.x - anchor.x, entry.y - anchor.y) / PATH_STEP) - 1)
  const path = Array.from({ length: steps }, (_, k) => {
    const f = (k + 1) / (steps + 1)
    return { x: anchor.x + (entry.x - anchor.x) * f, y: anchor.y + (entry.y - anchor.y) * f }
  })
  return { towards, entry, path }
}

// The anchor for a constellation: the nearest one whose way in keeps clear of every node already placed,
// or, when none near does, the one whose way in has the most room.
const crosses = (p, q, r, s) => {
  const d = (q.x - p.x) * (s.y - r.y) - (q.y - p.y) * (s.x - r.x)
  if (!d) return false
  const t = ((r.x - p.x) * (s.y - r.y) - (r.y - p.y) * (s.x - r.x)) / d
  const u = ((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / d
  return t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99
}

export function pickAnchor(hub, anchors, placed, used = new Set(), lines = []) {
  // Two constellations never share an anchor: their ways in would start side by side.
  const free = anchors.filter((anchor) => !used.has(anchor.id))
  const byDistance = (free.length ? free : anchors).sort((a, b) => Math.hypot(a.x - hub.x, a.y - hub.y) - Math.hypot(b.x - hub.x, b.y - hub.y))
  const room = (anchor) => {
    const { path, entry } = wayIn(hub, anchor)
    // A way in that cuts across a drawn line has no room at all.
    if (lines.some(([a, b]) => crosses(anchor, entry, a, b))) return 0
    let least = Infinity
    for (const p of [...path, entry]) for (const node of placed) if (node.id !== anchor.id) least = Math.min(least, Math.hypot(node.x - p.x, node.y - p.y))
    return least
  }
  const near = byDistance.slice(0, 12).map((anchor) => ({ anchor, room: room(anchor) }))
  return (near.find((item) => item.room >= 34) ?? near.reduce((best, item) => (item.room > best.room ? item : best))).anchor
}

function constellation({ id, branch, cfg, hub, anchor, mult, index, push, edges, placed, tier, number }) {
  const smallMult = 1 + (mult - 1) / 2
  // Where a node sits, for its name in the node list: ring (1 to 3), constellation in it, part.
  const where = (part, step) => ({ group: { tier, number, part, ...(step ? { step } : {}) } })
  const { towards } = wayIn(hub, anchor)
  const ring = Array.from({ length: RING_SIZE }, (_, j) => {
    const a = towards + (j / RING_SIZE) * Math.PI * 2
    const notable = j === RING_SIZE / 2
    const stats = notable ? scaled(cfg.notables[(index + 1) % cfg.notables.length], mult) : scaled(cfg.smalls[(index + j) % cfg.smalls.length], smallMult)
    return {
      id: `${id}-r${j}`, branch, kind: notable ? 'notable' : 'small', icon: iconFor(stats), stats,
      x: hub.x + Math.cos(a) * RING_RADIUS, y: hub.y + Math.sin(a) * RING_RADIUS, ...(notable ? { auto: true } : {}),
      ...where('ring', j + 1),
    }
  })
  // The way in, evenly spaced from the anchor to the ring's first node. A step that would sit on top of
  // a node already there is pushed off it.
  let from = anchor.id
  wayIn(hub, anchor).path.forEach((point, k) => {
    const stats = scaled(cfg.smalls[(index + k + 2) % cfg.smalls.length], smallMult)
    for (const other of placed) {
      const d = Math.hypot(point.x - other.x, point.y - other.y)
      if (d > 0 && d < 32) {
        point.x = other.x + ((point.x - other.x) / d) * 32
        point.y = other.y + ((point.y - other.y) / d) * 32
      }
    }
    const node = { id: `${id}-p${k + 1}`, branch, kind: 'small', icon: iconFor(stats), stats, ...point, ...where('path', k + 1) }
    push(node, from)
    from = node.id
  })
  // The ring in order (each one's way back runs through the one before it), then closed.
  push(ring[0], from)
  for (let j = 1; j < RING_SIZE; j++) push(ring[j], ring[j - 1].id)
  edges.push([ring[RING_SIZE - 1].id, ring[0].id])
  const core = merged(cfg.notables[index % cfg.notables.length], cfg.notables[(index + 2) % cfg.notables.length])
  const stats = scaled(core, mult)
  push({ id: `${id}-hub`, branch, kind: 'notable', icon: iconFor(stats), stats, x: hub.x, y: hub.y, auto: true, ...where('core') }, ring[3].id)
  edges.push([ring[7].id, `${id}-hub`])
  return ring
}

function build() {
  const nodes = [{ id: 'root', branch: 'root', kind: 'root', icon: 'tree', x: ROOT.x, y: ROOT.y }]
  const edges = []
  const chains = {}
  const push = (node, from) => {
    nodes.push({ ...node, x: round(node.x), y: round(node.y) })
    edges.push([from, node.id])
  }
  for (const [branch, cfg] of Object.entries(BRANCHES)) {
    const a = (BRANCH_ANGLES[branch] * Math.PI) / 180
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    const px = -dy
    const py = dx
    let smallIdx = 0
    let notableIdx = 0
    let prev = 'root'
    chains[branch] = []
    CHAIN_DIST.forEach((d, i) => {
      const kind = CHAIN_KINDS[i]
      const x = ROOT.x + dx * d
      const y = ROOT.y + dy * d
      let node
      if (kind === 'keystone') {
        const k = cfg.keystone
        node = {
          id: k.id, branch, kind, icon: k.icon, x, y, stats: k.stats, effect: k.effect,
          ...(k.requires ? { requires: k.requires } : {}),
        }
      } else {
        const stats = kind === 'notable' ? cfg.notables[notableIdx++] : cfg.smalls[smallIdx++ % cfg.smalls.length]
        node = { id: `${branch}-c${i}`, branch, kind, icon: iconFor(stats), x, y, stats }
      }
      push(node, prev)
      chains[branch].push(node.id)
      prev = node.id
    })
    cfg.forks.forEach(([at, side, len, endNotable], f) => {
      const base = nodes.find((n) => n.id === chains[branch][at])
      let from = base.id
      for (let k = 1; k <= len; k++) {
        const notable = k === len && endNotable
        const stats = notable ? cfg.notables[notableIdx++ % cfg.notables.length] : cfg.smalls[smallIdx++ % cfg.smalls.length]
        const node = {
          id: `${branch}-f${f}-${k}`,
          branch,
          kind: notable ? 'notable' : 'small',
          icon: iconFor(stats),
          x: base.x + px * side * FORK_STEP * k + dx * FORK_ALONG * k,
          y: base.y + py * side * FORK_STEP * k + dy * FORK_ALONG * k,
          stats,
        }
        push(node, from)
        from = node.id
      }
    })
  }
  // Bridges sit on the ring of the first notables, between neighbouring branches.
  const bridge = (id, angle, left, right, stats) => {
    const r = (angle * Math.PI) / 180
    const node = {
      id, branch: 'bridge', kind: 'small', icon: iconFor(stats), stats,
      x: ROOT.x + Math.cos(r) * CHAIN_DIST[2],
      y: ROOT.y + Math.sin(r) * CHAIN_DIST[2],
    }
    push(node, chains[left][2])
    edges.push([id, chains[right][2]])
  }
  bridge('ponte-logica-sintaxe', -150, 'logica', 'sintaxe', { attackPct: 2, hpPct: 2 })
  bridge('ponte-sintaxe-algoritmos', -30, 'sintaxe', 'algoritmos', { hpPct: 2, magicPct: 2 })
  bridge('ponte-algoritmos-logica', 90, 'algoritmos', 'logica', { magicPct: 2, attackPct: 2 })
  // The ends of side paths that change a skill or hold a support gem, in place of a small stat.
  for (const node of nodes) {
    const effect = PASSIVE_AT[node.id]
    if (effect) Object.assign(node, { kind: 'notable', icon: PASSIVES[effect].icon, stats: {}, effect })
    if (SOCKET_NODES.includes(node.id)) Object.assign(node, { kind: 'socket', icon: 'gem', stats: {} })
  }
  // The constellations. The first ring hangs off the branch's nearest plain node (never a keystone, a
  // socket or a skill passive: those stay at the end of their paths), each ring after off the one before.
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const pushOuter = (node, from) => {
    const placed = { ...node, x: round(node.x), y: round(node.y) }
    nodes.push(placed)
    byId.set(placed.id, placed)
    edges.push([from, node.id])
  }
  const used = new Set()
  for (const [branch, cfg] of Object.entries(BRANCHES)) {
    let anchors = nodes.filter((node) => node.branch === branch && (node.kind === 'small' || (node.kind === 'notable' && !node.effect)))
    let index = 0
    CLUSTER_RINGS.forEach((ring, tier) => {
      const next = []
      for (const off of ring.at) {
        const a = ((BRANCH_ANGLES[branch] + off) * Math.PI) / 180
        const hub = { x: ROOT.x + Math.cos(a) * ring.r, y: ROOT.y + Math.sin(a) * ring.r }
        const lines = edges.map(([a, b]) => [byId.get(a), byId.get(b)]).filter(([a, b]) => a && b && a.branch !== 'bridge' && b.branch !== 'bridge')
        const anchor = pickAnchor(hub, anchors, nodes, used, lines)
        used.add(anchor.id)
        const id = `${branch}-k${tier + 1}-${ring.at.indexOf(off)}`
        next.push(...constellation({ id, branch, cfg, hub, anchor, mult: ring.mult, index: index++, push: pushOuter, edges, placed: nodes, tier: tier + 1, number: ring.at.indexOf(off) + 1 }))
      }
      anchors = next
    })
  }
  return { nodes, edges }
}

export const TALENTS = build()
export const TALENT_ICONS = [...new Set(TALENTS.nodes.map((n) => n.icon))]

const BY_ID = new Map(TALENTS.nodes.map((n) => [n.id, n]))
const NEIGHBOURS = new Map()
for (const [a, b] of TALENTS.edges) {
  if (!NEIGHBOURS.has(a)) NEIGHBOURS.set(a, [])
  if (!NEIGHBOURS.has(b)) NEIGHBOURS.set(b, [])
  NEIGHBOURS.get(a).push(b)
  NEIGHBOURS.get(b).push(a)
}

// The root is always allocated and free. A node needs an allocated neighbour, a free point and its rules.
export function canAllocate(allocated, id, { free = 0, branch = {} } = {}) {
  const node = BY_ID.get(id)
  if (!node) return { ok: false, reason: 'unknown' }
  const have = new Set(['root', ...allocated])
  if (have.has(id)) return { ok: false, reason: 'taken' }
  if (node.kind === 'keystone') {
    const keystones = [...have].filter((n) => BY_ID.get(n)?.kind === 'keystone').length
    if (keystones >= MAX_KEYSTONES) return { ok: false, reason: 'keystoneLimit' }
  }
  if (node.requires && (branch[node.requires.branch] || 0) < node.requires.correct) {
    return { ok: false, reason: 'requirement' }
  }
  if (!(NEIGHBOURS.get(id) || []).some((n) => have.has(n))) return { ok: false, reason: 'notAdjacent' }
  if (free <= 0) return { ok: false, reason: 'noPoints' }
  return { ok: true }
}

// The support gem ids the hero fights with: those in socket nodes it has taken, each kind once.
// treeSockets: { [socket node id]: { id, kind: 'support', support } }.
export function socketedSupports(allocated, treeSockets = {}) {
  const have = new Set(allocated)
  const ids = Object.entries(treeSockets ?? {})
    .filter(([node, gem]) => have.has(node) && BY_ID.get(node)?.kind === 'socket' && typeof gem?.support === 'string')
    .map(([, gem]) => gem.support)
  return [...new Set(ids)]
}

export function talentStats(allocated) {
  const total = {}
  const effects = []
  for (const id of new Set(allocated)) {
    const node = BY_ID.get(id)
    if (!node || node.kind === 'root') continue
    for (const [key, value] of Object.entries(node.stats || {})) {
      if (STATS_KEYS.includes(key)) total[key] = round((total[key] || 0) + value)
    }
    if (node.effect) effects.push(node.effect)
  }
  return { ...total, effects: [...new Set(effects)] }
}

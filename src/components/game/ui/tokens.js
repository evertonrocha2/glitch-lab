import { BY_R } from '../hero/palette.js'

// The in-game UI colors, the same night as the site (src/index.css): flat surfaces with a hairline
// edge instead of the old 3D bevel. Everything in the game's panels, HUD and dialogs reads from
// here, so the screen stays one palette with the hero.
export const UI = {
  ink: '#0e1116',
  panel: '#181b21',
  raised: '#20242b',
  inset: '#0f1115',
  bevelLight: '#2b3038',
  bevelDark: '#0e1116',
  text: '#e8eaee',
  muted: '#b0b6c1',
  gold: '#f2c14e',
  goldDark: '#9a6a1c',
  danger: '#ff5a6e',
  ok: '#6fe39a',
}

// A Frame's fill (bg) and edge: hi is the hairline around it (a caller can tint it, a branch or a
// rarity color), lo a darker shade kept for callers that still read it.
export const TONES = {
  panel: { bg: UI.panel, hi: UI.bevelLight, lo: UI.bevelDark },
  raised: { bg: UI.raised, hi: '#353b45', lo: UI.bevelDark },
  inset: { bg: UI.inset, hi: '#22262d', lo: '#2c3340' },
  gold: { bg: '#24211b', hi: 'color-mix(in srgb, #f2c14e 55%, transparent)', lo: UI.goldDark },
}

// The light trim of each rarity, the same color the hero's gear wears.
export const RARITY_TRIM = Object.fromEntries(Object.entries(BY_R.trim).map(([rarity, ramp]) => [rarity, ramp[2]]))

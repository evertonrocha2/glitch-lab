// The endless arena: one question after another, for as long as you like, from content the app
// already has (error messages, code snippets, the line hunt's bugs, ENEM questions). Every right
// answer is a blow on the monster in front of your hero; three wrong ones end the run. No AI, so
// it never runs out and costs nothing.
//
// XP: a little per right answer, up to a daily cap, so it rewards a habit without being farmable.

export const ARENA_MIXES = ['all', 'code', 'enem']
// The question kinds each mix draws from. enem exists only in pt-BR (shared/exams).
export const ARENA_KINDS = { code: ['errorLanguage', 'snippetLanguage', 'bugType'], enem: ['enem'] }

export const ARENA_XP = { right: 2 }
export const ARENA_RIGHT_PER_DAY = 30
export const MAX_ARENA_DAY_XP = ARENA_XP.right * ARENA_RIGHT_PER_DAY

// A run: three hearts; a monster takes `hp` blows; every fifth one is a boss with more.
export const ARENA_HEARTS = 3
export const foeHp = (index) => ((index + 1) % 5 === 0 ? 6 : 3)

// A question token is good for this long.
export const QUESTION_TTL_MS = 30 * 60_000

export const arenaDayXp = (right) => Math.min(Math.max(0, right), ARENA_RIGHT_PER_DAY) * ARENA_XP.right

// What progress reads from the arena's days ([{ day, right, answered }]): the XP and the days played.
export function arenaSummary(days = []) {
  return {
    xp: days.reduce((sum, day) => sum + arenaDayXp(day.right), 0),
    right: days.reduce((sum, day) => sum + Math.max(0, day.right), 0),
    days: days.filter((day) => day.answered > 0).map((day) => day.day),
  }
}

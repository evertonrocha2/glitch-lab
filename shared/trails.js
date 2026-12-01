// Study trails: an AI-built list of missions from the student's own cases and notes (or, before
// there are any cases, a starter trail). Only the hand-ticked "reflect" missions are stored; every
// other mission is done when the data says so.
import { HUNT_ROUNDS } from './hunt/game.js'

export const TRAIL_KINDS = [
  { id: 'train', label: 'Train', xp: 40, how: 'Pass a gym challenge on this case.' },
  { id: 'note', label: 'Write', xp: 15, how: 'Write a note that mentions this case.' },
  { id: 'study', label: 'Study', xp: 20, how: 'Study with the timer.' },
  { id: 'investigate', label: 'Investigate', xp: 15, how: 'Investigate a new error.' },
  { id: 'reflect', label: 'Reflect', xp: 10, how: 'Think it over, then mark it done.' },
  // The modes that never run out: the endless arena, the daily challenge, the line hunt, the review.
  { id: 'arena', label: 'Arena', xp: 25, how: 'Get right answers in the endless arena.' },
  { id: 'daily', label: 'Daily', xp: 30, how: 'Solve a daily challenge.' },
  { id: 'hunt', label: 'Hunt', xp: 20, how: "Finish a day's line hunt." },
  { id: 'review', label: 'Review', xp: 15, how: "Finish a day's spaced review." },
]

// Right answers an arena mission asks for when it doesn't say.
export const ARENA_MISSION_COUNT = 10

// XP is fixed per kind on the server; the AI never decides it.
export const MISSION_XP = Object.fromEntries(TRAIL_KINDS.map((kind) => [kind.id, kind.xp]))
export const TRAIL_BONUS_XP = 100

export const kindLabel = (id) => TRAIL_KINDS.find((kind) => kind.id === id)?.label ?? 'Mission'

// The trail's first day. Study days are the student's local date, so this can be off by a few hours: fine.
const startDay = (trail) => trail.createdAt.slice(0, 10)

// A trail counts activity from its start until the next trail starts (until, ms; null = still active).
// Without that end, one gym pass would tick the same mission on every old trail and pay XP each time.
const studiedSeconds = (trail, study, until = null) => {
  const lastDay = until === null ? null : new Date(until).toISOString().slice(0, 10)
  return study
    .filter((entry) => entry.day >= startDay(trail) && (lastDay === null || entry.day < lastDay))
    .reduce((sum, entry) => sum + entry.seconds, 0)
}

// The days a trail counts (from its first day until the next trail starts).
const dayInTrail = (trail, day, until) => {
  const lastDay = until === null ? null : new Date(until).toISOString().slice(0, 10)
  return typeof day === 'string' && day >= startDay(trail) && (lastDay === null || day < lastDay)
}

// Right answers in the arena during the trail. Arena missions share them like study missions
// share the clock: each needs its own count on top of the ones before it.
const arenaRight = (trail, arena, until) => (arena?.days ?? []).filter((row) => dayInTrail(trail, row.day, until)).reduce((sum, row) => sum + Math.max(0, row.right), 0)
function arenaGoal(mission, trail) {
  let total = 0
  for (const item of trail.missions) {
    if (item.kind !== 'arena') continue
    total += item.count ?? ARENA_MISSION_COUNT
    if (item.id === mission.id) break
  }
  return total
}

// Study missions share the same clock, so each one needs its own minutes on top of the ones before it.
function studyGoalSeconds(mission, trail) {
  let total = 0
  for (const item of trail.missions) {
    if (item.kind !== 'study') continue
    total += (item.minutes ?? 0) * 60
    if (item.id === mission.id) break
  }
  return total
}

// data: { cases, challenges, notes, study } and, when known, { arena, daily, hunt, review } (the
// same shapes computeProgress reads). A mode whose data is missing simply isn't done yet.
export function missionDone(mission, trail, { cases, challenges, notes, study, arena, daily, hunt, review }, until = null) {
  const since = Date.parse(trail.createdAt)
  // Supabase and the JSON file write timestamps differently, so compare times, not strings.
  const inWindow = (iso) => {
    const time = Date.parse(iso)
    return time >= since && (until === null || time < until)
  }
  switch (mission.kind) {
    case 'train':
      // When it was passed, not opened: a challenge started before the trail still counts once passed during it.
      return challenges.some((item) => item.caseId === mission.caseId && item.status === 'passed' && inWindow(item.passedAt ?? item.createdAt))
    case 'note':
      return notes.some((note) => inWindow(note.updatedAt) && note.blocks.some((block) => block.type === 'case' && block.caseId === mission.caseId))
    case 'study':
      return studiedSeconds(trail, study, until) >= studyGoalSeconds(mission, trail)
    case 'investigate':
      return cases.some((item) => inWindow(item.createdAt) && (!mission.concept || item.concept === mission.concept))
    case 'reflect':
      return trail.done.includes(mission.id)
    case 'arena':
      return arenaRight(trail, arena, until) >= arenaGoal(mission, trail)
    case 'daily':
      return (daily?.solved ?? []).some((item) => item.kind === 'daily' && dayInTrail(trail, item.day, until))
    case 'hunt':
      return (hunt?.runs ?? []).some((run) => run.answered >= HUNT_ROUNDS && dayInTrail(trail, run.day, until))
    case 'review':
      return (review?.days ?? []).some((item) => item.completed && dayInTrail(trail, item.day, until))
    default:
      return false
  }
}

// What the page shows: each mission with its status (done / next / todo), plus counts and XP.
// data is { cases, challenges, notes, study } for the same student.
export function trailView(trail, data, until = null) {
  let nextFound = false
  const studied = studiedSeconds(trail, data.study, until)
  const missions = trail.missions.map((mission) => {
    const done = missionDone(mission, trail, data, until)
    const status = done ? 'done' : nextFound ? 'todo' : 'next'
    if (!done) nextFound = true
    const view = { ...mission, xp: MISSION_XP[mission.kind] ?? 0, status }
    if (mission.kind === 'study') {
      // Minutes counted toward this mission: what's left after the study missions before it.
      const before = studyGoalSeconds(mission, trail) - (mission.minutes ?? 0) * 60
      view.studiedMinutes = Math.min(mission.minutes ?? 0, Math.max(0, Math.floor((studied - before) / 60)))
    }
    if (mission.kind === 'arena') {
      const goal = mission.count ?? ARENA_MISSION_COUNT
      const before = arenaGoal(mission, trail) - goal
      view.count = goal
      view.right = Math.min(goal, Math.max(0, arenaRight(trail, data.arena, until) - before))
    }
    return view
  })
  const doneCount = missions.filter((mission) => mission.status === 'done').length
  const complete = missions.length > 0 && doneCount === missions.length
  const earned = missions.filter((mission) => mission.status === 'done').reduce((sum, mission) => sum + mission.xp, 0)
  return {
    id: trail.id,
    title: trail.title,
    summary: trail.summary,
    createdAt: trail.createdAt,
    missions,
    doneCount,
    total: missions.length,
    complete,
    xp: earned + (complete ? TRAIL_BONUS_XP : 0),
    xpTotal: missions.reduce((sum, mission) => sum + mission.xp, 0) + TRAIL_BONUS_XP,
  }
}

export const trailXp = (trail, data) => trailView(trail, data).xp

// Views for every trail, each closed when the next one starts. Map of trail id -> view.
export function trailViews(trails, data) {
  const ordered = [...trails].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  return new Map(ordered.map((trail, index) => [trail.id, trailView(trail, data, ordered[index + 1] ? Date.parse(ordered[index + 1].createdAt) : null)]))
}

// The short form for older trails.
export const trailSummary = ({ id, title, createdAt, doneCount, total, complete }) => ({ id, title, createdAt, doneCount, total, complete })

import { CONCEPTS, conceptLabel } from '../../../shared/concepts.js'
import { caseText, isQuestion } from '../../../shared/question.js'
import { ARENA_MISSION_COUNT, MISSION_XP } from '../../../shared/trails.js'
import { clip, firstLines } from '../assistant/text.js'

// Characters per field, and how many missions a trail keeps.
export const TRAIL_LIMITS = {
  title: 80,
  summary: 300,
  missionTitle: 80,
  description: 240,
  step: 180,
  maxSteps: 4,
  minMissions: 3,
  maxMissions: 8,
  minMinutes: 5,
  maxMinutes: 60,
  minCount: 5,
  maxCount: 40,
}
const MAX_CASES = 20
const MAX_NOTES = 12
// Characters of one note the AI reads, and of all notes together. Enough to see what the student is
// studying and where they are stuck, not only the title.
const NOTE_CHARS = 700
const NOTES_BUDGET = 6000

const CONCEPT_IDS = new Set(CONCEPTS.map((concept) => concept.id))
// The title a trail gets when the AI leaves it blank, in the reader's language.
const FALLBACK_TITLE = { en: 'Your study trail', 'pt-BR': 'Sua trilha de estudos' }
const text = (value, max) => (typeof value === 'string' ? clip(value.trim(), max) : '')

// The bug type with the most open cases, or the most common one when everything is solved.
function weakSpot(cases) {
  const counts = new Map()
  const open = cases.filter((item) => item.status !== 'solved')
  for (const item of open.length ? open : cases) counts.set(item.concept, (counts.get(item.concept) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

// One block as a line that keeps its shape: headings with #, list items with -, tasks with [ ] or
// [x] (an open task is something the student still has to learn), code as one short line.
function blockLine(block) {
  const value = typeof block.text === 'string' ? block.text.replace(/\s+/g, ' ').trim() : ''
  if (!value) return ''
  switch (block.type) {
    case 'heading':
      return `${'#'.repeat(block.level ?? 1)} ${value}`
    case 'bullet':
    case 'numbered':
      return `- ${value}`
    case 'todo':
      return `[${block.done ? 'x' : ' '}] ${value}`
    case 'code':
      return `code${block.language ? ` (${block.language})` : ''}: ${clip(value, 160)}`
    case 'quote':
      return `> ${value}`
    case 'callout':
      return `! ${value}`
    default:
      return value
  }
}

const noteExcerpt = (note, max = NOTE_CHARS) =>
  clip(
    note.blocks
      .map(blockLine)
      .filter(Boolean)
      .join(' | '),
    max,
  )

// The newest notes, each with as much text as fits the shared budget.
function noteLines(notes) {
  let left = NOTES_BUDGET
  const lines = []
  for (const note of notes.slice(0, MAX_NOTES)) {
    if (left <= 80) break
    const mentions = note.blocks.filter((block) => block.type === 'case').map((block) => block.caseId)
    const about = mentions.length ? ` (mentions case ${mentions.slice(0, 3).join(', ')})` : ''
    const tags = note.tags?.length ? ` [tags: ${note.tags.join(', ')}]` : ''
    const body = noteExcerpt(note, Math.min(NOTE_CHARS, left)) || '(empty)'
    left -= body.length
    lines.push(`- note id ${note.id} | "${clip(note.title || 'Untitled', 80)}"${tags}${about}: ${body}`)
  }
  return lines
}

// What the AI gets to plan with: the student's cases, weak spot, notes and progress, trimmed.
export function trailFacts({ cases, notes, progress }) {
  const counts = new Map()
  for (const item of cases) counts.set(item.concept, (counts.get(item.concept) ?? 0) + 1)
  const spot = weakSpot(cases)
  const lines = [
    `Weak spot: ${spot ? `${conceptLabel(spot)} (${spot})` : 'none yet'}`,
    `Cases by bug type: ${[...counts].map(([concept, count]) => `${conceptLabel(concept)} (${concept}) ${count}`).join(', ')}`,
    '',
    `Cases (newest first, ${Math.min(cases.length, MAX_CASES)} of ${cases.length}):`,
    ...cases
      .slice(0, MAX_CASES)
      .map(
        (item) =>
          `- id ${item.id} | ${conceptLabel(item.concept)} (${item.concept}) | ${item.language} | ${item.status} | ${Math.min(item.passedCount, 2)}/2 challenges passed | ${isQuestion(item) ? `question on ${clip(item.topic, 60)}: ${clip(firstLines(item.question, 1), 140)}` : clip(firstLines(caseText(item), 1), 160)}`,
      ),
    '',
    `Notes (newest first, ${Math.min(notes.length, MAX_NOTES)} of ${notes.length}):`,
    ...(notes.length ? noteLines(notes) : ['- none yet']),
    '',
    `Progress: Level ${progress.level} (${progress.title}), ${progress.xp} XP, ${progress.streak}-day study streak, ${Math.floor(progress.totalSeconds / 60)} minutes studied in total.`,
  ]
  return lines.join('\n')
}

// Rebuilds one mission with only the fields its kind uses, or null when it can't be trusted.
function cleanMission(raw, caseById, noteById) {
  if (!raw || typeof raw !== 'object' || !(raw.kind in MISSION_XP)) return null
  const title = text(raw.title, TRAIL_LIMITS.missionTitle)
  const description = text(raw.description, TRAIL_LIMITS.description)
  if (!title || !description) return null
  const mission = { kind: raw.kind, title, description }

  // The concrete steps that take the mission deeper (what to read, try, explain), when there are any.
  const steps = Array.isArray(raw.steps)
    ? raw.steps
        .map((step) => text(step, TRAIL_LIMITS.step))
        .filter(Boolean)
        .slice(0, TRAIL_LIMITS.maxSteps)
    : []
  if (steps.length) mission.steps = steps
  // The note the mission comes from: only one of the student's own, never a made up id.
  if (typeof raw.noteId === 'string' && noteById.has(raw.noteId)) {
    mission.noteId = raw.noteId
    mission.noteTitle = clip(noteById.get(raw.noteId).title || '', 80)
  }

  if (raw.kind === 'train' || raw.kind === 'note') {
    const kase = typeof raw.caseId === 'string' ? caseById.get(raw.caseId) : undefined
    if (!kase) return null
    mission.caseId = kase.id
    mission.concept = kase.concept
  }
  if (raw.kind === 'study') {
    const minutes = Number(raw.minutes)
    if (raw.minutes == null || raw.minutes === '' || !Number.isFinite(minutes)) return null
    mission.minutes = Math.min(TRAIL_LIMITS.maxMinutes, Math.max(TRAIL_LIMITS.minMinutes, Math.round(minutes)))
  }
  if (raw.kind === 'arena') {
    const count = Number(raw.count)
    mission.count = Number.isFinite(count) && raw.count !== '' && raw.count != null ? Math.min(TRAIL_LIMITS.maxCount, Math.max(TRAIL_LIMITS.minCount, Math.round(count))) : ARENA_MISSION_COUNT
  }
  if (raw.kind === 'investigate' && raw.concept != null && raw.concept !== '') {
    if (!CONCEPT_IDS.has(raw.concept)) return null
    mission.concept = raw.concept
  }
  return mission
}

// The AI's trail, checked field by field: known kinds, the student's own cases and notes, real
// concepts, minutes in range, text trimmed and capped. XP is set here, never by the AI. Throws (a 502) when
// fewer than three missions are left.
export function parseTrail(data, cases, locale = 'en', notes = []) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.missions)) throw new Error('AI trail is missing missions')
  const caseById = new Map(cases.map((item) => [item.id, item]))
  const noteById = new Map(notes.map((note) => [note.id, note]))
  const missions = data.missions
    .map((raw) => cleanMission(raw, caseById, noteById))
    .filter(Boolean)
    .slice(0, TRAIL_LIMITS.maxMissions)
    .map((mission, index) => ({ id: `m${index + 1}`, ...mission, xp: MISSION_XP[mission.kind] }))
  if (missions.length < TRAIL_LIMITS.minMissions) throw new Error('AI trail has too few usable missions')
  return {
    title: text(data.title, TRAIL_LIMITS.title) || (FALLBACK_TITLE[locale] ?? FALLBACK_TITLE.en),
    summary: text(data.summary, TRAIL_LIMITS.summary),
    missions,
  }
}

// The first trail, before there is any case to plan with: one mission of each mode that never runs
// out, so a new student sees everything there is to do. No AI call.
const STARTER = {
  en: {
    title: 'Your first trail',
    summary: 'A tour of everything that gives XP. Do them in any order: each one ticks itself.',
    missions: [
      ['arena', 'Win 10 rounds in the arena', 'Answer questions in the endless arena. Every right one is a hit on a monster.', { count: 10 }],
      ['daily', "Solve one of today's challenges", 'Three new ones every day, the same for everyone. Pick the one that fits your level.'],
      ['investigate', 'Investigate your first error', 'Paste an error you got on the board and read why it happened.'],
      ['study', 'Study for 15 minutes', 'Start the timer and study anything. Every minute counts toward your streak.', { minutes: 15 }],
      ['hunt', "Play today's line hunt", 'Eight short snippets: find the line with the bug before time runs out.'],
      ['reflect', 'Write down what stops you most', 'Think about the mistake you make most often, then mark this done.'],
    ],
  },
  'pt-BR': {
    title: 'Sua primeira trilha',
    summary: 'Um tour por tudo que dá XP. Faça na ordem que quiser: cada missão se marca sozinha.',
    missions: [
      ['arena', 'Vença 10 rodadas na Arena', 'Responda perguntas na Arena sem fim. Cada acerto é um golpe num monstro.', { count: 10 }],
      ['daily', 'Resolva um desafio de hoje', 'Três novos todo dia, os mesmos pra todo mundo. Escolha o que combina com seu nível.'],
      ['investigate', 'Investigue seu primeiro erro', 'Cole no board um erro que apareceu pra você e entenda por que ele aconteceu.'],
      ['study', 'Estude por 15 minutos', 'Ligue o cronômetro e estude o que quiser. Cada minuto conta pra sua sequência.', { minutes: 15 }],
      ['hunt', 'Jogue a caça ao bug de hoje', 'Oito trechos curtos: ache a linha com o bug antes do tempo acabar.'],
      ['reflect', 'Pense no que mais te trava', 'Pense no erro que você mais comete e depois marque como feita.'],
    ],
  },
}

export function starterTrail(locale = 'en') {
  const source = STARTER[locale] ?? STARTER.en
  return {
    title: source.title,
    summary: source.summary,
    missions: source.missions.map(([kind, title, description, extra = {}], index) => ({ id: `m${index + 1}`, kind, title, description, ...extra, xp: MISSION_XP[kind] })),
  }
}

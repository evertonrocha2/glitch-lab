import { computeProgress } from '../../../shared/progress.js'
import { trailSummary, trailView, trailViews } from '../../../shared/trails.js'
import { badRequest, conflict, notFound } from '../../core/errors.js'
import { withAi } from '../../infra/ai/failure.js'
import { createBoundary, findLeak } from '../../infra/ai/guard/index.js'
import { spendAiCall } from '../../infra/ai/quota.js'
import { buildTrailPrompt, TRAIL_SCHEMA, trailSystem } from './trail.prompt.js'
import { loadProgressInputs } from '../progress/progress.service.js'
import { parseTrail, starterTrail, trailFacts } from './trails.model.js'

const HISTORY = 5

// Everything a mission can be done by: the board, notes and the clock, and the modes that never
// run out (the arena, the dailies, the line hunt, the review), read the way progress reads them.
async function loadData(store, userId) {
  const { cases, challenges, notes, study, trails, daily, hunt, review, arena } = await loadProgressInputs(store, userId)
  return { cases, challenges, notes, study, trails, daily, hunt, review, arena }
}

// The newest trail is the active one, worked out against the data; older ones come back short.
function trailPage({ trails, ...data }) {
  const [active, ...older] = trails
  // Each older trail is frozen when the next one starts, so it keeps the progress it had.
  const views = trailViews(trails, data)
  return {
    trail: active ? views.get(active.id) : null,
    history: older.slice(0, HISTORY).map((trail) => trailSummary(views.get(trail.id))),
    sources: { cases: data.cases.length, notes: data.notes.length },
  }
}

export async function getTrailPage(store, user) {
  return trailPage(await loadData(store, user.id))
}

// Builds a new trail with the AI from the student's cases and notes. It becomes the active one.
// Notes alone are enough to plan with. With neither there is nothing to read: a starter trail (no
// AI) shows every mode.
export async function buildTrail({ store, ai }, user, today, locale) {
  const data = await loadData(store, user.id)
  if (!data.cases.length && !data.notes.length) {
    const created = await store.createTrail(user.id, { ...starterTrail(locale), done: [] })
    return trailPage({ ...data, trails: [created, ...data.trails] })
  }
  await spendAiCall(store, user)

  const progress = computeProgress({ ...data, today })
  const boundary = createBoundary()
  // Titles and mission texts are written in the reader's language and saved that way.
  const parsed = await withAi(async () => {
    const answer = await ai.generateJson({
      system: trailSystem(locale, { boundary }),
      prompt: buildTrailPrompt(trailFacts({ ...data, progress }), locale, boundary),
      schema: TRAIL_SCHEMA,
    })
    // A note that talked the model into reciting its prompt: no trail rather than a leaked one.
    if (findLeak(JSON.stringify(answer), { boundary })) throw new Error('AI trail leaked its instructions')
    return parseTrail(answer, data.cases, locale, data.notes)
  })

  const created = await store.createTrail(user.id, { ...parsed, done: [] })
  return trailPage({ ...data, trails: [created, ...data.trails] })
}

// Ticks a reflect mission by hand ({ done }). Every other kind ticks itself.
export async function setMissionDone(store, user, trailId, missionId, body) {
  const done = body?.done
  if (typeof trailId !== 'string' || typeof missionId !== 'string' || typeof done !== 'boolean') throw badRequest()

  const trail = await store.getTrail(user.id, trailId)
  if (!trail) throw notFound('Trail not found.')
  const mission = trail.missions.find((item) => item.id === missionId)
  if (!mission) throw notFound('Mission not found.')
  if (mission.kind !== 'reflect') throw badRequest('This mission ticks itself when you do it.')
  const [newest] = await store.listTrails(user.id)
  if (newest?.id !== trailId) throw conflict('This trail is finished. Tick missions on your current trail.')

  const updated = await store.setMissionDone(user.id, trailId, missionId, done)
  const { trails, ...data } = await loadData(store, user.id)
  return trailView(updated, data)
}

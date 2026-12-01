// @vitest-environment node
import { beforeEach, expect, it } from 'vitest'
import { ARENA_RIGHT_PER_DAY, ARENA_XP, arenaSummary } from '../../shared/arena.js'
import { HUNT_POOL } from '../../shared/hunt/snippets.js'
import { SAMPLES } from '../../shared/riddle/samples.js'
import { KINDS } from '../../server/modules/arena/questions.js'
import { readSigned } from '../../server/infra/security/session.js'
import { api, useTempStore } from './helpers.js'

let store
beforeEach(async () => {
  store = await useTempStore()
})

const next = async (body = {}, token) => api('/api/arena/next', { body, token })
const answer = (body, token) => api('/api/arena/answer', { body, token })

// The right option for a question, read back from its token the way the server does.
const rightOf = (token) => {
  const data = readSigned(token)
  return KINDS[data.k].answer(data.r)
}

it('asks for sign in', async () => {
  expect((await next({}, null)).status).toBe(401)
  expect((await answer({ token: 'x', choice: 'y' }, null)).status).toBe(401)
})

it('serves a question with four options and never its answer', async () => {
  for (let i = 0; i < 20; i++) {
    const { token, question } = await (await next({ mix: 'code' })).json()
    expect(question.options).toHaveLength(4)
    expect(new Set(question.options.map((option) => option.id)).size).toBe(4)
    expect(['errorLanguage', 'snippetLanguage', 'bugType']).toContain(question.kind)
    expect(JSON.stringify(question)).not.toMatch(/"(answer|ref|line)"/)
    expect(question.options.map((option) => option.id)).toContain(rightOf(token))
  }
})

it('grades an answer once, pays XP for a right one and keeps the day tally', async () => {
  const { token } = await (await next({ mix: 'code' })).json()
  const res = await answer({ token, choice: rightOf(token) })
  expect(res.status).toBe(200)
  const body = await res.json()
  expect(body).toMatchObject({ correct: true, xp: ARENA_XP.right, today: { right: 1, answered: 1 } })
  expect((await answer({ token, choice: rightOf(token) })).status).toBe(409)

  const second = await (await next({ mix: 'code' })).json()
  const wrong = second.question.options.find((option) => option.id !== rightOf(second.token)).id
  expect(await (await answer({ token: second.token, choice: wrong })).json()).toMatchObject({ correct: false, xp: 0, today: { right: 1, answered: 2 } })
  expect((await (await api('/api/arena', { method: 'GET' })).json()).today).toMatchObject({ right: 1, answered: 2 })
})

it('refuses a token from someone else, a changed token or an option it never offered', async () => {
  const { token } = await (await next({ mix: 'code' })).json()
  expect((await answer({ token, choice: rightOf(token) }, 'dev:bob')).status).toBe(400)
  expect((await answer({ token: `${token}x`, choice: rightOf(token) })).status).toBe(400)
  expect((await answer({ token, choice: 'cobol-9000' })).status).toBe(400)
})

it('counts arena XP into progress up to the daily cap', async () => {
  const days = [
    { day: '2026-11-30', right: ARENA_RIGHT_PER_DAY + 10, answered: 50 },
    { day: '2026-12-01', right: 3, answered: 4 },
  ]
  expect(arenaSummary(days).xp).toBe((ARENA_RIGHT_PER_DAY + 3) * ARENA_XP.right)
  expect(arenaSummary(days).days).toEqual(['2026-11-30', '2026-12-01'])
})

it('builds every kind from the shipped content', () => {
  for (const kind of Object.values(KINDS)) {
    const question = kind.make()
    expect(kind.answer(question.ref)).toBeTruthy()
  }
  expect(Object.keys(SAMPLES).length).toBeGreaterThan(4)
  expect(HUNT_POOL.length).toBeGreaterThan(10)
})

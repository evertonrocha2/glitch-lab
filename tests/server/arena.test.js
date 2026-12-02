// @vitest-environment node
import { beforeEach, expect, it } from 'vitest'
import { ARENA_RIGHT_PER_DAY, ARENA_XP, arenaSummary } from '../../shared/arena.js'
import { HUNT_POOL } from '../../shared/hunt/snippets.js'
import { SAMPLES } from '../../shared/riddle/samples.js'
import { KINDS, OPTION_COUNT, otherLines, PLAIN_SYMPTOMS } from '../../server/modules/arena/questions.js'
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
    expect(['errorLanguage', 'snippetLanguage', 'bugLine']).toContain(question.kind)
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

// The words in a text that could name code: identifiers and keywords, three letters or more.
const words = (text) => new Set(String(text).toLowerCase().match(/[a-z_][a-z0-9_]{2,}/g) ?? [])

it('asks which line has the bug: four different lines in code order, exactly one right', () => {
  for (let i = 0; i < 200; i++) {
    const question = KINDS.bugLine.make(undefined, i % 2 ? 'pt-BR' : 'en')
    const right = KINDS.bugLine.answer(question.ref)
    const ids = question.options.map((option) => option.id)
    expect(ids).toHaveLength(OPTION_COUNT)
    expect(new Set(ids).size).toBe(OPTION_COUNT)
    expect(new Set(question.options.map((option) => option.label)).size).toBe(OPTION_COUNT)
    expect(ids.filter((id) => id === right)).toHaveLength(1)
    expect(ids.map(Number)).toEqual([...ids.map(Number)].sort((a, b) => a - b))
    const rows = question.code.split('\n')
    for (const option of question.options) expect(option.label).toBe(rows[Number(option.id) - 1].trim())
  }
})

it('never shows a symptom that points at the line: no error message, no word only that line has', () => {
  const plain = new Set(Object.keys(PLAIN_SYMPTOMS))
  for (const snippet of HUNT_POOL) {
    // An error message gets a plain line of its own.
    if (typeof snippet.symptom === 'string') expect(plain.has(snippet.id), snippet.id).toBe(true)
    expect(otherLines(snippet).length).toBeGreaterThanOrEqual(OPTION_COUNT - 1)
    const others = new Set(snippet.code.filter((_, index) => index + 1 !== snippet.line).flatMap((row) => [...words(row)]))
    const telling = [...words(snippet.code[snippet.line - 1])].filter((word) => !others.has(word))
    const shown = PLAIN_SYMPTOMS[snippet.id] ?? snippet.symptom
    for (const symptom of [shown.en, shown.pt]) {
      expect(symptom, snippet.id).toEqual(expect.any(String))
      expect(symptom).not.toMatch(/\w*(Error|Exception)\b|Traceback|panic|not defined|undefined \(reading/i)
      for (const word of telling) expect(words(symptom).has(word), `${snippet.id}: ${word} in "${symptom}"`).toBe(false)
    }
  }
  for (const id of plain) expect(HUNT_POOL.some((snippet) => snippet.id === id)).toBe(true)
  expect(JSON.stringify(PLAIN_SYMPTOMS)).not.toContain('—')
})

import { randomInt, randomUUID } from 'node:crypto'
import { ARENA_MIXES, ARENA_RIGHT_PER_DAY, ARENA_XP, arenaDayXp, MAX_ARENA_DAY_XP, QUESTION_TTL_MS } from '../../../shared/arena.js'
import { ENEM_ENABLED } from '../../../shared/features.js'
import { clientDay, serverDay } from '../../core/days.js'
import { badRequest, conflict, notFound } from '../../core/errors.js'
import { spendUsage } from '../../core/usage.js'
import { readSigned, signData } from '../../infra/security/session.js'
import { CODE_KINDS, KINDS } from './questions.js'

// The endless arena (shared/arena.js): the next question, and grading one. A question goes out
// with a signed token naming where it came from and its options; the answer is looked up again
// when the token comes back, and each token can be answered once.

const EXPIRED = 'This question expired. Here is a new one.'
const ANSWERED = 'This question was already answered.'
// In the "all" mix, about one question in three is from the ENEM (in Portuguese).
const ENEM_SHARE = 3

const dayOf = (value) => clientDay(value) ?? serverDay()

function tally(row) {
  const right = row?.right ?? 0
  return { right, answered: row?.answered ?? 0, xp: arenaDayXp(right), cap: MAX_ARENA_DAY_XP }
}

// A random visible ENEM question, or null when there are none (the local store has none).
async function enemQuestion(store) {
  const counts = await store.countExamQuestionsByTopic('enem')
  const topics = Object.entries(counts).filter(([topic, count]) => topic && topic !== 'null' && count > 0)
  const total = topics.reduce((sum, [, count]) => sum + count, 0)
  if (!total) return null
  let at = randomInt(total)
  const [topic, count] = topics.find(([, n]) => (at -= n) < 0) ?? topics[0]
  const [question] = await store.listExamQuestions('enem', topic, { offset: randomInt(count), limit: 1 })
  if (!question) return null
  return {
    kind: 'enem',
    ref: question.id,
    year: question.year,
    number: question.number,
    context: question.context,
    statement: question.statement,
    options: question.alternatives.map((item) => ({ id: item.letter, label: item.text, image: item.image ?? null })),
  }
}

// { mix }: which kinds to draw from ('all', 'code' or 'enem'). ENEM only for pt-BR readers.
export async function nextQuestion(store, user, body, locale) {
  const mix = ARENA_MIXES.includes(body?.mix) ? body.mix : 'all'
  const enemOk = ENEM_ENABLED && locale === 'pt-BR' && mix !== 'code'
  let question = null
  if (enemOk && (mix === 'enem' || randomInt(ENEM_SHARE) === 0)) question = await enemQuestion(store)
  if (!question) question = KINDS[CODE_KINDS[randomInt(CODE_KINDS.length)]].make(undefined, locale)
  const { ref, ...shown } = question
  const token = signData({ u: user.id, k: question.kind, r: ref, o: question.options.map((option) => option.id), n: randomUUID(), e: Date.now() + QUESTION_TTL_MS })
  return { token, question: shown }
}

// The right answer for a token's question, or null when it no longer exists.
async function answerOf(store, kind, ref) {
  if (kind === 'enem') return (await store.getExamQuestion(ref))?.answer ?? null
  return KINDS[kind]?.answer(ref) ?? null
}

// { token, choice, day }. Right answers pay XP up to the daily cap.
export async function answerQuestion(store, user, body, locale) {
  const data = readSigned(body?.token)
  if (!data || data.u !== user.id || !Array.isArray(data.o)) throw badRequest()
  if (typeof body.choice !== 'string' || !data.o.includes(body.choice)) throw badRequest('Pick one of the options.')
  if (typeof data.e !== 'number' || data.e < Date.now()) throw conflict(EXPIRED)
  const answer = await answerOf(store, data.k, data.r)
  if (!answer) throw notFound(EXPIRED)
  // Once per token, counted on the day the token expires: a real date (the usage table's day is a
  // Postgres date) and the same one whenever the answer comes in.
  const tokenDay = new Date(data.e).toISOString().slice(0, 10)
  if (!(await spendUsage(store, `arena-token:${data.n}`, tokenDay, 1))) throw conflict(ANSWERED)
  const correct = body.choice === answer
  const today = await store.recordArenaAnswer(user.id, dayOf(body.day), correct)
  const xp = correct && today.right <= ARENA_RIGHT_PER_DAY ? ARENA_XP.right : 0
  return { correct, answer, explain: KINDS[data.k]?.explain?.(data.r, locale) ?? null, xp, today: tally(today) }
}

export async function arenaToday(store, user, day) {
  const days = await store.listArenaDays(user.id)
  return { today: tally(days.find((row) => row.day === dayOf(day))) }
}

import { randomInt } from 'node:crypto'
import { cleanPicks, DUEL_ROUNDS, mergePicks, NO_PICKS, onlyBugs, ROUND_MS } from '../../../shared/duel.js'
import { LANGUAGES, languageById } from '../../../shared/riddle/languages.js'
import { SAMPLES } from '../../../shared/riddle/samples.js'
import { hash } from '../glitchdle/schedule.js'
import { DUEL_BUGS, fixesOf } from './bugs.js'

// Duel questions, built on the server. Server only: the error samples, the snippets and the
// duel's own bug set (bugs.js, never the daily challenge's pool) never ship to the browser, and
// neither does a round's answer until that round is over.

// 'bug' ("what kind of bug is this?") is gone: the error on screen named the answer. Old duels
// saved with it still show.
export const QUESTION_TYPES = ['error', 'snippet', 'fix']
// Every duel: two "which language printed this error?", two "which language is this snippet?"
// and one "which fix makes it work?", in a shuffled order. Picks can turn the language rounds
// into more fix rounds (shared/duel.js).
const MIX = ['error', 'error', 'snippet', 'snippet', 'fix']
export const OPTION_COUNT = 4
// A fix option's id: a letter, given after the shuffle, so it says nothing about the answer.
const LETTERS = ['a', 'b', 'c', 'd']

// A random whole number below `count`. Tests pass their own.
const cryptoRandom = (count) => randomInt(count)

const pickOne = (list, random) => list[random(list.length)]

function shuffle(list, random) {
  const copy = [...list]
  for (let index = copy.length - 1; index > 0; index--) {
    const other = random(index + 1)
    ;[copy[index], copy[other]] = [copy[other], copy[index]]
  }
  return copy
}

// `count` distinct items from `list`, in a random order.
const sample = (list, count, random) => shuffle(list, random).slice(0, count)

const languageOption = (id) => ({ id, name: languageById(id).name })

// Three wrong languages: one from the same syntax family when there is one (so the look alone
// doesn't give it away), the rest from anywhere.
function languageDistractors(answerId, random) {
  const answer = languageById(answerId)
  const others = LANGUAGES.filter((item) => item.id !== answerId)
  const cousins = others.filter((item) => item.syntax === answer.syntax)
  const first = cousins.length ? [pickOne(cousins, random).id] : []
  const rest = sample(
    others.filter((item) => !first.includes(item.id)),
    OPTION_COUNT - 1 - first.length,
    random,
  ).map((item) => item.id)
  return [...first, ...rest]
}

function languageQuestion(type, answerId, random) {
  const samples = SAMPLES[answerId]
  const prompt = type === 'error' ? { text: pickOne(samples.errors, random) } : { code: pickOne(samples.snippets, random) }
  const options = shuffle([answerId, ...languageDistractors(answerId, random)], random).map(languageOption)
  return { type, prompt, options, answer: answerId }
}

// The broken code, what goes wrong, and four fixes: { id, name: the fixed line, line }.
function fixQuestion(bug, random) {
  const options = shuffle(
    fixesOf(bug).map((fix, index) => ({ ...fix, right: index === 0 })),
    random,
  ).map((fix, index) => ({ id: LETTERS[index], name: fix.code, line: fix.line, right: fix.right }))
  return {
    type: 'fix',
    prompt: { code: bug.code, symptom: bug.symptom, language: languageById(bug.language)?.name ?? bug.language },
    options: options.map(({ right, ...option }) => option),
    answer: options.find((option) => option.right).id,
  }
}

// `count` different bugs for these picks: the ones that fit first, then others in the picked
// languages, then any, so a narrow pick still fills a duel.
export function bugsFor(picks, count, random = cryptoRandom) {
  const inLanguage = (bug) => !picks.languages.length || picks.languages.includes(bug.language)
  const inConcept = (bug) => !picks.concepts.length || picks.concepts.includes(bug.concept)
  const fits = DUEL_BUGS.filter((bug) => inLanguage(bug) && inConcept(bug))
  const near = DUEL_BUGS.filter((bug) => inLanguage(bug) && !inConcept(bug))
  const rest = DUEL_BUGS.filter((bug) => !inLanguage(bug))
  return [...shuffle(fits, random), ...shuffle(near, random), ...shuffle(rest, random)].slice(0, count)
}

// The rule for whose picks count: a private duel, a rematch and a bot game are the host's (seat 0);
// a quick match puts both players' picks together (mergePicks). Duels from before picks: any.
export const picksOf = (seat) => cleanPicks(seat?.picks)
export const queuePicks = (duel, guest) => mergePicks(picksOf(duel.players[0]), picksOf(guest))
export function duelPicks(duel) {
  const guest = duel.players[1]
  return duel.kind === 'queue' && guest && !guest.bot ? queuePicks(duel, guest) : picksOf(duel.players[0])
}

// The rounds of a new duel: [{ type, prompt, options: [{ id, name }], answer }]. No language is the
// answer twice in one duel, and no bug shows twice.
export function buildRounds(random = cryptoRandom, input = NO_PICKS) {
  const picks = cleanPicks(input)
  const answers = picks.languages.length ? picks.languages : LANGUAGES.map((item) => item.id)
  const languageRounds = onlyBugs(picks) ? 0 : Math.min(answers.length, MIX.length - 1)
  const asked = sample(
    MIX.filter((type) => type !== 'fix'),
    languageRounds,
    random,
  )
  const types = shuffle([...asked, ...Array(DUEL_ROUNDS - asked.length).fill('fix')], random)
  const languages = sample(answers, asked.length, random)
  const bugs = bugsFor(picks, types.length - asked.length, random)
  let nextLanguage = 0
  let nextBug = 0
  return types.map((type) => (type === 'fix' ? fixQuestion(bugs[nextBug++], random) : languageQuestion(type, languages[nextLanguage++], random)))
}

// The Glitch Bot: right about 70% of the time, answering after 2.5 to 9.5 seconds, so a quick
// player can beat it and a slow one can't. Planned when the duel starts and kept on the server.
export const BOT_ACCURACY = 0.7
export const BOT_MIN_MS = 2_500
export const BOT_SPREAD_MS = 7_000
export function botPlan(rounds, random = cryptoRandom) {
  return rounds.map((round) => {
    const correct = random(100) < BOT_ACCURACY * 100
    const wrong = round.options.filter((option) => option.id !== round.answer)
    const delayMs = Math.min(ROUND_MS - 500, BOT_MIN_MS + random(BOT_SPREAD_MS))
    return { choice: correct ? round.answer : pickOne(wrong, random).id, delayMs }
  })
}

// The order one player sees a round's options in: a fixed shuffle per duel, player and round, so
// both players can't just agree on "press 2". The browser answers with the option's id, not its place.
export function optionsFor(round, duelId, userId, index) {
  let state = hash(`${duelId}:${userId}:${index}`) || 1
  const next = (count) => {
    // xorshift32
    state ^= state << 13
    state >>>= 0
    state ^= state >>> 17
    state ^= state << 5
    state >>>= 0
    return state % count
  }
  return shuffle(round.options, next)
}

import { randomInt } from 'node:crypto'
import { CONCEPTS } from '../../../shared/concepts.js'
import { languageById } from '../../../shared/riddle/languages.js'
import { SAMPLES } from '../../../shared/riddle/samples.js'
import { HUNT_POOL } from '../../../shared/hunt/snippets.js'

// The arena's questions, built from what the app already ships. Server only: the samples and the
// hunt pool carry their answers. Each question is { kind, ref, options, ...what to show } and its
// answer is found again from (kind, ref) when it's answered, so the answer never leaves here early.

export const OPTION_COUNT = 4
const random = (count) => randomInt(count)
const pick = (list, rand = random) => list[rand(list.length)]

function shuffle(list, rand = random) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// The answer and three others, shuffled.
const withOthers = (answer, pool, rand) => shuffle([answer, ...shuffle(pool.filter((id) => id !== answer), rand).slice(0, OPTION_COUNT - 1)], rand)

const LANGUAGE_IDS = Object.keys(SAMPLES).filter((id) => languageById(id))
const ERROR_LANGUAGES = LANGUAGE_IDS.filter((id) => SAMPLES[id].errors?.length)
const SNIPPET_LANGUAGES = LANGUAGE_IDS.filter((id) => SAMPLES[id].snippets?.length)
const CONCEPT_IDS = CONCEPTS.map((concept) => concept.id).filter((id) => id !== 'other')
const HUNT_BY_ID = new Map(HUNT_POOL.map((snippet) => [snippet.id, snippet]))

const languageOption = (id) => ({ id, label: languageById(id).name })
const text = (value, locale) => (typeof value === 'string' ? value : ((locale === 'pt-BR' ? value?.pt : value?.en) ?? value?.en ?? ''))

// Each kind: make(rand) -> a question; answer(ref) -> the right option id, or null when the ref is
// no longer valid; explain(ref, locale) -> a line shown after the answer (optional).
export const KINDS = {
  errorLanguage: {
    make(rand = random) {
      const language = pick(ERROR_LANGUAGES, rand)
      const index = rand(SAMPLES[language].errors.length)
      return { kind: 'errorLanguage', ref: `${language}:${index}`, code: SAMPLES[language].errors[index], options: withOthers(language, LANGUAGE_IDS, rand).map(languageOption) }
    },
    answer(ref) {
      const [language, index] = String(ref).split(':')
      return SAMPLES[language]?.errors?.[Number(index)] ? language : null
    },
  },
  snippetLanguage: {
    make(rand = random) {
      const language = pick(SNIPPET_LANGUAGES, rand)
      const index = rand(SAMPLES[language].snippets.length)
      return { kind: 'snippetLanguage', ref: `${language}:${index}`, code: SAMPLES[language].snippets[index], options: withOthers(language, LANGUAGE_IDS, rand).map(languageOption) }
    },
    answer(ref) {
      const [language, index] = String(ref).split(':')
      return SAMPLES[language]?.snippets?.[Number(index)] ? language : null
    },
  },
  bugType: {
    make(rand = random, locale = 'en') {
      const snippet = pick(HUNT_POOL, rand)
      return {
        kind: 'bugType',
        ref: snippet.id,
        code: snippet.code.join('\n'),
        language: snippet.language,
        symptom: text(snippet.symptom, locale),
        // Concepts go as ids; the browser names them in the reader's language.
        options: withOthers(snippet.concept, CONCEPT_IDS, rand).map((id) => ({ id })),
      }
    },
    answer: (ref) => HUNT_BY_ID.get(ref)?.concept ?? null,
    explain: (ref, locale) => {
      const snippet = HUNT_BY_ID.get(ref)
      return snippet ? { line: snippet.line, text: text(snippet.explanation, locale) } : null
    },
  },
}

export const CODE_KINDS = Object.keys(KINDS)

import { randomInt } from 'node:crypto'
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
const HUNT_BY_ID = new Map(HUNT_POOL.map((snippet) => [snippet.id, snippet]))

const languageOption = (id) => ({ id, label: languageById(id).name })
const text = (value, locale) => (typeof value === 'string' ? value : ((locale === 'pt-BR' ? value?.pt : value?.en) ?? value?.en ?? ''))

// The hunt pool shows some bugs as the error they print. Asked which line holds the bug, that error
// points straight at it (it names the variable or the key on that line), so here they say what goes
// wrong in plain words instead. Every hunt snippet with an error message needs one, and so does a
// prose symptom that names something only the bug line has (tests/server/arena.test.js checks both).
export const PLAIN_SYMPTOMS = {
  'java-login': { en: 'Typing the right password still prints "Wrong password".', pt: 'Digitar a senha certa ainda imprime "Wrong password".' },
  'js-user-city': { en: 'It prints Ana and Recife, then crashes on Leo.', pt: 'Imprime Ana e Recife e depois quebra no Leo.' },
  'js-basket-total': { en: 'It should print 5, but it crashes before printing anything.', pt: 'Deveria imprimir 5, mas quebra antes de imprimir qualquer coisa.' },
  'ts-show-name': { en: "It won't compile, so the name never shows up.", pt: 'Nem compila, então o nome nunca aparece.' },
  'py-report': { en: "It should print ana's score, 8, but it crashes.", pt: 'Deveria imprimir a nota da ana, 8, mas quebra.' },
  'py-inventory': { en: 'It ships the apples, then crashes on the next fruit.', pt: 'Envia as maçãs e depois quebra na fruta seguinte.' },
  'py-vowels': { en: 'It should print 3, but Python refuses to run the file.', pt: 'Deveria imprimir 3, mas o Python nem aceita rodar o arquivo.' },
  'py-podium': { en: 'It prints the first two places, then crashes.', pt: 'Imprime os dois primeiros lugares e depois quebra.' },
  'java-week': { en: 'It prints Mon to Fri, then crashes.', pt: 'Imprime de Mon a Fri e depois quebra.' },
  'go-queue': { en: 'It prints all three names in the queue, then crashes.', pt: 'Imprime os três nomes da fila e depois quebra.' },
  'go-word-count': { en: 'It should count each word, but it crashes on the first one.', pt: 'Deveria contar cada palavra, mas quebra logo na primeira.' },
  'rb-email': { en: "It prints Ana's email, then crashes on Leo.", pt: 'Imprime o email da Ana e depois quebra no Leo.' },
  'cs-stock': { en: 'It prints apple: 4, then crashes on the plum.', pt: 'Imprime apple: 4 e depois quebra na plum.' },
  'kt-ages': { en: 'It prints "Ana is 21", then crashes on Leo.', pt: 'Imprime "Ana is 21" e depois quebra no Leo.' },
  'rs-total': { en: 'It should print 60, but it crashes.', pt: 'Deveria imprimir 60, mas quebra.' },
}

// The lines worth offering as a wrong answer: real code (not a lone bracket or a blank), each text
// once, and never the same text as the line with the bug.
export function otherLines(snippet) {
  const seen = new Set([snippet.code[snippet.line - 1].trim()])
  const lines = []
  snippet.code.forEach((row, index) => {
    const code = row.trim()
    if (index + 1 === snippet.line || !/[A-Za-z0-9]/.test(code) || seen.has(code)) return
    seen.add(code)
    lines.push(index + 1)
  })
  return lines
}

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
  // "Which line has the bug?" It took the place of "what kind of bug is this?", which the error on
  // screen gave away. Options are four lines in code order: { id: the line number, label: its code }.
  bugLine: {
    make(rand = random, locale = 'en') {
      const snippet = pick(HUNT_POOL, rand)
      const lines = [snippet.line, ...shuffle(otherLines(snippet), rand).slice(0, OPTION_COUNT - 1)].sort((a, b) => a - b)
      return {
        kind: 'bugLine',
        ref: snippet.id,
        code: snippet.code.join('\n'),
        language: snippet.language,
        symptom: text(PLAIN_SYMPTOMS[snippet.id] ?? snippet.symptom, locale),
        options: lines.map((line) => ({ id: String(line), label: snippet.code[line - 1].trim() })),
      }
    },
    answer: (ref) => (HUNT_BY_ID.has(ref) ? String(HUNT_BY_ID.get(ref).line) : null),
    explain: (ref, locale) => {
      const snippet = HUNT_BY_ID.get(ref)
      return snippet ? { line: snippet.line, text: text(snippet.explanation, locale) } : null
    },
  },
}

export const CODE_KINDS = Object.keys(KINDS)

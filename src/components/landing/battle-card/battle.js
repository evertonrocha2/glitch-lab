// The landing's playable battle: answer right and the hero hits, answer wrong and the monster hits
// back. Pure state, so the rules are tested without a canvas.

// The monsters in order, from the game's own sprites. hp: right answers to beat it.
export const FOES = [
  { sprite: 'slime', hp: 2 },
  { sprite: 'morcego-bug', hp: 2 },
  { sprite: 'goblin-loop', hp: 3 },
  { sprite: 'esqueleto-array', hp: 3 },
  { sprite: 'espectro-callback', hp: 3 },
  { sprite: 'golem-if', hp: 3 },
  { sprite: 'rei-slime', hp: 4, boss: true },
]

export const HIT_XP = 30
export const KILL_XP = 50
export const LEVEL_XP = 400
export const START = { level: 12, xp: 220 }

// Questions per locale: { subject, q, options: [3], answer }. Small on purpose: the real app has
// thousands; these show the idea in one look.
export const QUESTIONS = {
  'pt-BR': [
    { subject: 'Matemática', q: 'Quanto é 15% de 200?', options: ['20', '30', '35'], answer: 1 },
    { subject: 'JavaScript', q: 'O que typeof null retorna?', options: ['"object"', '"null"', '"undefined"'], answer: 0 },
    { subject: 'Química', q: 'Qual é o símbolo do sódio?', options: ['So', 'Sd', 'Na'], answer: 2 },
    { subject: 'História', q: 'Em que ano o Brasil ficou independente?', options: ['1808', '1822', '1889'], answer: 1 },
    { subject: 'Python', q: 'Quanto vale len([1, 2, 3])?', options: ['3', '2', '4'], answer: 0 },
    { subject: 'Biologia', q: 'Onde acontece a fotossíntese?', options: ['Mitocôndria', 'Ribossomo', 'Cloroplasto'], answer: 2 },
    { subject: 'Física', q: 'Qual é a unidade de força no SI?', options: ['Joule', 'Newton', 'Watt'], answer: 1 },
    { subject: 'Geografia', q: 'Qual é o maior bioma do Brasil?', options: ['Amazônia', 'Cerrado', 'Caatinga'], answer: 0 },
    { subject: 'Lógica', q: 'Quanto dá !true || false?', options: ['true', 'erro', 'false'], answer: 2 },
    { subject: 'Português', q: 'Qual frase usa a crase certo?', options: ['Vou à pé', 'Vou à escola', 'Vou à Roma'], answer: 1 },
    { subject: 'SQL', q: 'Qual comando lê dados de uma tabela?', options: ['SELECT', 'INSERT', 'DROP'], answer: 0 },
    { subject: 'Matemática', q: 'Qual é a raiz quadrada de 144?', options: ['14', '16', '12'], answer: 2 },
  ],
  en: [
    { subject: 'Math', q: 'What is 15% of 200?', options: ['20', '30', '35'], answer: 1 },
    { subject: 'JavaScript', q: 'What does typeof null return?', options: ['"object"', '"null"', '"undefined"'], answer: 0 },
    { subject: 'Chemistry', q: 'What is the symbol for sodium?', options: ['So', 'Sd', 'Na'], answer: 2 },
    { subject: 'Python', q: 'What is len([1, 2, 3])?', options: ['3', '2', '4'], answer: 0 },
    { subject: 'Biology', q: 'Where does photosynthesis happen?', options: ['Mitochondria', 'Ribosome', 'Chloroplast'], answer: 2 },
    { subject: 'Physics', q: 'What is the SI unit of force?', options: ['Joule', 'Newton', 'Watt'], answer: 1 },
    { subject: 'Logic', q: 'What is !true || false?', options: ['true', 'error', 'false'], answer: 2 },
    { subject: 'SQL', q: 'Which command reads rows from a table?', options: ['SELECT', 'INSERT', 'DROP'], answer: 0 },
    { subject: 'Git', q: 'Which command records your staged changes?', options: ['git push', 'git commit', 'git clone'], answer: 1 },
    { subject: 'Math', q: 'What is the square root of 144?', options: ['14', '16', '12'], answer: 2 },
  ],
}

export const questionsFor = (locale) => QUESTIONS[locale] ?? QUESTIONS.en

export function newBattle() {
  return { q: 0, foe: 0, foeHp: FOES[0].hp, level: START.level, xp: START.xp, streak: 0, kills: 0 }
}

// Applies one answer. Returns { state, outcome, gained, levelUp }: outcome is 'hit', 'kill' or
// 'miss'. A kill brings the next monster at full hp; the questions loop.
export function answer(state, choice, questions) {
  const question = questions[state.q % questions.length]
  const next = { ...state, q: (state.q + 1) % questions.length }
  if (choice !== question.answer) return { state: { ...next, streak: 0 }, outcome: 'miss', gained: 0, levelUp: false }
  const foeHp = state.foeHp - 1
  const kill = foeHp <= 0
  const gained = HIT_XP + (kill ? KILL_XP : 0)
  let xp = state.xp + gained
  let level = state.level
  let levelUp = false
  while (xp >= LEVEL_XP) {
    xp -= LEVEL_XP
    level += 1
    levelUp = true
  }
  const foe = kill ? (state.foe + 1) % FOES.length : state.foe
  return {
    state: { ...next, foe, foeHp: kill ? FOES[foe].hp : foeHp, xp, level, streak: state.streak + 1, kills: state.kills + (kill ? 1 : 0) },
    outcome: kill ? 'kill' : 'hit',
    gained,
    levelUp,
  }
}

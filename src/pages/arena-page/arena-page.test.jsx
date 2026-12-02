import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { answerArenaQuestion, nextArenaQuestion } from '../../lib/api.js'
import { renderAt } from '../../test/render.jsx'

vi.mock('../../lib/api.js', () => ({
  AuthError: class AuthError extends Error {},
  listCases: vi.fn().mockResolvedValue([]),
  getArenaToday: vi.fn().mockResolvedValue({ right: 0, answered: 0, xp: 0, cap: 60 }),
  nextArenaQuestion: vi.fn(),
  answerArenaQuestion: vi.fn(),
}))

const QUESTION = {
  token: 't1',
  question: {
    kind: 'errorLanguage',
    code: "TypeError: Cannot read properties of undefined (reading 'map')",
    options: [
      { id: 'python', label: 'Python' },
      { id: 'javascript', label: 'JavaScript' },
      { id: 'ruby', label: 'Ruby' },
      { id: 'go', label: 'Go' },
    ],
  },
}

beforeEach(() => {
  vi.mocked(nextArenaQuestion).mockResolvedValue(QUESTION)
})

it('asks a question and counts a right answer', async () => {
  vi.mocked(answerArenaQuestion).mockResolvedValue({ correct: true, answer: 'javascript', explain: null, xp: 2, today: { right: 1, answered: 1, xp: 2, cap: 60 } })
  renderAt('/arena', { user: 'alice' })
  expect(await screen.findByText('Which language printed this error?')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /JavaScript/ }))
  expect(await screen.findByText('Right. +2 XP')).toBeInTheDocument()
  expect(answerArenaQuestion).toHaveBeenCalledWith(expect.objectContaining({ token: 't1', choice: 'javascript' }), expect.anything())
  expect(screen.getByText('2/60 XP')).toBeInTheDocument()
})

it('takes a heart for a wrong answer and says what was right', async () => {
  vi.mocked(answerArenaQuestion).mockResolvedValue({ correct: false, answer: 'javascript', explain: null, xp: 0, today: { right: 0, answered: 1, xp: 0, cap: 60 } })
  renderAt('/arena', { user: 'alice' })
  await userEvent.click(await screen.findByRole('button', { name: /Python/ }))
  expect(await screen.findByText('It was JavaScript.')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '2 of 3 hearts' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Next question' }))
  await waitFor(() => expect(nextArenaQuestion).toHaveBeenCalledTimes(2))
})

it('asks which line has the bug, shows each line over its code, and names the right line after a miss', async () => {
  vi.mocked(nextArenaQuestion).mockResolvedValue({
    token: 't2',
    question: {
      kind: 'bugLine',
      language: 'python',
      code: 'nums = [1, 2]\ntotal = 0\nfor n in nums:\n    total += n\nprint(totl)',
      symptom: 'It should print 3, but it crashes.',
      options: [
        { id: '1', label: 'nums = [1, 2]' },
        { id: '2', label: 'total = 0' },
        { id: '4', label: 'total += n' },
        { id: '5', label: 'print(totl)' },
      ],
    },
  })
  vi.mocked(answerArenaQuestion).mockResolvedValue({ correct: false, answer: '5', explain: { line: 5, text: 'totl is a typo for total.' }, xp: 0, today: { right: 0, answered: 1, xp: 0, cap: 60 } })
  renderAt('/arena', { user: 'alice' })
  expect(await screen.findByText('Which line has the bug?')).toBeInTheDocument()
  expect(screen.getByText('It should print 3, but it crashes.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Line 4/ }))
  expect(await screen.findByText('It was line 5: print(totl).')).toBeInTheDocument()
  expect(screen.getByText('totl is a typo for total.')).toBeInTheDocument()
})

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { createCaseFromChat, investigateTurn } from '../../../lib/api.js'
import { AuthProvider } from '../../../lib/auth/auth-provider.jsx'
import { I18nProvider } from '../../../lib/i18n/I18nProvider.jsx'
import InvestigationChat from './investigation-chat.jsx'

vi.mock('../../../lib/api.js', () => ({
  AuthError: class AuthError extends Error {},
  investigateTurn: vi.fn(),
  createCaseFromChat: vi.fn(),
}))

const PROPOSAL = {
  title: 'Loop skips the last item',
  concept: 'off-by-one',
  language: 'python',
  context: 'sum the prices in a list',
  error: 'IndexError: list index out of range',
  summary: 'The loop stops one item early.',
  cause: 'range leaves its end out.',
}
const question = (reply, turns = 1) => ({ reply, proposal: null, token: null, turns, turnsLeft: 3 - turns })
const proposed = (turns = 1) => ({ reply: 'Got it.', proposal: PROPOSAL, token: 'signed', turns, turnsLeft: 3 - turns })

function renderChat(props = {}, locale = 'en') {
  localStorage.setItem('gd:session', JSON.stringify({ token: 'token-alice', user: { id: 'alice', email: 'alice@test.dev', isDemo: false } }))
  return render(
    <I18nProvider locale={locale}>
      <AuthProvider>
        <InvestigationChat onCreated={vi.fn()} onOpenCase={vi.fn()} {...props} />
      </AuthProvider>
    </I18nProvider>,
  )
}

const log = () => screen.getByRole('log')
const box = () => screen.getByRole('textbox', { name: 'Describe the bug' })
const sentMessages = (call) => vi.mocked(investigateTurn).mock.calls[call][0].messages

beforeEach(() => {
  vi.mocked(investigateTurn).mockReset()
  vi.mocked(createCaseFromChat).mockReset()
})

it('starts with a hello and examples, and calls nothing until I send', async () => {
  renderChat()
  expect(screen.getByText(/Tell me in your own words/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'My for loop skips the last item' }))
  expect(box()).toHaveValue('My for loop skips the last item')
  expect(investigateTurn).not.toHaveBeenCalled()
  // Words, an error or code: one of them is needed to send.
  await userEvent.clear(box())
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
})

it('answers a follow-up question, then proposes a card I add to the board', async () => {
  const onCreated = vi.fn()
  vi.mocked(investigateTurn).mockResolvedValueOnce(question('Which language is it?')).mockResolvedValueOnce(proposed(2))
  vi.mocked(createCaseFromChat).mockResolvedValue({ id: 'case-9', title: PROPOSAL.title })
  renderChat({ onCreated })

  await userEvent.type(box(), 'meu for pula o último item{Enter}')
  expect(await within(log()).findByText('Which language is it?')).toBeInTheDocument()
  expect(screen.getByText('1 of 3 messages')).toBeInTheDocument()

  // The error and the code are optional extras on a message.
  await userEvent.type(box(), 'python')
  await userEvent.click(screen.getByRole('button', { name: 'Paste the error' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Error message (optional)' }), 'IndexError: list index out of range')
  await userEvent.click(screen.getByRole('button', { name: 'Add code' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Code (optional)' }), '  for i in range(n - 1):')
  await userEvent.click(screen.getByRole('button', { name: 'Send' }))

  const card = await screen.findByRole('region', { name: 'Case card' })
  expect(sentMessages(1)).toEqual([
    { role: 'user', content: 'meu for pula o último item' },
    { role: 'assistant', content: 'Which language is it?' },
    { role: 'user', content: 'python', error: 'IndexError: list index out of range', code: '  for i in range(n - 1):' },
  ])
  expect(within(card).getByText('Loop skips the last item')).toBeInTheDocument()
  expect(within(card).getByText('IndexError: list index out of range')).toBeInTheDocument()
  expect(within(card).getByText('sum the prices in a list')).toBeInTheDocument()
  expect(screen.getByTestId('investigate-announcer')).toHaveTextContent('Proposed case card: Loop skips the last item.')

  await userEvent.click(within(card).getByRole('button', { name: 'Add to board' }))
  expect(createCaseFromChat).toHaveBeenCalledWith('signed', 'token-alice')
  expect(onCreated).toHaveBeenCalledWith({ id: 'case-9', title: PROPOSAL.title })
  expect(await within(card).findByText('On your board, in New.')).toBeInTheDocument()
  expect(within(card).getByRole('button', { name: 'Open the case' })).toHaveFocus()
  // Done: no more messages, only a fresh start.
  expect(screen.queryByRole('textbox', { name: 'Describe the bug' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Investigate another bug' }))
  expect(box()).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Case card' })).not.toBeInTheDocument()
})

it('lets me say a card is not quite it, bring it back, and keep chatting', async () => {
  vi.mocked(investigateTurn).mockResolvedValueOnce(proposed()).mockResolvedValueOnce(proposed(2))
  renderChat()
  await userEvent.type(box(), 'dá undefined quando clico{Enter}')
  const card = await screen.findByRole('region', { name: 'Case card' })
  await userEvent.click(within(card).getByRole('button', { name: 'Not quite' }))
  expect(screen.getByText('OK. Tell me more below and I will try again.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Show the card again' }))
  expect(screen.getByRole('region', { name: 'Case card' })).toBeInTheDocument()

  await userEvent.type(box(), 'it is javascript, on a button click{Enter}')
  expect(await screen.findAllByRole('region', { name: 'Case card' })).toHaveLength(2)
  expect(sentMessages(1)).toHaveLength(3)
})

it('never sends again a message the guard turned away, and it uses up no turn', async () => {
  vi.mocked(investigateTurn)
    .mockResolvedValueOnce({ reply: "This doesn't look like a programming bug.", proposal: null, token: null, turns: 1, turnsLeft: 2, guard: 'off_topic' })
    .mockResolvedValueOnce(proposed())
  renderChat()
  await userEvent.type(box(), 'best pizza in town?{Enter}')
  expect(await within(log()).findByText("This doesn't look like a programming bug.")).toBeInTheDocument()
  expect(screen.getByText('0 of 3 messages')).toBeInTheDocument()
  await userEvent.type(box(), 'my loop skips one{Enter}')
  await screen.findByRole('region', { name: 'Case card' })
  expect(sentMessages(1)).toEqual([{ role: 'user', content: 'my loop skips one' }])
})

it('stops at the last message and offers to start over', async () => {
  vi.mocked(investigateTurn).mockResolvedValueOnce(question('Which language?')).mockResolvedValueOnce(question('Can you paste the loop?', 2)).mockRejectedValueOnce(new Error('Something went wrong talking to the AI. Please try again.'))
  renderChat()
  await userEvent.type(box(), 'it skips one{Enter}')
  await within(log()).findByText('Which language?')
  await userEvent.type(box(), 'python{Enter}')
  await within(log()).findByText('Can you paste the loop?')
  await userEvent.type(box(), 'for i in range(n - 1){Enter}')
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong talking to the AI.')
  expect(screen.getByText('That was the last message of this investigation. Start over to try again.')).toBeInTheDocument()
  expect(box()).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Start over' }))
  expect(box()).toBeEnabled()
  expect(within(log()).queryByText('Which language?')).not.toBeInTheDocument()
})

it('speaks Portuguese', async () => {
  renderChat({}, 'pt-BR')
  expect(screen.getByRole('textbox', { name: 'Descreva o bug' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Colar o erro' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Meu for pula o último item' })).toBeInTheDocument()
})

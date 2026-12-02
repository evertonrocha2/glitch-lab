import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { AuthError, analyzeError, createCaseFromChat, createNote, investigateTurn, listCases, listNotes, startChallenge } from '../../lib/api.js'
import { saveDraft } from '../../lib/draft.js'
import { exportBoardImage, exportBoardPdf } from '../../lib/export-board.js'
import { makeCase } from '../../test/fixtures.js'
import { currentLocation, renderAt } from '../../test/render.jsx'

vi.mock('../../lib/api.js', () => ({
  AuthError: class AuthError extends Error {},
  analyzeError: vi.fn(),
  investigateTurn: vi.fn(),
  createCaseFromChat: vi.fn(),
  listCases: vi.fn(),
  getBoardLayout: vi.fn().mockResolvedValue(null),
  saveBoardLayout: vi.fn().mockResolvedValue(null),
  startChallenge: vi.fn(),
  listNotes: vi.fn(),
  createNote: vi.fn(),
  getProgress: vi.fn().mockResolvedValue(null),
  addStudyTime: vi.fn(),
}))

// The image and PDF need a real browser to draw; jsdom only checks they are asked for.
vi.mock('../../lib/export-board.js', async (importOriginal) => ({
  ...(await importOriginal()),
  exportBoardImage: vi.fn(),
  exportBoardPdf: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(listCases).mockReset().mockResolvedValue([])
  vi.mocked(analyzeError).mockReset()
  vi.mocked(investigateTurn).mockReset()
  vi.mocked(createCaseFromChat).mockReset()
  vi.mocked(startChallenge).mockReset()
  vi.mocked(listNotes).mockReset().mockResolvedValue([])
  vi.mocked(createNote).mockReset()
  vi.mocked(exportBoardImage).mockReset().mockResolvedValue()
  vi.mocked(exportBoardPdf).mockReset().mockResolvedValue()
})

const newColumn = () => screen.getByRole('region', { name: 'New' })

// The investigation chat: say what goes wrong and send it.
async function tellBug(text) {
  await userEvent.type(await screen.findByRole('textbox', { name: 'Describe the bug' }), text)
  await userEvent.click(screen.getByRole('button', { name: 'Send' }))
}

const PROPOSAL = {
  title: 'Loop skips the last item',
  concept: 'off-by-one',
  language: 'python',
  context: 'sum the prices in a list',
  error: '',
  summary: 'The loop stops one item early.',
  cause: 'range leaves its end out.',
}
const proposed = { reply: 'Got it, an off-by-one.', proposal: PROPOSAL, token: 'signed-card', turns: 1, turnsLeft: 2 }

it('shows a skeleton of the board while my cases load', async () => {
  let resolve
  vi.mocked(listCases).mockReturnValue(new Promise((done) => (resolve = done)))
  renderAt('/board', { user: 'alice' })
  expect(await screen.findByRole('status', { name: 'Loading your cases...' })).toHaveAttribute('aria-busy', 'true')
  // The columns are only drawn, not real yet: no regions, no "nothing here" hints.
  expect(screen.queryByRole('region', { name: 'New' })).not.toBeInTheDocument()

  resolve([makeCase({ status: 'training', passedCount: 1 })])
  expect(await screen.findByText('1/2 challenges')).toBeInTheDocument()
  expect(screen.queryByRole('status', { name: 'Loading your cases...' })).not.toBeInTheDocument()
})

it('loads my cases', async () => {
  vi.mocked(listCases).mockResolvedValue([makeCase({ status: 'training', passedCount: 1 })])
  renderAt('/board', { user: 'alice' })
  expect(await screen.findByText('1/2 challenges')).toBeInTheDocument()
  expect(listCases).toHaveBeenCalledWith('token-alice')
})

it('folds the investigation chat behind New investigation once I have cases', async () => {
  vi.mocked(listCases).mockResolvedValue([makeCase()])
  renderAt('/board', { user: 'alice' })
  await userEvent.click(await screen.findByRole('button', { name: 'New investigation' }))
  expect(screen.getByRole('textbox', { name: 'Describe the bug' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Hide the chat' })).toHaveAttribute('aria-expanded', 'true')
})

it('Train this opens the gym', async () => {
  vi.mocked(listCases).mockResolvedValue([makeCase()])
  vi.mocked(startChallenge).mockResolvedValue({ id: 'ch9' })
  renderAt('/board', { user: 'alice' })
  await userEvent.click(await screen.findByRole('button', { name: /TypeError/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Train this' }))
  await waitFor(() => expect(currentLocation()).toBe('/gym/ch9'))
  expect(startChallenge).toHaveBeenCalledWith('c1', 'token-alice')
})

it('Train this cannot be clicked twice', async () => {
  vi.mocked(listCases).mockResolvedValue([makeCase()])
  vi.mocked(startChallenge).mockReturnValue(new Promise(() => {}))
  renderAt('/board', { user: 'alice' })
  await userEvent.click(await screen.findByRole('button', { name: /TypeError/ }))
  const train = screen.getByRole('button', { name: 'Train this' })
  await userEvent.click(train)
  await userEvent.click(train)
  expect(await screen.findByRole('button', { name: 'Preparing your challenge...' })).toBeDisabled()
  expect(startChallenge).toHaveBeenCalledTimes(1)
})

it('says the board is empty at first, with the investigation chat open', async () => {
  renderAt('/board', { user: 'alice' })
  expect(await screen.findByText('No cases yet. Tell me about your first bug above.')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Describe the bug' })).toBeInTheDocument()
})

it('turns a bug told in my own words into a card in New, and opens it', async () => {
  const made = makeCase({ id: 'fresh', error: '', title: PROPOSAL.title, context: PROPOSAL.context, concept: 'off-by-one', language: 'python' })
  vi.mocked(investigateTurn).mockResolvedValue(proposed)
  vi.mocked(createCaseFromChat).mockResolvedValue(made)
  renderAt('/board', { user: 'alice' })
  await tellBug('my for skips the last item')
  expect(investigateTurn).toHaveBeenCalledWith({ messages: [{ role: 'user', content: 'my for skips the last item' }] }, 'token-alice')

  const card = await screen.findByRole('region', { name: 'Case card' })
  expect(within(card).getByText('Loop skips the last item')).toBeInTheDocument()
  expect(within(card).getByText('Off by one')).toBeInTheDocument()
  // Nothing goes on the board until I confirm.
  expect(createCaseFromChat).not.toHaveBeenCalled()

  await userEvent.click(within(card).getByRole('button', { name: 'Add to board' }))
  expect(createCaseFromChat).toHaveBeenCalledWith('signed-card', 'token-alice')
  const drawer = await screen.findByRole('dialog')
  expect(within(drawer).getByRole('heading', { name: 'Loop skips the last item' })).toBeInTheDocument()
  expect(within(newColumn()).getByText('01')).toBeInTheDocument()
})

it('investigates the draft from the landing right away', async () => {
  vi.mocked(analyzeError).mockResolvedValue(makeCase())
  saveDraft({ error: 'ReferenceError: y is not defined', code: 'print(y)' })
  renderAt('/board', { user: 'alice' })
  await waitFor(() =>
    expect(analyzeError).toHaveBeenCalledWith({ error: 'ReferenceError: y is not defined', code: 'print(y)' }, 'token-alice'),
  )
})

it('shows the message when the AI fails, and tries again', async () => {
  vi.mocked(investigateTurn).mockRejectedValueOnce(new Error('The AI is busy right now. Try again in a minute.')).mockResolvedValueOnce(proposed)
  renderAt('/board', { user: 'alice' })
  await tellBug('dá undefined quando clico')
  expect(await screen.findByRole('alert')).toHaveTextContent('The AI is busy right now. Try again in a minute.')
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('region', { name: 'Case card' })).toBeInTheDocument()
  expect(investigateTurn).toHaveBeenCalledTimes(2)
})

it('sends me to login when my session expired, keeping the chat', async () => {
  vi.mocked(investigateTurn).mockRejectedValue(new AuthError('Sign in to continue.'))
  renderAt('/board', { user: 'alice' })
  await tellBug('my loop skips one')
  await waitFor(() => expect(currentLocation()).toBe('/login?next=%2Fboard'))
  expect(JSON.parse(sessionStorage.getItem('gd:investigate:alice'))).toMatchObject([{ role: 'user', content: 'my loop skips one' }])
})

it('cannot send twice while the investigator is answering', async () => {
  vi.mocked(investigateTurn).mockReturnValue(new Promise(() => {}))
  renderAt('/board', { user: 'alice' })
  await tellBug('my loop skips one')
  expect(await screen.findByText('Looking into it')).toBeInTheDocument()
  await userEvent.type(screen.getByRole('textbox', { name: 'Describe the bug' }), 'again{Enter}')
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  expect(investigateTurn).toHaveBeenCalledTimes(1)
})

it('opens the case a note linked to', async () => {
  const item = makeCase()
  vi.mocked(listCases).mockResolvedValue([item])
  renderAt(`/board?case=${item.id}`, { user: 'alice' })
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
  await waitFor(() => expect(currentLocation()).toBe('/board'))
})

it('lists the notes that mention a case and starts a new one', async () => {
  const item = makeCase()
  vi.mocked(listCases).mockResolvedValue([item])
  vi.mocked(listNotes).mockResolvedValue([
    { id: 'n1', title: 'Why undefined', blocks: [{ id: 'b', type: 'case', caseId: item.id }], updatedAt: item.createdAt },
    { id: 'n2', title: 'Unrelated', blocks: [], updatedAt: item.createdAt },
  ])
  vi.mocked(createNote).mockResolvedValue({ id: 'n3', title: 'Notes on TypeError', blocks: [], updatedAt: item.createdAt })
  renderAt('/board', { user: 'alice' })
  await userEvent.click(await screen.findByRole('button', { name: /TypeError/ }))
  const drawer = screen.getByRole('dialog')
  expect(await within(drawer).findByRole('link', { name: 'Why undefined' })).toHaveAttribute('href', '/notes/n1')
  expect(within(drawer).queryByRole('link', { name: 'Unrelated' })).toBeNull()

  await userEvent.click(within(drawer).getByRole('button', { name: 'Write a note about this' }))
  await waitFor(() => expect(currentLocation()).toBe('/notes/n3'))
  const [fields, token] = vi.mocked(createNote).mock.lastCall
  expect(token).toBe('token-alice')
  expect(fields.title).toBe('Notes on TypeError')
  expect(fields.blocks[0]).toMatchObject({ type: 'case', caseId: item.id })
})

it('exports the board as a Markdown file', async () => {
  let blob
  const keep = (value) => {
    blob = value
    return 'blob:x'
  }
  // jsdom has no object URLs: add them for this test only, then take them away again.
  URL.createObjectURL = vi.fn(keep)
  URL.revokeObjectURL = vi.fn()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  vi.mocked(listCases).mockResolvedValue([makeCase()])
  renderAt('/board', { user: 'alice' })
  await userEvent.click(await screen.findByRole('button', { name: 'Export' }))
  await userEvent.click(screen.getByRole('menuitem', { name: /Markdown/ }))
  expect(click).toHaveBeenCalled()
  expect(click.mock.contexts[0].download).toMatch(/^studyquest-board-\d{4}-\d{2}-\d{2}\.md$/)
  const text = await blob.text()
  expect(text).toContain('# StudyQuest board')
  expect(text).toContain('## New (1)')
  expect(exportBoardImage).not.toHaveBeenCalled()
  click.mockRestore()
  delete URL.createObjectURL
  delete URL.revokeObjectURL
})

it('exports the board as an image or a PDF', async () => {
  const item = makeCase()
  const note = { id: 'n1', title: 'Why undefined', blocks: [], updatedAt: item.createdAt }
  vi.mocked(listCases).mockResolvedValue([item])
  vi.mocked(listNotes).mockResolvedValue([note])
  renderAt('/board', { user: 'alice' })
  // Wait for the notes too, so the export carries them.
  await screen.findByRole('button', { name: /TypeError/ })
  await waitFor(() => expect(listNotes).toHaveBeenCalled())

  await userEvent.click(screen.getByRole('button', { name: 'Export' }))
  await userEvent.click(screen.getByRole('menuitem', { name: /Image/ }))
  expect(exportBoardImage).toHaveBeenCalledWith(expect.objectContaining({ cases: [item], notes: [note] }))
  expect(exportBoardPdf).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Export' }))
  await userEvent.click(screen.getByRole('menuitem', { name: /PDF/ }))
  expect(exportBoardPdf).toHaveBeenCalledWith(expect.objectContaining({ cases: [item], notes: [note] }))
  expect(exportBoardImage).toHaveBeenCalledTimes(1)
})

it('says so when a board file could not be made', async () => {
  vi.mocked(exportBoardPdf).mockRejectedValue(new Error('canvas tainted'))
  vi.mocked(listCases).mockResolvedValue([makeCase()])
  renderAt('/board', { user: 'alice' })
  await userEvent.click(await screen.findByRole('button', { name: 'Export' }))
  await userEvent.click(screen.getByRole('menuitem', { name: /PDF/ }))
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't make the PDF. Try again.")
})

it('speaks Portuguese: board, stats, card and drawer', async () => {
  vi.mocked(listCases).mockResolvedValue([makeCase({ status: 'training', passedCount: 1 })])
  renderAt('/board', { user: 'alice', locale: 'pt-BR' })
  expect(await screen.findByRole('heading', { level: 1, name: 'Seu board de casos' })).toBeInTheDocument()
  expect(screen.getByText('1/2 desafios')).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Treinando' })).toHaveTextContent('Praticando no gym')
  const stats = screen.getByRole('list', { name: 'Resumo do board' })
  expect(within(stats).getByText('Ponto fraco')).toBeInTheDocument()
  expect(within(stats).getByText('1 caso aberto desse tipo')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: /1 de 2 desafios concluídos/ }))
  const drawer = screen.getByRole('dialog')
  expect(within(drawer).getByText('O que aconteceu')).toBeInTheDocument()
  expect(within(drawer).getByText(/^· Aberto (há|ontem|anteontem|em )/i)).toBeInTheDocument()
  await userEvent.click(within(drawer).getByRole('button', { name: 'Mostrar a correção' }))
  expect(within(drawer).getByRole('button', { name: 'Esconder a correção' })).toBeInTheDocument()
  expect(within(drawer).getByRole('button', { name: 'Treinar' })).toBeInTheDocument()
  expect(within(drawer).getByRole('button', { name: 'Escrever uma nota sobre isso' })).toBeInTheDocument()
})

it('hands the reader language to the board export', async () => {
  vi.mocked(exportBoardPdf).mockRejectedValue(new Error('canvas tainted'))
  vi.mocked(listCases).mockResolvedValue([makeCase()])
  renderAt('/board', { user: 'alice', locale: 'pt-BR' })
  await userEvent.click(await screen.findByRole('button', { name: /Export|Exportar/ }))
  await userEvent.click(screen.getByRole('menuitem', { name: /PDF/ }))
  expect(exportBoardPdf).toHaveBeenCalledWith(expect.objectContaining({ locale: 'pt-BR' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para gerar o PDF. Tente de novo.')
})

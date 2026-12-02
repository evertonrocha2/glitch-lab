import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { getDuel, getDuelLobby, getProgress, sendDuel } from '../../lib/api.js'
import { nudgeDuel } from '../../lib/realtime/index.js'
import { currentLocation, renderAt } from '../../test/render.jsx'

vi.mock('../../lib/api.js', () => ({
  AuthError: class AuthError extends Error {},
  getDuelLobby: vi.fn(),
  getDuel: vi.fn(),
  sendDuel: vi.fn(),
  getProgress: vi.fn().mockResolvedValue(null),
  addStudyTime: vi.fn(),
}))
vi.mock('../../lib/realtime/index.js', () => ({
  nudgeDuel: vi.fn(),
  joinDuel: vi.fn((_id, { onStatus }) => {
    onStatus('off')
    return { nudge: vi.fn(), setSeat: vi.fn(), leave: vi.fn() }
  }),
}))

const LOBBY = (fields = {}) => ({
  rating: { rating: 1016, games: 3, wins: 2, losses: 1, draws: 0 },
  recent: [
    {
      id: 'd1',
      kind: 'bot',
      finishedAt: '2026-10-22T15:00:00.000Z',
      outcome: 'win',
      you: 820,
      them: 410,
      rated: false,
      ratingAfter: null,
      opponent: { name: 'Glitch Bot', handle: null, avatar: null, bot: true },
    },
    {
      id: 'd2',
      kind: 'private',
      finishedAt: '2026-10-22T14:00:00.000Z',
      outcome: 'loss',
      you: 300,
      them: 500,
      rated: true,
      ratingAfter: 984,
      opponent: { name: 'Anonymous player', handle: null, avatar: null, bot: false },
    },
  ],
  leaderboard: [
    { rank: 1, name: 'Ada', handle: 'ada', avatar: { seed: 'ada', color: 'violet' }, rating: 1100, games: 5, wins: 4, isYou: false },
    { rank: 2, name: 'Anonymous player', handle: null, avatar: null, rating: 1016, games: 3, wins: 1, isYou: true },
  ],
  active: null,
  isDemo: false,
  picks: { languages: [], concepts: [] },
  ...fields,
})

const ANY = { picks: { languages: [], concepts: [] } }
const WAITING = { id: 'q1', code: 'QQQ234', kind: 'queue', status: 'waiting', now: new Date().toISOString(), roundCount: 5, you: 0, players: [{ name: 'Anonymous player', handle: null, avatar: null, bot: false, you: true }], rematchId: null, joinable: false, createdAt: new Date().toISOString() }

beforeEach(() => {
  vi.mocked(getDuelLobby).mockReset().mockResolvedValue(LOBBY())
  vi.mocked(getDuel).mockReset().mockResolvedValue(WAITING)
  vi.mocked(sendDuel).mockReset().mockResolvedValue({ duel: WAITING })
  vi.mocked(getProgress).mockClear()
  vi.mocked(nudgeDuel).mockClear()
})

it('shows the ways to play, the tab rule, my rating, recent duels and the leaderboard', async () => {
  renderAt('/duel', { user: 'alice' })
  expect(screen.getByRole('heading', { level: 1, name: 'Duel' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Duel' })).toHaveAttribute('aria-current', 'page')
  for (const name of ['Quick match', 'Create a private duel', 'Play the Glitch Bot']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
  expect(screen.getByText('Stay on this tab. Leaving it (another tab or app) while a round is open costs you that round.')).toBeInTheDocument()

  expect((await screen.findByRole('heading', { name: 'Your rating' })).parentElement).toHaveTextContent('Your rating1016')
  expect(screen.getByText('2 W · 0 D · 1 L')).toBeInTheDocument()
  const recent = screen.getByRole('region', { name: 'Recent duels' })
  const rows = within(recent).getAllByRole('link')
  expect(rows[0]).toHaveAttribute('href', '/duel/d1')
  expect(rows[0]).toHaveTextContent('vs Glitch Bot')
  expect(rows[0]).toHaveTextContent('Win')
  expect(rows[0]).toHaveTextContent('820 - 410')
  expect(rows[1]).toHaveTextContent('vs Anonymous player')
  expect(rows[1]).toHaveTextContent('984')

  const board = screen.getByRole('list', { name: 'Leaderboard' })
  const entries = within(board).getAllByRole('listitem')
  expect(within(entries[0]).getByRole('link', { name: 'Ada' })).toHaveAttribute('href', '/u/ada')
  expect(entries[1]).toHaveTextContent('You')
  expect(entries[1]).toHaveTextContent('1 win')
  expect(getDuelLobby).toHaveBeenCalledWith('token-alice')
})

it('starts a quick match and opens the waiting room', async () => {
  renderAt('/duel', { user: 'alice' })
  await userEvent.click(screen.getByRole('button', { name: 'Quick match' }))
  expect(sendDuel).toHaveBeenCalledWith('queue', ANY, 'token-alice')
  await waitFor(() => expect(currentLocation()).toBe('/duel/q1'))
  expect(await screen.findByRole('heading', { name: 'Looking for an opponent' })).toBeInTheDocument()
  // Nobody to tell: my own room is still waiting.
  expect(nudgeDuel).not.toHaveBeenCalled()
})

it('tells the waiting player at once when a quick match pairs us up', async () => {
  vi.mocked(sendDuel).mockResolvedValue({ duel: { ...WAITING, status: 'active', version: 3 } })
  renderAt('/duel', { user: 'alice' })
  await userEvent.click(screen.getByRole('button', { name: 'Quick match' }))
  await waitFor(() => expect(currentLocation()).toBe('/duel/q1'))
  expect(nudgeDuel).toHaveBeenCalledWith('q1', 3)
})

it('creates a private duel or plays the bot', async () => {
  renderAt('/duel', { user: 'alice' })
  await userEvent.click(screen.getByRole('button', { name: 'Create a private duel' }))
  expect(sendDuel).toHaveBeenCalledWith('create', ANY, 'token-alice')
  await waitFor(() => expect(currentLocation()).toBe('/duel/q1'))
})

it("starts from last time's picks, and sends what I pick with the duel", async () => {
  vi.mocked(getDuelLobby).mockResolvedValue(LOBBY({ picks: { languages: ['javascript'], concepts: [] } }))
  renderAt('/duel', { user: 'alice' })
  const picker = screen.getByRole('region', { name: 'What the duel is about' })
  const languages = within(picker).getByRole('group', { name: 'Languages' })
  await waitFor(() => expect(within(languages).getByRole('button', { name: 'JavaScript' })).toHaveAttribute('aria-pressed', 'true'))
  const types = within(picker).getByRole('group', { name: 'Bug types' })
  expect(within(types).getByRole('button', { name: 'Any' })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(within(types).getByRole('button', { name: 'Off by one' }))
  expect(within(types).getByRole('button', { name: 'Any' })).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(screen.getByRole('button', { name: 'Play the Glitch Bot' }))
  expect(sendDuel).toHaveBeenCalledWith('bot', { picks: { languages: ['javascript'], concepts: ['off-by-one'] } }, 'token-alice')
})

it('clears a list with Any', async () => {
  renderAt('/duel', { user: 'alice' })
  const languages = await screen.findByRole('group', { name: 'Languages' })
  await userEvent.click(within(languages).getByRole('button', { name: 'Python' }))
  await userEvent.click(within(languages).getByRole('button', { name: 'Any' }))
  await userEvent.click(screen.getByRole('button', { name: 'Quick match' }))
  expect(sendDuel).toHaveBeenCalledWith('queue', ANY, 'token-alice')
})

it('joins with a code, in capitals, and shows what went wrong', async () => {
  vi.mocked(sendDuel).mockRejectedValueOnce(new Error('No duel has that code.'))
  renderAt('/duel', { user: 'alice' })
  const box = screen.getByRole('textbox', { name: 'Duel code' })
  const join = screen.getByRole('button', { name: 'Join' })
  expect(join).toBeDisabled()
  await userEvent.type(box, 'abc2345')
  expect(box).toHaveValue('ABC234')
  await userEvent.click(join)
  expect(sendDuel).toHaveBeenCalledWith('join', { code: 'ABC234' }, 'token-alice')
  expect(await screen.findByRole('alert')).toHaveTextContent('No duel has that code.')
  vi.mocked(sendDuel).mockResolvedValueOnce({ duel: { ...WAITING, kind: 'private', status: 'active', version: 1 } })
  await userEvent.click(join)
  await waitFor(() => expect(currentLocation()).toBe('/duel/q1'))
  expect(nudgeDuel).toHaveBeenCalledWith('q1', 1)
})

it('links back to a duel in progress and explains demo ratings', async () => {
  vi.mocked(getDuelLobby).mockResolvedValue(LOBBY({ active: { id: 'live1', kind: 'queue' }, isDemo: true, leaderboard: [], recent: [] }))
  renderAt('/duel', { user: 'alice' })
  expect(await screen.findByRole('link', { name: 'Go back to it' })).toHaveAttribute('href', '/duel/live1')
  expect(screen.getByText('Demo accounts play for fun: your rating and the leaderboard stay the same.')).toBeInTheDocument()
  expect(screen.getByText('No duels yet. Start one!')).toBeInTheDocument()
  expect(screen.getByText('Nobody is ranked yet. Win a duel against a person to be the first.')).toBeInTheDocument()
})

it('speaks Brazilian Portuguese', async () => {
  renderAt('/duel', { user: 'alice', locale: 'pt-BR' })
  expect(screen.getByRole('heading', { level: 1, name: 'Duelo' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Partida rápida' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Jogar contra o Glitch Bot' })).toBeInTheDocument()
  expect(screen.getByText('Fique nesta aba. Sair dela (outra aba ou app) com uma rodada aberta faz você perder essa rodada.')).toBeInTheDocument()
  expect(await screen.findByText('Seu rating')).toBeInTheDocument()
  expect(screen.getByText('2 V · 0 E · 1 D')).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Duelos recentes' })).toHaveTextContent('Contra Jogador anônimo')
  expect(screen.getByRole('list', { name: 'Ranking' })).toHaveTextContent('1 vitória')
  expect(screen.getByRole('region', { name: 'Sobre o que é o duelo' })).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Tipos de bug' })).toBeInTheDocument()
})

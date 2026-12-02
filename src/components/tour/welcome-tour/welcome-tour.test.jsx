import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getMyProfile, markTourSeen } from '../../../lib/api.js'
import { AuthProvider } from '../../../lib/auth/auth-provider.jsx'
import { I18nProvider } from '../../../lib/i18n/I18nProvider.jsx'
import { forgetMyProfiles } from '../../../lib/profile/my-profile.js'
import { closeTour, openTour } from '../../../lib/tour/tour.js'
import WelcomeTour, { TOUR_STEPS } from './welcome-tour.jsx'

vi.mock('../../../lib/api.js', () => ({
  AuthError: class extends Error {},
  getMyProfile: vi.fn(),
  markTourSeen: vi.fn(),
}))

const PROFILE = { profile: { handle: null }, earnedBadges: [], progress: { level: 1 } }

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>
}

function renderTour({ tourSeen = false, locale = 'en', user = 'alice' } = {}) {
  getMyProfile.mockResolvedValue(tourSeen === 'missing' ? PROFILE : { ...PROFILE, tourSeen })
  localStorage.setItem('gd:session', JSON.stringify({ token: `token-${user}`, user: { id: user, email: `${user}@test.dev`, isDemo: false } }))
  return render(
    <I18nProvider locale={locale}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/progress']}>
          <button type="button" onClick={openTour}>
            Replay
          </button>
          <WelcomeTour />
          <Where />
        </MemoryRouter>
      </AuthProvider>
    </I18nProvider>,
  )
}

beforeEach(() => {
  forgetMyProfiles()
  closeTour()
  markTourSeen.mockReset().mockResolvedValue({ tourSeen: true })
  getMyProfile.mockReset()
})
afterEach(() => act(() => closeTour()))

const dialog = () => screen.findByRole('dialog', { name: 'Welcome to StudyQuest' })

it('opens on the first sign in, on the first step', async () => {
  renderTour()
  const tour = await dialog()
  expect(tour).toHaveAttribute('aria-modal', 'true')
  expect(within(tour).getByText('1 of 6')).toBeInTheDocument()
  expect(within(tour).queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()
  expect(within(tour).getByRole('button', { name: 'Next' })).toHaveFocus()
})

it('stays closed once the account has seen it, or when the server does not say', async () => {
  const { unmount } = renderTour({ tourSeen: true })
  await waitFor(() => expect(getMyProfile).toHaveBeenCalled())
  await act(async () => {})
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  unmount()
  forgetMyProfiles()
  renderTour({ tourSeen: 'missing' })
  await act(async () => {})
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('stays closed when this browser already saw it, even if the server forgot', async () => {
  localStorage.setItem('sq:tour-seen:alice', '1')
  renderTour()
  await waitFor(() => expect(getMyProfile).toHaveBeenCalled())
  await act(async () => {})
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('walks every step with Next and Back, and finishing marks it seen', async () => {
  const user = userEvent.setup()
  renderTour()
  const tour = await dialog()
  await user.click(within(tour).getByRole('button', { name: 'Next' }))
  expect(screen.getByRole('dialog', { name: 'Your case board' })).toBeInTheDocument()
  expect(screen.getByText('2 of 6')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByRole('dialog', { name: 'Welcome to StudyQuest' })).toBeInTheDocument()

  for (let step = 1; step < TOUR_STEPS.length; step += 1) await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByRole('dialog', { name: 'Glitch World' })).toBeInTheDocument()
  expect(screen.getByText('6 of 6')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: "Let's go" }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(markTourSeen).toHaveBeenCalledWith('token-alice')
  expect(localStorage.getItem('sq:tour-seen:alice')).toBe('1')
})

it('skips with the button or Escape, and does not open again on its own', async () => {
  const user = userEvent.setup()
  const { unmount } = renderTour()
  await dialog()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(markTourSeen).toHaveBeenCalledTimes(1)
  unmount()

  // Back on the same visit: the profile cache already says seen.
  renderTour()
  await act(async () => {})
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('skips with the Skip button too', async () => {
  const user = userEvent.setup()
  renderTour()
  await user.click(within(await dialog()).getByRole('button', { name: 'Skip' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(markTourSeen).toHaveBeenCalledTimes(1)
})

it('opens again from the replay button without asking the server twice', async () => {
  const user = userEvent.setup()
  renderTour({ tourSeen: true })
  await waitFor(() => expect(getMyProfile).toHaveBeenCalled())
  const replay = screen.getByRole('button', { name: 'Replay' })
  await user.click(replay)
  const tour = await dialog()
  await user.click(within(tour).getByRole('button', { name: 'Skip' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(markTourSeen).not.toHaveBeenCalled()
  // Focus goes back to the button that opened it.
  expect(replay).toHaveFocus()
})

it('moves with the arrow keys and keeps Tab inside the window', async () => {
  const user = userEvent.setup()
  renderTour()
  await dialog()
  await user.keyboard('{ArrowRight}')
  expect(screen.getByRole('dialog', { name: 'Your case board' })).toBeInTheDocument()
  await user.keyboard('{ArrowRight}{ArrowLeft}')
  expect(screen.getByRole('dialog', { name: 'Your case board' })).toBeInTheDocument()
  await user.keyboard('{ArrowLeft}{ArrowLeft}')
  expect(screen.getByRole('dialog', { name: 'Welcome to StudyQuest' })).toBeInTheDocument()

  await user.keyboard('{ArrowRight}')
  const tour = screen.getByRole('dialog')
  const inside = within(tour).getAllByRole('button')
  expect(inside.map((button) => button.textContent)).toEqual(['Skip', 'Open the board', 'Back', 'Next'])
  inside.at(-1).focus()
  await user.tab()
  expect(inside[0]).toHaveFocus()
  await user.tab({ shift: true })
  expect(inside.at(-1)).toHaveFocus()
  for (let press = 0; press < 6; press += 1) {
    await user.tab()
    expect(tour.contains(document.activeElement)).toBe(true)
  }
})

it('goes to the page of a step and closes', async () => {
  const user = userEvent.setup()
  renderTour()
  await user.click(within(await dialog()).getByRole('button', { name: 'Next' }))
  await user.click(screen.getByRole('button', { name: 'Open the board' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByTestId('where')).toHaveTextContent('/board')
  expect(markTourSeen).toHaveBeenCalledTimes(1)
})

it('lights up the sidebar links of a step when they are on screen', async () => {
  const user = userEvent.setup()
  const link = document.createElement('a')
  link.dataset.nav = '/board'
  link.getBoundingClientRect = () => ({ top: 100, left: 10, right: 190, bottom: 136, width: 180, height: 36 })
  document.body.append(link)
  try {
    renderTour()
    await dialog()
    expect(screen.queryByTestId('tour-spotlight')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByTestId('tour-spotlight')).toHaveStyle({ top: '96px', left: '6px', width: '188px', height: '44px' })
  } finally {
    link.remove()
  }
})

it('speaks Brazilian Portuguese, all the way through', async () => {
  const user = userEvent.setup()
  renderTour({ locale: 'pt-BR' })
  const tour = await screen.findByRole('dialog', { name: 'Boas-vindas ao StudyQuest' })
  expect(within(tour).getByText('1 de 6')).toBeInTheDocument()
  expect(within(tour).getByRole('button', { name: 'Pular' })).toBeInTheDocument()
  const titles = [tour.querySelector('h2').textContent]
  for (let step = 1; step < TOUR_STEPS.length; step += 1) {
    await user.click(screen.getByRole('button', { name: 'Próximo' }))
    const current = screen.getByRole('dialog')
    titles.push(current.querySelector('h2').textContent)
    expect(current.textContent).not.toMatch(/ENEM|—/)
  }
  expect(titles).toEqual(['Boas-vindas ao StudyQuest', 'Seu board de casos', 'Notas e trilha', 'Todo dia tem coisa nova', 'Arena e duelos', 'Glitch World'])
  expect(screen.getByRole('button', { name: 'Abrir o Glitch World' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Bora!' })).toBeInTheDocument()
})

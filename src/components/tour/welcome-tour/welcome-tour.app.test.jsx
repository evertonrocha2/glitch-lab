import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { getMyProfile, markTourSeen } from '../../../lib/api.js'
import { forgetMyProfiles } from '../../../lib/profile/my-profile.js'
import { closeTour } from '../../../lib/tour/tour.js'
import { renderAt } from '../../../test/render.jsx'

// The tour inside the real app shell: a signed-in page (the study page, light on data).
vi.mock('../../../lib/api.js', () => ({
  AuthError: class extends Error {},
  getProgress: vi.fn().mockResolvedValue(null),
  addStudyTime: vi.fn(),
  startStudySession: vi.fn(),
  stopStudySession: vi.fn(),
  listStudySessions: vi.fn().mockResolvedValue({ sessions: [], days: [] }),
  logStudySession: vi.fn(),
  updateStudySession: vi.fn(),
  deleteStudySession: vi.fn(),
  listCases: vi.fn().mockResolvedValue([]),
  getBoardLayout: vi.fn().mockResolvedValue(null),
  saveBoardLayout: vi.fn().mockResolvedValue(null),
  listNotes: vi.fn().mockResolvedValue([]),
  getMyProfile: vi.fn(),
  markTourSeen: vi.fn(),
}))

beforeEach(() => {
  forgetMyProfiles()
  closeTour()
  markTourSeen.mockReset().mockResolvedValue({ tourSeen: true })
  getMyProfile.mockReset().mockResolvedValue({ profile: { avatar: null }, earnedBadges: [], progress: null, tourSeen: false })
})

it('greets a new account over the app, and the sidebar opens it again', async () => {
  const user = userEvent.setup()
  renderAt('/study', { user: 'alice', locale: 'pt-BR' })
  const tour = await screen.findByRole('dialog', { name: 'Boas-vindas ao StudyQuest' })
  await user.click(within(tour).getByRole('button', { name: 'Pular' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(markTourSeen).toHaveBeenCalledWith('token-alice')

  await user.click(screen.getByRole('button', { name: 'Ver tutorial de novo' }))
  expect(await screen.findByRole('dialog', { name: 'Boas-vindas ao StudyQuest' })).toBeInTheDocument()
  // Every step that points at a page has its sidebar link.
  for (const path of ['/board', '/notes', '/trail', '/daily', '/glitchdle', '/arena', '/duel', '/mundo']) {
    expect(document.querySelector(`[data-nav="${path}"]`)).not.toBeNull()
  }
})

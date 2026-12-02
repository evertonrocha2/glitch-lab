import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { renderAt } from '../../../test/render.jsx'

vi.mock('../../../lib/api.js', () => ({
  AuthError: class extends Error {},
  listCases: vi.fn().mockResolvedValue([]),
  listNotes: vi.fn().mockResolvedValue([]),
}))

it('shows every monster in the bestiary and opens the one you pick', async () => {
  renderAt('/')
  const list = screen.getByRole('list', { name: 'Monsters' })
  expect(within(list).getAllByRole('button')).toHaveLength(13)
  await userEvent.click(within(list).getByRole('button', { name: /Undefined Hydra/ }))
  expect(within(list).getByRole('button', { name: /Undefined Hydra/ })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('Cut one undefined and two more grow back. Check before you read.')).toBeInTheDocument()
})

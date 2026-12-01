import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { readLandingLook } from '../../../lib/landing-look.js'
import { renderAt } from '../../../test/render.jsx'

vi.mock('../../../lib/api.js', () => ({
  AuthError: class extends Error {},
  listCases: vi.fn().mockResolvedValue([]),
  listNotes: vi.fn().mockResolvedValue([]),
}))

afterEach(() => localStorage.clear())

const forge = () => screen.getByRole('heading', { name: 'Build your hero' }).closest('section')

it('names the hero on its plate as you type', async () => {
  renderAt('/')
  expect(within(forge()).getByText('Nameless hero')).toBeInTheDocument()
  await userEvent.type(within(forge()).getByLabelText("Hero's name"), 'Lia')
  expect(within(forge()).getByText('Lia')).toBeInTheDocument()
})

it('switches between the look and the gear, one rarity at a time', async () => {
  renderAt('/')
  expect(within(forge()).getByRole('radiogroup', { name: 'Skin' })).toBeInTheDocument()
  await userEvent.click(within(forge()).getByRole('tab', { name: 'Gear' }))
  expect(within(forge()).getByRole('tab', { name: 'Gear' })).toHaveAttribute('aria-selected', 'true')
  await userEvent.click(within(forge()).getByRole('radio', { name: 'Legendary' }))
  expect(within(forge()).getByRole('radio', { name: 'Legendary' })).toBeChecked()
  expect(within(forge()).getByRole('radio', { name: 'Epic' })).not.toBeChecked()
})

it('keeps the look for the game when you go sign up with it', async () => {
  renderAt('/')
  // The first skin swatch.
  await userEvent.click(within(within(forge()).getByRole('radiogroup', { name: 'Skin' })).getAllByRole('radio')[0])
  await userEvent.click(within(forge()).getByRole('link', { name: 'Play with this hero' }))
  expect(readLandingLook()).toMatchObject({ skin: 0 })
})

it('shows every monster in the bestiary and opens the one you pick', async () => {
  renderAt('/')
  const list = screen.getByRole('list', { name: 'Monsters' })
  expect(within(list).getAllByRole('button')).toHaveLength(13)
  await userEvent.click(within(list).getByRole('button', { name: /Undefined Hydra/ }))
  expect(within(list).getByRole('button', { name: /Undefined Hydra/ })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('Cut one undefined and two more grow back. Check before you read.')).toBeInTheDocument()
})

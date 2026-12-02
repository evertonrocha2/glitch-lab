import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { expect, it, vi } from 'vitest'
import { I18nProvider } from '../../../lib/i18n/I18nProvider.jsx'
import AppNav, { NAV_GROUPS, NAV_ITEMS } from './app-nav.jsx'

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>
}

function renderNav({ path = '/board', unread = 0, level = 3, onNavigate, locale = 'en' } = {}) {
  return render(
    <I18nProvider locale={locale}>
      <MemoryRouter initialEntries={[path]}>
        <AppNav level={level} unread={unread} onNavigate={onNavigate} />
        <Where />
      </MemoryRouter>
    </I18nProvider>,
  )
}

it('lists every page once, under its group', () => {
  renderNav()
  const nav = screen.getByRole('navigation', { name: 'Main' })
  expect(within(nav).getAllByRole('link')).toHaveLength(NAV_ITEMS.length)
  expect(within(nav).getAllByRole('list')).toHaveLength(NAV_GROUPS.length)
  for (const title of ['Study', 'Play', 'Community', 'You']) expect(within(nav).getByText(title)).toBeInTheDocument()
  expect(
    within(within(nav).getAllByRole('list')[0])
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Board', 'Daily', 'Glitchdle', 'Notes', 'Trail'])
  // ENEM is switched off (shared/features.js): no link to it.
  expect(within(nav).queryByRole('link', { name: 'ENEM' })).toBeNull()
})

it('writes the names as they are, in the reading font, not in mono capitals', () => {
  renderNav({ locale: 'pt-BR' })
  const link = screen.getByRole('link', { name: 'Notas' })
  expect(link.className).not.toMatch(/uppercase|font-mono/)
})

it('marks the page you are on, also inside a section', () => {
  renderNav({ path: '/notes/n1' })
  expect(screen.getByRole('link', { name: 'Notes' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Board' })).not.toHaveAttribute('aria-current')
})

it('shows the level next to Progress, and holds its place while it loads', () => {
  const { unmount } = renderNav()
  expect(screen.getByRole('link', { name: /Progress/ })).toHaveTextContent('Lv 3')
  expect(screen.getByRole('link', { name: /Progress/ })).toHaveAccessibleName('Progress (level 3)')
  unmount()
  renderNav({ level: null })
  expect(screen.getByRole('link', { name: 'Progress' })).toBeInTheDocument()
})

it('counts the unread conversations next to Messages', () => {
  renderNav({ unread: 12 })
  expect(screen.getByRole('link', { name: /Messages/ })).toHaveTextContent('9+')
  expect(screen.getByRole('link', { name: /Messages/ })).toHaveAccessibleName(/12 unread conversations/)
})

it('goes to the page and tells the shell a link was followed', async () => {
  const onNavigate = vi.fn()
  renderNav({ onNavigate })
  await userEvent.click(screen.getByRole('link', { name: 'Notes' }))
  expect(screen.getByTestId('where')).toHaveTextContent('/notes')
  expect(onNavigate).toHaveBeenCalledTimes(1)
})

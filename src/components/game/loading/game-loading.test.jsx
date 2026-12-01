import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { I18nProvider } from '../../../lib/i18n/I18nProvider.jsx'
import WorldPageSkeleton from '../../../pages/world-page/world-page-skeleton.jsx'
import { loadingLogoSvg, logoParts, logoRuns, LOGO_ROWS_DETAILED } from '../../ui/pixel-logo/logo-pixels.js'
import GameLoading from './game-loading.jsx'

const inPt = (ui) => render(<I18nProvider locale="pt-BR">{ui}</I18nProvider>)

it('is one status with the mark, the name and what is loading', () => {
  inPt(<GameLoading />)
  const status = screen.getByRole('status', { name: 'Carregando seu herói' })
  expect(status).toHaveAttribute('aria-busy', 'true')
  expect(status).toHaveTextContent('StudyQuest')
  expect(status.querySelector('svg.sq-load__logo .sq-load__rune')).not.toBeNull()
  expect(status.querySelector('canvas')).toBeNull()
})

// The page's loading screen and the game view's must be the same box, or the screen jumps between them.
it('is the very box the world page shows while it loads', () => {
  const page = inPt(<WorldPageSkeleton />)
  const pageHtml = page.container.innerHTML
  page.unmount()
  const game = inPt(<GameLoading label="Carregando o mundo" />)
  const strip = (html) => html.replace(/--sq-t:\s*-?\d+ms;?/g, '')
  expect(strip(game.container.innerHTML)).toBe(strip(pageHtml))
  expect(screen.getByRole('status', { name: 'Carregando o mundo' })).toBeInTheDocument()
})

it('draws the whole mark, split into the rune and the book', () => {
  const { rune, book } = logoParts()
  expect(rune.length + book.length).toBe(logoRuns(LOGO_ROWS_DETAILED).length)
  expect(rune.every((run) => run.y < 4)).toBe(true)
  const svg = loadingLogoSvg()
  expect(svg.match(/<rect /g)).toHaveLength(rune.length + book.length)
  expect(svg).toContain('class="sq-load__rune"')
})

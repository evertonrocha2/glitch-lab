import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { I18nProvider } from '../../../lib/i18n/I18nProvider.jsx'
import ArticleBody from './article-body.jsx'

const show = (body) => render(<I18nProvider locale="en"><ArticleBody body={body} /></I18nProvider>)

it('shows an article with its formatting', () => {
  const { container } = show('## Why\n\nIt is **bold**, *soft*, ~under~ and ~~gone~~, with `x`.\n\n> a quote\n\n- one\n- two\n\n1. first\n\n[docs](https://x.dev)')
  expect(screen.getByRole('heading', { level: 2, name: 'Why' })).toBeInTheDocument()
  expect(screen.getByText('bold').tagName).toBe('STRONG')
  expect(screen.getByText('soft').tagName).toBe('EM')
  expect(screen.getByText('under').tagName).toBe('U')
  expect(screen.getByText('gone').tagName).toBe('S')
  expect(screen.getByText('x').tagName).toBe('CODE')
  expect(container.querySelector('blockquote')).toHaveTextContent('a quote')
  expect(screen.getAllByRole('list')).toHaveLength(2)
  const link = screen.getByRole('link', { name: 'docs' })
  expect(link).toHaveAttribute('href', 'https://x.dev')
  expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
})

it('never puts HTML or script links from an article on the page', () => {
  const { container } = show('<img src=x onerror="alert(1)"> [click](javascript:alert(1))')
  expect(container.querySelector('img')).toBeNull()
  expect(screen.queryByRole('link')).toBeNull()
  expect(container).toHaveTextContent('<img src=x onerror="alert(1)"> click')
})

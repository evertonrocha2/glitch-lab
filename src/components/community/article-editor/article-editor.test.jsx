import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { I18nProvider } from '../../../lib/i18n/I18nProvider.jsx'
import { selectInEditor, typeInEditor } from '../../../test/lexical.js'
import ArticleEditor from './article-editor.jsx'

function show(props = {}) {
  const onChange = vi.fn()
  render(
    <I18nProvider locale={props.locale ?? 'en'}>
      <ArticleEditor id="body" label="Article" placeholder="Write here" onChange={onChange} {...props} />
    </I18nProvider>,
  )
  return { onChange, box: screen.getByRole('textbox', { name: 'Article' }), saved: () => onChange.mock.lastCall?.[0] }
}

it('opens an old article with its formatting, as Markdown', () => {
  const { box } = show({ initialMarkdown: '## Why\n\nIt is **bold** and `x`.\n\n- one\n- two\n\n```js\nlet a\n```' })
  expect(box.querySelector('h2')).toHaveTextContent('Why')
  expect(box.querySelector('strong')).toHaveTextContent('bold')
  expect(box.querySelectorAll('li')).toHaveLength(2)
  expect([...box.querySelectorAll('code')].at(-1)).toHaveTextContent('let a')
})

it('hands back Markdown as you write', async () => {
  const { box, saved } = show()
  await typeInEditor(box, 'Hello there')
  expect(saved()).toBe('Hello there')
})

it('formats selected text from the toolbar and says which marks are on', async () => {
  const { box, saved } = show({ initialMarkdown: 'make this loud' })
  await selectInEditor(box, 'this')
  const bold = screen.getByRole('button', { name: 'Bold' })
  expect(bold).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(bold)
  expect(saved()).toBe('make **this** loud')
  expect(bold).toHaveAttribute('aria-pressed', 'true')

  await userEvent.click(screen.getByRole('button', { name: 'Italic' }))
  await userEvent.click(screen.getByRole('button', { name: 'Underline' }))
  expect(saved()).toBe('make ***~this~*** loud')
  await userEvent.click(screen.getByRole('button', { name: 'Strikethrough' }))
  await userEvent.click(screen.getByRole('button', { name: 'Italic' }))
  expect(saved()).toBe('make **~~~this~~~** loud')
})

it('turns blocks into headings, quotes, lists and code, and back', async () => {
  const { box, saved } = show({ initialMarkdown: 'A line' })
  await selectInEditor(box, 'line')
  const heading = screen.getByRole('button', { name: 'Heading' })
  await userEvent.click(heading)
  expect(saved()).toBe('## A line')
  expect(heading).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(screen.getByRole('button', { name: 'Subheading' }))
  expect(saved()).toBe('### A line')
  await userEvent.click(screen.getByRole('button', { name: 'Quote' }))
  expect(saved()).toBe('> A line')
  await userEvent.click(screen.getByRole('button', { name: 'Quote' }))
  expect(saved()).toBe('A line')
  await userEvent.click(screen.getByRole('button', { name: 'Bulleted list' }))
  expect(saved()).toBe('- A line')
  await userEvent.click(screen.getByRole('button', { name: 'Numbered list' }))
  expect(saved()).toBe('1. A line')
  await userEvent.click(screen.getByRole('button', { name: 'Numbered list' }))
  expect(saved()).toBe('A line')
  await userEvent.click(screen.getByRole('button', { name: 'Code block' }))
  expect(saved()).toBe('```\nA line\n```')
})

it('makes formatting from Markdown typed on the fly', async () => {
  const { box, saved } = show()
  await typeInEditor(box, '## Title')
  expect(box.querySelector('h2')).toHaveTextContent('Title')
  await typeInEditor(box, '\n- item')
  expect(box.querySelector('li')).toHaveTextContent('item')
  await typeInEditor(box, '\n\nSome **bold**')
  expect(box.querySelector('strong')).toHaveTextContent('bold')
  expect(saved()).toBe('## Title\n\n- item\n\nSome **bold**')
})

it('adds, checks and removes a link', async () => {
  const { box, saved } = show({ initialMarkdown: 'read the docs now' })
  await selectInEditor(box, 'docs')
  await userEvent.click(screen.getByRole('button', { name: 'Link' }))
  const address = screen.getByRole('textbox', { name: 'Link address' })
  expect(address).toHaveFocus()

  await userEvent.type(address, 'javascript:alert(1){Enter}')
  expect(screen.getByText(/Use a web address/)).toBeInTheDocument()
  expect(address).toHaveAttribute('aria-invalid', 'true')

  await userEvent.clear(address)
  await userEvent.type(address, 'example.com/guide{Enter}')
  expect(saved()).toBe('read the [docs](https://example.com/guide) now')
  expect(screen.queryByRole('textbox', { name: 'Link address' })).toBeNull()

  await selectInEditor(box, 'docs')
  expect(screen.getByRole('button', { name: 'Link' })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(screen.getByRole('button', { name: 'Link' }))
  expect(screen.getByRole('textbox', { name: 'Link address' })).toHaveValue('https://example.com/guide')
  await userEvent.click(screen.getByRole('button', { name: 'Remove link' }))
  expect(saved()).toBe('read the docs now')
})

it('is one tab stop, with arrow keys between the buttons', async () => {
  show()
  const toolbar = screen.getByRole('toolbar', { name: 'Formatting' })
  const buttons = screen.getAllByRole('button').filter((button) => toolbar.contains(button))
  expect(buttons.filter((button) => button.tabIndex === 0)).toHaveLength(1)
  buttons[0].focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(screen.getByRole('button', { name: 'Italic' })).toHaveFocus()
  await userEvent.keyboard('{End}')
  expect(screen.getByRole('button', { name: 'Link' })).toHaveFocus()
  await userEvent.keyboard('{ArrowRight}')
  expect(screen.getByRole('button', { name: 'Bold' })).toHaveFocus()
  expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-keyshortcuts', 'Control+B Meta+B')
})

it('speaks Brazilian Portuguese', () => {
  show({ locale: 'pt-BR' })
  expect(screen.getByRole('toolbar', { name: 'Formatação' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Negrito' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Lista numerada' })).toBeInTheDocument()
})

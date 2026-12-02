import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { DEFAULT_LAYOUT } from '../../../../shared/board-layout.js'
import { makeCase } from '../../../test/fixtures.js'
import Board from './board.jsx'
import BoardStats from '../board-stats/board-stats.jsx'

const CASES = [
  makeCase({ id: 'a', status: 'new' }),
  makeCase({ id: 'b', status: 'new', error: 'IndexError: list index out of range', concept: 'index-out-of-range', language: 'python' }),
  makeCase({ id: 'c', status: 'training', passedCount: 1, error: 'ReferenceError: x is not defined', concept: 'not-defined' }),
  makeCase({ id: 'd', status: 'solved', passedCount: 2, error: "KeyError: 'email'", concept: 'key-error', language: 'python' }),
]

it('puts each case in its status column', () => {
  render(<Board cases={CASES} onOpen={vi.fn()} />)
  for (const [name, count, items] of [['New', '02', 2], ['Training', '01', 1], ['Solved', '01', 1]]) {
    const column = screen.getByRole('region', { name })
    expect(within(column).getByText(count)).toBeInTheDocument()
    expect(within(column).getAllByRole('listitem')).toHaveLength(items)
  }
})

it('explains what each column means', () => {
  render(<Board cases={CASES} onOpen={vi.fn()} />)
  expect(screen.getByText('Just investigated')).toBeInTheDocument()
  expect(screen.getByText('Practicing in the gym')).toBeInTheDocument()
  expect(screen.getByText('Passed 2 challenges')).toBeInTheDocument()
})

it('shows the error type, bug type and progress on each card', () => {
  render(<Board cases={CASES} onOpen={vi.fn()} />)
  const card = screen.getByRole('button', { name: /IndexError: list index out of range/ })
  expect(within(card).getByText('IndexError')).toBeInTheDocument()
  expect(within(card).getByText('list index out of range')).toBeInTheDocument()
  expect(within(card).getByText('Index out of range')).toBeInTheDocument()
  expect(within(card).getByText('python')).toBeInTheDocument()
  const training = screen.getByRole('button', { name: /ReferenceError/ })
  expect(within(training).getByText('1/2 challenges')).toBeInTheDocument()
})

it('opens a case when clicked', async () => {
  const onOpen = vi.fn()
  render(<Board cases={CASES} onOpen={onOpen} />)
  await userEvent.click(screen.getByRole('button', { name: /IndexError: list index out of range/ }))
  expect(onOpen).toHaveBeenCalledWith(CASES[1])
})

it('sums up the board and names the weak spot', () => {
  render(<BoardStats cases={CASES} />)
  const items = within(screen.getByRole('list', { name: 'Board summary' })).getAllByRole('listitem')
  expect(items[0]).toHaveTextContent(/Cases\s*04/)
  expect(items[1]).toHaveTextContent(/Training\s*01/)
  expect(items[2]).toHaveTextContent(/Solved\s*01/)
  expect(items[3]).toHaveTextContent(/Weak spot\s*Reading undefined/)
})

it('has no weak spot when everything is solved', () => {
  render(<BoardStats cases={[makeCase({ status: 'solved', passedCount: 2 })]} />)
  expect(screen.getByText('None yet')).toBeInTheDocument()
})

// The student's own columns: an edit runner like useBoardLayout's, over a plain state.
function EditableBoard({ cases }) {
  const [layout, setLayout] = useState(DEFAULT_LAYOUT)
  return <Board cases={cases} onOpen={vi.fn()} layout={layout} onLayout={(fn) => setLayout((current) => fn(current))} />
}

it('adds a named column, moves a card into it and back, and deletes it', async () => {
  render(<EditableBoard cases={CASES} />)
  await userEvent.click(screen.getByRole('button', { name: 'New column' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Column name' }), 'To review{Enter}')
  const review = screen.getByRole('region', { name: 'To review' })
  expect(within(review).getByText('Drag a card here, or use the arrow on a card.')).toBeInTheDocument()

  const card = screen.getByRole('button', { name: /IndexError: list index out of range/ }).closest('li')
  await userEvent.click(within(card).getByRole('button', { name: 'Move card' }))
  await userEvent.click(within(card).getByRole('button', { name: 'To review' }))
  expect(within(screen.getByRole('region', { name: 'To review' })).getAllByRole('listitem')).toHaveLength(1)
  expect(within(screen.getByRole('region', { name: 'New' })).getAllByRole('listitem')).toHaveLength(1)

  await userEvent.click(screen.getByRole('button', { name: 'Options for To review' }))
  await userEvent.click(screen.getByRole('button', { name: 'Delete column' }))
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(screen.queryByRole('region', { name: 'To review' })).not.toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'New' })).getAllByRole('listitem')).toHaveLength(2)
})

it('renames a status column and moves it', async () => {
  render(<EditableBoard cases={CASES} />)
  await userEvent.click(screen.getByRole('button', { name: 'Options for Solved' }))
  await userEvent.click(screen.getByRole('button', { name: 'Rename' }))
  const field = screen.getByRole('textbox', { name: 'Solved' })
  await userEvent.type(field, 'Done for good{Enter}')
  expect(screen.getByRole('region', { name: 'Done for good' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Options for New' }))
  await userEvent.click(screen.getByRole('button', { name: 'Move right' }))
  const names = screen.getAllByRole('region').map((region) => region.getAttribute('data-column'))
  expect(names).toEqual(['training', 'new', 'solved'])
})

// A drop swallows the click that follows it until the next task: let that pass between tests.
afterEach(() => new Promise((done) => setTimeout(done, 0)))

// Pointer drags: a press, a move past the click tolerance, then a release over a column.
// jsdom has no layout, so the column under the pointer is the element the event is sent to.
function dragCard(card, target, { release = true } = {}) {
  fireEvent.pointerDown(card, { pointerId: 1, button: 0, clientX: 10, clientY: 10, pointerType: 'mouse' })
  fireEvent.pointerMove(target, { pointerId: 1, clientX: 60, clientY: 40, pointerType: 'mouse' })
  if (release) fireEvent.pointerUp(target, { pointerId: 1, clientX: 60, clientY: 40, pointerType: 'mouse' })
}

async function boardWithColumn(name = 'To review') {
  render(<EditableBoard cases={CASES} />)
  await userEvent.click(screen.getByRole('button', { name: 'New column' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Column name' }), `${name}{Enter}`)
  return screen.getByRole('region', { name })
}

const cardItem = (name) => screen.getByRole('button', { name }).closest('li')

it('drags a card into my column, with a preview and a drop target, and says where it went', async () => {
  const review = await boardWithColumn()
  dragCard(cardItem(/IndexError: list index out of range/), review, { release: false })
  expect(screen.getByTestId('card-drag-preview')).toHaveTextContent('IndexError')
  expect(review).toHaveAttribute('data-drop', 'yes')
  expect(within(review).getByText('Drop it here')).toBeInTheDocument()
  fireEvent.pointerUp(review, { pointerId: 1, clientX: 60, clientY: 40 })

  expect(screen.queryByTestId('card-drag-preview')).not.toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'To review' })).getAllByRole('listitem')).toHaveLength(1)
  expect(within(screen.getByRole('region', { name: 'New' })).getAllByRole('listitem')).toHaveLength(1)
  expect(screen.getByText('Moved to To review.')).toBeInTheDocument()
})

it('drags a card back to its own status column, and refuses another status column', async () => {
  const review = await boardWithColumn()
  dragCard(cardItem(/IndexError: list index out of range/), review)
  const training = screen.getByRole('region', { name: 'Training' })
  dragCard(cardItem(/IndexError: list index out of range/), training, { release: false })
  expect(training).toHaveAttribute('data-drop', 'no')
  expect(within(training).getByText('Cards get here on their own as you train.')).toBeInTheDocument()
  fireEvent.pointerUp(training, { pointerId: 1 })
  expect(within(screen.getByRole('region', { name: 'To review' })).getAllByRole('listitem')).toHaveLength(1)

  dragCard(cardItem(/IndexError: list index out of range/), screen.getByRole('region', { name: 'New' }))
  expect(within(screen.getByRole('region', { name: 'New' })).getAllByRole('listitem')).toHaveLength(2)
})

it('a click still opens the card, a drag never does, and Escape puts the card back', async () => {
  const onOpen = vi.fn()
  function Board2() {
    const [layout, setLayout] = useState(DEFAULT_LAYOUT)
    return <Board cases={CASES} onOpen={onOpen} layout={layout} onLayout={(fn) => setLayout((current) => fn(current))} />
  }
  render(<Board2 />)
  const button = screen.getByRole('button', { name: /IndexError: list index out of range/ })
  // A press that barely moves is a click.
  fireEvent.pointerDown(button, { pointerId: 1, button: 0, clientX: 10, clientY: 10 })
  fireEvent.pointerMove(button, { pointerId: 1, clientX: 12, clientY: 11 })
  fireEvent.pointerUp(button, { pointerId: 1, clientX: 12, clientY: 11 })
  expect(screen.queryByTestId('card-drag-preview')).not.toBeInTheDocument()
  fireEvent.click(button)
  expect(onOpen).toHaveBeenCalledTimes(1)

  // A real drag dropped back on the card: the click that follows is swallowed.
  dragCard(button.closest('li'), button)
  fireEvent.click(button)
  expect(onOpen).toHaveBeenCalledTimes(1)

  dragCard(button.closest('li'), screen.getByRole('region', { name: 'Solved' }), { release: false })
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.queryByTestId('card-drag-preview')).not.toBeInTheDocument()
})

it('the move menu only offers columns that take the card', async () => {
  await boardWithColumn()
  const card = cardItem(/IndexError: list index out of range/)
  await userEvent.click(within(card).getByRole('button', { name: 'Move card' }))
  expect(within(card).getByRole('button', { name: 'To review' })).toBeEnabled()
  for (const name of ['New', 'Training', 'Solved']) expect(within(card).getByRole('button', { name })).toBeDisabled()
  expect(within(card).getByText('New, Training and Solved follow your gym progress.')).toBeInTheDocument()
})

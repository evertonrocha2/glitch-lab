import { describe, expect, it } from 'vitest'
import {
  addColumn,
  canMoveCase,
  columnOf,
  DEFAULT_LAYOUT,
  MAX_COLUMNS,
  moveCase,
  moveColumn,
  newColumnId,
  normalizeLayout,
  placeCases,
  removeColumn,
  renameColumn,
} from '../../shared/board-layout.js'

const ids = (layout) => layout.columns.map((column) => column.id)

describe('normalizeLayout', () => {
  it('gives the default board for anything that is not a layout', () => {
    for (const raw of [null, undefined, 'x', 42, {}, { columns: 'no' }]) expect(normalizeLayout(raw)).toEqual(DEFAULT_LAYOUT)
  })

  it('keeps the three status columns, once each, adding any missing at the end', () => {
    const layout = normalizeLayout({ columns: [{ id: 'solved' }, { id: 'solved' }, { id: 'c-abcd1234', name: 'Revisar' }, { id: 'evil' }] })
    expect(ids(layout)).toEqual(['solved', 'c-abcd1234', 'new', 'training'])
  })

  it('cleans names, drops custom columns without one and pins to anything but a custom column', () => {
    const layout = normalizeLayout({
      columns: [{ id: 'new', name: '  Caixa   de entrada ' }, { id: 'c-aaaa1111', name: '   ' }, { id: 'c-bbbb2222', name: 'x'.repeat(80) }],
      pins: { a: 'c-bbbb2222', b: 'new', c: 'c-aaaa1111', 'bad id!': 'c-bbbb2222' },
    })
    expect(layout.columns[0]).toEqual({ id: 'new', name: 'Caixa de entrada' })
    expect(ids(layout)).not.toContain('c-aaaa1111')
    expect(layout.columns.find((column) => column.id === 'c-bbbb2222').name).toHaveLength(32)
    expect(layout.pins).toEqual({ a: 'c-bbbb2222' })
  })

  it('holds at most MAX_COLUMNS columns, keeping the status ones', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `c-col${String(i).padStart(4, '0')}`, name: `Col ${i}` }))
    const layout = normalizeLayout({ columns: many })
    expect(layout.columns).toHaveLength(MAX_COLUMNS)
    expect(ids(layout)).toEqual(expect.arrayContaining(['new', 'training', 'solved']))
  })
})

describe('the edits', () => {
  const base = addColumn(DEFAULT_LAYOUT, ' Pra revisar ', 'c-review01')

  it('adds a named column at the end, and refuses an empty name or a full board', () => {
    expect(ids(base)).toEqual(['new', 'training', 'solved', 'c-review01'])
    expect(base.columns[3].name).toBe('Pra revisar')
    expect(addColumn(base, '   ', 'c-other001')).toBe(base)
    let full = base
    for (let i = 0; i < 20; i++) full = addColumn(full, `C${i}`, newColumnId())
    expect(full.columns).toHaveLength(MAX_COLUMNS)
  })

  it('renames any column; an empty name gives a status column its label back', () => {
    const named = renameColumn(base, 'new', 'Caixa de entrada')
    expect(named.columns[0].name).toBe('Caixa de entrada')
    expect(renameColumn(named, 'new', '  ').columns[0].name).toBeNull()
    expect(renameColumn(base, 'c-review01', '').columns[3].name).toBe('Pra revisar')
  })

  it('moves columns anywhere', () => {
    expect(ids(moveColumn(base, 'c-review01', 0))).toEqual(['c-review01', 'new', 'training', 'solved'])
    expect(ids(moveColumn(base, 'new', 99))).toEqual(['training', 'solved', 'c-review01', 'new'])
  })

  it('pins a card to a custom column and back to its status column', () => {
    const pinned = moveCase(base, 'case-1', 'c-review01')
    expect(pinned.pins).toEqual({ 'case-1': 'c-review01' })
    expect(moveCase(pinned, 'case-1', 'solved').pins).toEqual({})
    expect(moveCase(base, 'case-1', 'c-missing1').pins).toEqual({})
  })

  it('deletes only custom columns, sending their cards back', () => {
    const pinned = moveCase(base, 'case-1', 'c-review01')
    const removed = removeColumn(pinned, 'c-review01')
    expect(ids(removed)).toEqual(['new', 'training', 'solved'])
    expect(removed.pins).toEqual({})
    expect(removeColumn(base, 'new')).toBe(base)
  })
})

it('places each card in its pinned column, or else its status column', () => {
  const layout = moveCase(addColumn(DEFAULT_LAYOUT, 'Revisar', 'c-review01'), 'b', 'c-review01')
  const placed = placeCases(layout, [
    { id: 'a', status: 'new' },
    { id: 'b', status: 'solved' },
    { id: 'c', status: 'training' },
  ])
  expect(placed.map(({ column, items }) => [column.id, items.map((item) => item.id)])).toEqual([
    ['new', ['a']],
    ['training', ['c']],
    ['solved', []],
    ['c-review01', ['b']],
  ])
})

describe('columnOf and canMoveCase', () => {
  const layout = addColumn(DEFAULT_LAYOUT, 'Revisar', 'c-review01')
  const fresh = { id: 'a', status: 'new' }
  const training = { id: 'b', status: 'training' }

  it('finds the column a card shows in', () => {
    expect(columnOf(layout, fresh)).toBe('new')
    expect(columnOf(moveCase(layout, 'a', 'c-review01'), fresh)).toBe('c-review01')
    // A pin to a column that is gone falls back to the status column.
    expect(columnOf({ ...DEFAULT_LAYOUT, pins: { a: 'c-gone0001' } }, fresh)).toBe('new')
  })

  it('lets a card into a custom column, and a pinned card back to its own status column only', () => {
    expect(canMoveCase(layout, fresh, 'c-review01')).toBe(true)
    expect(canMoveCase(layout, fresh, 'new')).toBe(false)
    expect(canMoveCase(layout, fresh, 'training')).toBe(false)
    expect(canMoveCase(layout, fresh, 'solved')).toBe(false)
    const pinned = moveCase(layout, 'b', 'c-review01')
    expect(canMoveCase(pinned, training, 'c-review01')).toBe(false)
    expect(canMoveCase(pinned, training, 'training')).toBe(true)
    expect(canMoveCase(pinned, training, 'new')).toBe(false)
  })
})

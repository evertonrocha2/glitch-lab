// The board's layout, one per account: which columns it has, in what order, what they are called,
// and which cards sit in a column of the student's own. Pure, so the browser and the server agree.
//
// { columns: [{ id, name }], pins: { [caseId]: columnId } }
//   The three status columns ('new', 'training', 'solved') are always there, once each: progress
//   moves cards between them (two passed challenges solve a case), so they can be renamed and moved
//   but not deleted. name: null keeps the default label.
//   Custom columns ('c-' and a short id) hold the cards pinned to them. A pinned card keeps its
//   status (and its XP); it just shows in that column. Unpinned, it goes back to its status column.

export const STATUS_COLUMNS = ['new', 'training', 'solved']
export const MAX_COLUMNS = 12
export const MAX_NAME = 32
export const MAX_PINS = 1000

export const DEFAULT_LAYOUT = Object.freeze({ columns: STATUS_COLUMNS.map((id) => ({ id, name: null })), pins: {} })

const CUSTOM_ID = /^c-[a-z0-9]{4,16}$/
const CASE_ID = /^[\w-]{1,64}$/

export const isStatusColumn = (id) => STATUS_COLUMNS.includes(id)
export const isCustomColumn = (id) => typeof id === 'string' && CUSTOM_ID.test(id)

// A trimmed name with inner runs of spaces made one, cut to MAX_NAME; '' when nothing is left.
export const cleanName = (name) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) : '')

// A new custom column id. rand: () => 0..1 (Math.random by default).
export function newColumnId(rand = Math.random) {
  let id = 'c-'
  for (let i = 0; i < 8; i++) id += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]
  return id
}

// Always a valid layout: unknown or repeated columns dropped, missing status columns added at the
// end, names cleaned, at most MAX_COLUMNS columns (status ones kept first), pins only to custom
// columns that exist.
export function normalizeLayout(raw) {
  const source = raw && typeof raw === 'object' && Array.isArray(raw.columns) ? raw : DEFAULT_LAYOUT
  const seen = new Set()
  let columns = []
  for (const column of source.columns) {
    const id = column?.id
    if (seen.has(id) || !(isStatusColumn(id) || isCustomColumn(id))) continue
    const name = cleanName(column.name)
    // A custom column always has a name.
    if (isCustomColumn(id) && !name) continue
    seen.add(id)
    columns.push({ id, name: name || null })
  }
  for (const id of STATUS_COLUMNS) if (!seen.has(id)) columns.push({ id, name: null })
  if (columns.length > MAX_COLUMNS) {
    let customs = MAX_COLUMNS - STATUS_COLUMNS.length
    columns = columns.filter((column) => isStatusColumn(column.id) || customs-- > 0)
  }
  const custom = new Set(columns.filter((column) => isCustomColumn(column.id)).map((column) => column.id))
  const pins = {}
  const rawPins = source.pins && typeof source.pins === 'object' ? source.pins : {}
  for (const [caseId, columnId] of Object.entries(rawPins).slice(0, MAX_PINS)) {
    if (CASE_ID.test(caseId) && custom.has(columnId)) pins[caseId] = columnId
  }
  return { columns, pins }
}

// The cards of each column, in the layout's order: [{ column, items }]. A card pinned to a custom
// column shows there; every other card shows in its status column.
export function placeCases(layout, cases) {
  const byColumn = new Map(layout.columns.map((column) => [column.id, []]))
  for (const item of cases) byColumn.get(columnOf(layout, item))?.push(item)
  return layout.columns.map((column) => ({ column, items: byColumn.get(column.id) }))
}

// The column a card shows in: the custom column it is pinned to, or its status column.
export function columnOf(layout, item) {
  const pinned = layout.pins[item.id]
  return pinned && layout.columns.some((column) => column.id === pinned) ? pinned : item.status
}

// Whether moving the card to this column really puts it there. A custom column always takes it; a
// status column only takes a pinned card back when it is the card's own status (progress, not the
// student, moves cards between New, Training and Solved).
export function canMoveCase(layout, item, columnId) {
  if (columnOf(layout, item) === columnId) return false
  return columnOf(moveCase(layout, item.id, columnId), item) === columnId
}

// The edits. Each takes a layout and returns a new one (or the same one when nothing changes).

export function addColumn(layout, name, id = newColumnId()) {
  const clean = cleanName(name)
  if (!clean || layout.columns.length >= MAX_COLUMNS || !isCustomColumn(id)) return layout
  return { ...layout, columns: [...layout.columns, { id, name: clean }] }
}

// An empty name gives a status column its default label back; a custom column keeps its old name.
export function renameColumn(layout, id, name) {
  const clean = cleanName(name)
  return {
    ...layout,
    columns: layout.columns.map((column) => {
      if (column.id !== id) return column
      if (!clean) return isStatusColumn(id) ? { ...column, name: null } : column
      return { ...column, name: clean }
    }),
  }
}

// Removes a custom column; its cards go back to their status columns.
export function removeColumn(layout, id) {
  if (!isCustomColumn(id)) return layout
  const pins = Object.fromEntries(Object.entries(layout.pins).filter(([, columnId]) => columnId !== id))
  return { columns: layout.columns.filter((column) => column.id !== id), pins }
}

// Moves a column to index `to` (clamped).
export function moveColumn(layout, id, to) {
  const from = layout.columns.findIndex((column) => column.id === id)
  if (from < 0) return layout
  const columns = [...layout.columns]
  const [column] = columns.splice(from, 1)
  columns.splice(Math.max(0, Math.min(columns.length, to)), 0, column)
  return { ...layout, columns }
}

// Puts a card in a column: a custom one pins it there; a status column unpins it (it goes back to
// the column of its status, whichever status column it was dropped on).
export function moveCase(layout, caseId, columnId) {
  const pins = { ...layout.pins }
  if (isCustomColumn(columnId) && layout.columns.some((column) => column.id === columnId)) pins[caseId] = columnId
  else delete pins[caseId]
  return { ...layout, pins }
}

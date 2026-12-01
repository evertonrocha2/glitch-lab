import { memo, useEffect, useId, useRef, useState } from 'react'
import {
  addColumn,
  DEFAULT_LAYOUT,
  isCustomColumn,
  MAX_COLUMNS,
  MAX_NAME,
  moveCase,
  moveColumn,
  placeCases,
  removeColumn,
  renameColumn,
} from '../../../../shared/board-layout.js'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import { useLabels } from '../../../lib/i18n/labels.js'
import PixelGlyph from '../../ui/pixel-glyph/pixel-glyph.jsx'
import StepIcon from '../../ui/step-icon/step-icon.jsx'
import CaseCard from '../case-card/case-card.jsx'

// Gray = just investigated, blue = practicing, purple = understood for good. The student's own
// columns are gold.
export const COLUMNS = [
  { status: 'new', icon: 'investigate', head: 'bg-mist', tone: 'text-ink', shadow: 'shadow-pixel-muted' },
  { status: 'training', icon: 'gym', head: 'bg-secondary-soft', tone: 'text-secondary', shadow: 'shadow-pixel-secondary' },
  { status: 'solved', icon: 'solved', head: 'bg-primary-soft', tone: 'text-primary', shadow: 'shadow-pixel' },
]
const STYLE = Object.fromEntries(COLUMNS.map((column) => [column.status, column]))
const CUSTOM_STYLE = { head: 'bg-gold/15', tone: 'text-gold', shadow: 'shadow-pixel-muted' }

// What a drag carries.
const CARD = 'application/x-studyquest-case'
const COLUMN = 'application/x-studyquest-column'

// A small pop-up list under a button: closes on Escape, on a click outside and after a choice.
function Menu({ label, icon, children, className = '' }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const id = useId()
  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => !box.current?.contains(event.target) && setOpen(false)
    const onKey = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={box} className={className || 'relative'}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="grid size-8 place-items-center border-2 border-ink bg-white text-ink transition-colors hover:bg-mist"
      >
        {icon}
      </button>
      {open ? (
        <div id={id} className="absolute top-full right-0 z-30 mt-1 w-56 border-2 border-ink bg-white py-1 shadow-pixel">
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  )
}

function MenuItem({ onClick, danger = false, disabled = false, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-10 w-full items-center gap-2 px-3 text-left text-sm disabled:text-muted/50 ${danger ? 'text-primary hover:bg-primary-soft' : 'text-ink hover:bg-mist'}`}
    >
      {children}
    </button>
  )
}

const DOTS = (
  <svg aria-hidden="true" viewBox="0 0 7 3" shapeRendering="crispEdges" className="h-1.5 w-3.5 fill-current">
    <rect x="0" y="0" width="1" height="3" />
    <rect x="3" y="0" width="1" height="3" />
    <rect x="6" y="0" width="1" height="3" />
  </svg>
)

// The column's name, editable in place: Enter or leaving the field saves, Escape cancels.
function NameField({ initial, placeholder, onDone }) {
  const [value, setValue] = useState(initial)
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  return (
    <input
      ref={ref}
      value={value}
      maxLength={MAX_NAME}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => onDone(value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onDone(value)
        if (event.key === 'Escape') onDone(null)
      }}
      className="w-full min-w-0 border-2 border-ink bg-white px-2 py-1 font-label text-sm text-ink outline-none focus:border-primary"
    />
  )
}

function Column({ column, items, index, count, columns, layoutEdit, onOpen, drag, setDrag }) {
  const t = useT()
  const labels = useLabels()
  const custom = isCustomColumn(column.id)
  const style = custom ? CUSTOM_STYLE : STYLE[column.id]
  const title = column.name ?? labels.status(column.id)
  const [renaming, setRenaming] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [over, setOver] = useState(false)
  const editable = Boolean(layoutEdit)
  const headingId = `column-${column.id}`

  function done(value) {
    setRenaming(false)
    if (value !== null) layoutEdit((layout) => renameColumn(layout, column.id, value))
  }

  // Drops: a card goes into this column; a column takes this one's place.
  const dropProps = editable
    ? {
        onDragOver(event) {
          const types = [...event.dataTransfer.types]
          if (!types.includes(CARD) && !types.includes(COLUMN)) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
          setOver(true)
        },
        onDragLeave(event) {
          if (!event.currentTarget.contains(event.relatedTarget)) setOver(false)
        },
        onDrop(event) {
          event.preventDefault()
          setOver(false)
          setDrag(null)
          const caseId = event.dataTransfer.getData(CARD)
          const columnId = event.dataTransfer.getData(COLUMN)
          if (caseId) layoutEdit((layout) => moveCase(layout, caseId, column.id))
          else if (columnId && columnId !== column.id) layoutEdit((layout) => moveColumn(layout, columnId, index))
        },
      }
    : {}

  const empty = custom ? t('board.columns.customEmpty') : t(`board.column.${column.id}.empty`)
  const hint = custom ? t('board.columns.customHint') : t(`board.column.${column.id}.hint`)

  return (
    <section
      aria-labelledby={headingId}
      data-column={column.id}
      {...dropProps}
      className={`flex w-[min(20rem,82vw)] shrink-0 flex-col border-2 border-ink bg-white transition-[outline-color,opacity] md:w-auto md:min-w-[15rem] md:flex-1 ${style.shadow} ${over ? 'outline-2 outline-offset-2 outline-gold' : 'outline-transparent'} ${drag?.column === column.id ? 'opacity-50' : ''}`}
    >
      <header
        draggable={editable && !renaming}
        onDragStart={(event) => {
          event.dataTransfer.setData(COLUMN, column.id)
          event.dataTransfer.effectAllowed = 'move'
          setDrag({ column: column.id })
        }}
        onDragEnd={() => setDrag(null)}
        className={`flex items-start justify-between gap-2 border-b-2 border-ink px-4 py-3 ${style.head} ${editable && !renaming ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <div className="min-w-0 flex-1">
          {renaming ? (
            <NameField initial={column.name ?? ''} placeholder={custom ? t('board.columns.name') : labels.status(column.id)} onDone={done} />
          ) : (
            <h2 id={headingId} className={`flex items-center gap-2 font-label text-sm ${style.tone}`}>
              {custom ? <PixelGlyph name="rune" className="size-3.5" /> : <StepIcon kind={STYLE[column.id].icon} className="h-4 w-auto" />}
              <span className="min-w-0 truncate">{title}</span>
            </h2>
          )}
          <p className="mt-1 text-sm text-muted">{hint}</p>
        </div>
        <span className="min-w-11 border-2 border-ink bg-white px-1.5 text-center font-pixel font-bold text-lg leading-8 text-ink">
          {String(items.length).padStart(2, '0')}
        </span>
        {editable ? (
          <Menu label={t('board.columns.menu', { name: title })} icon={DOTS}>
            {(close) => (
              <>
                <MenuItem
                  onClick={() => {
                    close()
                    setRenaming(true)
                  }}
                >
                  {t('board.columns.rename')}
                </MenuItem>
                <MenuItem
                  disabled={index === 0}
                  onClick={() => {
                    close()
                    layoutEdit((layout) => moveColumn(layout, column.id, index - 1))
                  }}
                >
                  <PixelGlyph name="chevronLeft" className="h-2.5 w-2" />
                  {t('board.columns.left')}
                </MenuItem>
                <MenuItem
                  disabled={index === count - 1}
                  onClick={() => {
                    close()
                    layoutEdit((layout) => moveColumn(layout, column.id, index + 1))
                  }}
                >
                  <PixelGlyph name="chevron" className="h-2.5 w-2" />
                  {t('board.columns.right')}
                </MenuItem>
                {custom ? (
                  <MenuItem
                    danger
                    onClick={() => {
                      close()
                      setConfirming(true)
                    }}
                  >
                    {t('board.columns.delete')}
                  </MenuItem>
                ) : null}
              </>
            )}
          </Menu>
        ) : null}
      </header>
      {confirming ? (
        <div role="alertdialog" aria-label={t('board.columns.delete')} className="border-b-2 border-ink bg-primary-soft p-3 text-sm text-ink">
          <p>{t('board.columns.confirm', { name: title })}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => layoutEdit((layout) => removeColumn(layout, column.id))}
              className="border-2 border-ink bg-primary px-3 py-1.5 font-label text-xs text-white"
            >
              {t('board.columns.confirmYes')}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="border-2 border-ink bg-white px-3 py-1.5 font-label text-xs text-ink">
              {t('board.columns.keep')}
            </button>
          </div>
        </div>
      ) : null}
      {items.length > 0 ? (
        <ul className="flex-1 space-y-3 p-3">
          {items.map((item) => (
            <li
              key={item.id}
              draggable={editable}
              onDragStart={(event) => {
                event.stopPropagation()
                event.dataTransfer.setData(CARD, item.id)
                event.dataTransfer.effectAllowed = 'move'
                setDrag({ card: item.id })
              }}
              onDragEnd={() => setDrag(null)}
              className={`relative ${editable ? 'cursor-grab active:cursor-grabbing' : ''} ${drag?.card === item.id ? 'opacity-40' : ''}`}
            >
              <CaseCard item={item} onOpen={onOpen} roomForMenu={editable} />
              {editable ? (
                <Menu label={t('board.columns.moveCard')} icon={<PixelGlyph name="arrow" className="h-2.5 w-3" />} className="absolute top-2 right-2">
                  {(close) => (
                    <>
                      <p className="px-3 pt-1 pb-1.5 font-label text-[10px] text-muted">{t('board.columns.moveTo')}</p>
                      {columns.map((target) => (
                        <MenuItem
                          key={target.id}
                          disabled={target.id === column.id}
                          onClick={() => {
                            close()
                            layoutEdit((layout) => moveCase(layout, item.id, target.id))
                          }}
                        >
                          {target.name ?? labels.status(target.id)}
                        </MenuItem>
                      ))}
                    </>
                  )}
                </Menu>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className={`flex-1 p-4 text-sm text-muted ${over ? 'bg-gold/10' : ''}`}>{empty}</p>
      )}
    </section>
  )
}

// The last slot: a button that turns into a name field for a new column.
function NewColumn({ layoutEdit, full }) {
  const t = useT()
  const [adding, setAdding] = useState(false)
  if (full) return null
  return (
    <div className="flex w-[min(20rem,82vw)] shrink-0 md:w-44">
      {adding ? (
        <div className="w-full border-2 border-dashed border-ink bg-white p-3">
          <NameField
            initial=""
            placeholder={t('board.columns.name')}
            onDone={(value) => {
              setAdding(false)
              if (value) layoutEdit((layout) => addColumn(layout, value))
            }}
          />
          <p className="mt-2 text-xs text-muted">{t('board.columns.addHint')}</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex min-h-24 w-full items-center justify-center gap-2 border-2 border-dashed border-ink/60 px-4 font-label text-sm text-muted transition-colors hover:border-ink hover:bg-white hover:text-ink"
        >
          <span aria-hidden="true" className="font-pixel text-xl leading-none">
            +
          </span>
          {t('board.columns.add')}
        </button>
      )}
    </div>
  )
}

// The board: the student's columns in their order. With onLayout (an edit runner from
// useBoardLayout), columns can be added, renamed, moved and deleted, and cards dragged (or moved
// from their menu) between them. Without it, the plain three status columns.
// Memoized (with a stable onOpen): opening or closing a case doesn't redraw every card.
export default memo(function Board({ cases, onOpen, layout = DEFAULT_LAYOUT, onLayout }) {
  const [drag, setDrag] = useState(null)
  const placed = placeCases(layout, cases)
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-3">
      <div className="flex items-start gap-5 md:gap-6">
        {placed.map(({ column, items }, index) => (
          <Column
            key={column.id}
            column={column}
            items={items}
            index={index}
            count={placed.length}
            columns={layout.columns}
            layoutEdit={onLayout}
            onOpen={onOpen}
            drag={drag}
            setDrag={setDrag}
          />
        ))}
        {onLayout ? <NewColumn layoutEdit={onLayout} full={layout.columns.length >= MAX_COLUMNS} /> : null}
      </div>
    </div>
  )
})

import { $createCodeNode } from '@lexical/code'
import { $createLinkNode, $isLinkNode, $toggleLink } from '@lexical/link'
import { $isListNode, INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND, ListNode, REMOVE_LIST_COMMAND } from '@lexical/list'
import { LexicalComposer } from '@lexical/react/LexicalComposer'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { ContentEditable } from '@lexical/react/LexicalContentEditable'
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary'
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin'
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin'
import { ListPlugin } from '@lexical/react/LexicalListPlugin'
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin'
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin'
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin'
import { $createHeadingNode, $createQuoteNode, $isHeadingNode } from '@lexical/rich-text'
import { $setBlocksType } from '@lexical/selection'
import { $findMatchingParent, $getNearestNodeOfType, mergeRegister } from '@lexical/utils'
import {
  $createParagraphNode,
  $createTextNode,
  $getSelection,
  $isRangeSelection,
  $isRootOrShadowRoot,
  $setSelection,
  COMMAND_PRIORITY_NORMAL,
  FORMAT_TEXT_COMMAND,
  KEY_MODIFIER_COMMAND,
} from 'lexical'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { linkAddress, safeHref } from '../../../../shared/article-markdown.js'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'
import EditorIcon from './editor-icon.jsx'
import { $exportArticle, $importArticle, ARTICLE_NODES, ARTICLE_TRANSFORMERS } from './markdown.js'

// Lexical class names for what the editor shows, matching the article page (article-body.jsx).
const THEME = {
  paragraph: 'break-words',
  heading: { h2: 'font-pixel text-2xl font-bold leading-tight text-ink', h3: 'text-xl font-bold leading-snug text-ink' },
  quote: 'border-l-2 border-primary pl-4 text-muted',
  list: {
    ul: 'list-disc pl-6 marker:text-muted',
    ol: 'list-decimal pl-6 marker:text-muted',
    listitem: 'pl-1',
    nested: { listitem: 'list-none' },
  },
  link: 'text-primary underline underline-offset-2',
  code: 'block overflow-x-auto rounded-md border border-white/15 bg-white px-4 py-3 font-mono text-sm leading-relaxed whitespace-pre',
  text: {
    bold: 'font-bold',
    italic: 'italic',
    underline: 'underline underline-offset-2',
    strikethrough: 'line-through',
    underlineStrikethrough: '[text-decoration-line:underline_line-through]',
    code: 'rounded bg-white/5 px-1 font-sans font-semibold text-ink',
  },
}

const isMac = () => /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '')

const EMPTY_STATE = { bold: false, italic: false, underline: false, strikethrough: false, code: false, block: 'paragraph', link: false }

// What the caret sits in: its text marks, its block type and whether it's inside a link.
function $toolbarState() {
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) return null
  const anchor = selection.anchor.getNode()
  let element = anchor.getKey() === 'root' ? anchor : $findMatchingParent(anchor, (node) => node.getParent() !== null && $isRootOrShadowRoot(node.getParent()))
  element ??= anchor.getTopLevelElementOrThrow()
  let block = element.getType()
  if ($isListNode(element)) block = ($getNearestNodeOfType(anchor, ListNode) ?? element).getListType()
  else if ($isHeadingNode(element)) block = element.getTag()
  const inLink = (node) => $isLinkNode(node) || Boolean($findMatchingParent(node, $isLinkNode))
  return {
    bold: selection.hasFormat('bold'),
    italic: selection.hasFormat('italic'),
    underline: selection.hasFormat('underline'),
    strikethrough: selection.hasFormat('strikethrough'),
    code: selection.hasFormat('code'),
    block,
    link: inLink(anchor) || inLink(selection.focus.getNode()),
  }
}

// The box under the toolbar where a link's address is typed.
function LinkBox({ id, initial, editing, onApply, onRemove, onClose }) {
  const t = useT()
  const [value, setValue] = useState(initial)
  const [bad, setBad] = useState(false)
  const input = useRef(null)
  useEffect(() => input.current?.focus(), [])

  function apply() {
    const href = linkAddress(value)
    if (!href) {
      setBad(true)
      return
    }
    onApply(href)
  }

  return (
    <div className="flex flex-wrap items-end gap-2 border-t border-white/10 px-2 py-2.5 sm:px-3">
      <div className="min-w-0 grow basis-56">
        <label htmlFor={id} className="font-label text-xs text-ink">
          {t('notes.editorPage.linkLabel')}
        </label>
        <input
          ref={input}
          id={id}
          type="text"
          inputMode="url"
          autoComplete="url"
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setBad(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              apply()
            } else if (event.key === 'Escape') {
              event.preventDefault()
              onClose()
            }
          }}
          placeholder="https://"
          aria-invalid={bad || undefined}
          aria-describedby={bad ? `${id}-error` : undefined}
          className="mt-1.5 w-full rounded-md border border-ink bg-white px-3 py-2 font-mono text-sm text-ink"
        />
        {bad && (
          <p id={`${id}-error`} className="mt-1.5 text-xs text-primary">
            {t('notes.editorPage.linkBad')}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={apply} className="kit-btn kit-arcane inline-flex min-h-10 items-center border px-4 text-sm font-semibold">
          {editing ? t('notes.editorPage.linkUpdate') : t('notes.editorPage.linkAdd')}
        </button>
        {editing && (
          <button type="button" onClick={onRemove} className="kit-btn kit-raised inline-flex min-h-10 items-center border px-4 text-sm font-semibold">
            {t('notes.editorPage.linkRemove')}
          </button>
        )}
        <button type="button" onClick={onClose} className="kit-btn kit-raised inline-flex min-h-10 items-center border px-4 text-sm font-semibold">
          {t('notes.editorPage.linkCancel')}
        </button>
      </div>
    </div>
  )
}

function Toolbar() {
  const t = useT()
  const [editor] = useLexicalComposerContext()
  const [state, setState] = useState(EMPTY_STATE)
  const [linkBox, setLinkBox] = useState(null) // { url, editing } while the link box is open
  const [focusIndex, setFocusIndex] = useState(0)
  const saved = useRef(null) // the selection the link goes on, kept while typing its address
  const buttons = useRef([])
  const linkId = useId()

  useEffect(
    () =>
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(() => {
          const next = $toolbarState()
          if (next) setState(next)
        })
      }),
    [editor],
  )

  const openLink = useCallback(() => {
    editor.getEditorState().read(() => {
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return
      saved.current = selection.clone()
      const link = $findMatchingParent(selection.anchor.getNode(), $isLinkNode)
      setLinkBox({ url: link ? link.getURL() : '', editing: Boolean(link) })
    })
  }, [editor])

  // Ctrl/Cmd+K opens the link box, like most editors.
  useEffect(
    () =>
      mergeRegister(
        editor.registerCommand(
          KEY_MODIFIER_COMMAND,
          (event) => {
            if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return false
            event.preventDefault()
            openLink()
            return true
          },
          COMMAND_PRIORITY_NORMAL,
        ),
      ),
    [editor, openLink],
  )

  function closeLink() {
    setLinkBox(null)
    editor.focus()
  }

  function applyLink(href) {
    editor.update(() => {
      if (saved.current) $setSelection(saved.current.clone())
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return
      if (selection.isCollapsed() && !$findMatchingParent(selection.anchor.getNode(), $isLinkNode)) {
        // Nothing selected: the address goes in as its own words.
        selection.insertNodes([$createLinkNode(href).append($createTextNode(href.replace(/^mailto:/, '')))])
      } else $toggleLink(href)
    })
    closeLink()
  }

  function removeLink() {
    editor.update(() => {
      if (saved.current) $setSelection(saved.current.clone())
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return
      // The whole link goes, wherever in it the caret was.
      const link = $findMatchingParent(selection.anchor.getNode(), $isLinkNode)
      if (link && selection.isCollapsed()) link.select(0, link.getChildrenSize())
      $toggleLink(null)
    })
    closeLink()
  }

  // A block button turns the block into its kind, or back into a paragraph when it already is one.
  function setBlock(kind) {
    if (kind === 'bullet' || kind === 'number') {
      editor.dispatchCommand(state.block === kind ? REMOVE_LIST_COMMAND : kind === 'bullet' ? INSERT_UNORDERED_LIST_COMMAND : INSERT_ORDERED_LIST_COMMAND, undefined)
      return
    }
    const make = { h2: () => $createHeadingNode('h2'), h3: () => $createHeadingNode('h3'), quote: $createQuoteNode, code: $createCodeNode }[kind]
    editor.update(() => {
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return
      $setBlocksType(selection, state.block === kind ? $createParagraphNode : make)
    })
  }

  const mod = isMac() ? 'Cmd' : 'Ctrl'
  const tools = [
    { id: 'bold', icon: 'bold', label: t('notes.editorPage.toolBold'), keys: 'B', pressed: state.bold, run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'bold') },
    { id: 'italic', icon: 'italic', label: t('notes.editorPage.toolItalic'), keys: 'I', pressed: state.italic, run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'italic') },
    { id: 'underline', icon: 'underline', label: t('notes.editorPage.toolUnderline'), keys: 'U', pressed: state.underline, run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'underline') },
    { id: 'strike', icon: 'strike', label: t('notes.editorPage.toolStrike'), pressed: state.strikethrough, run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'strikethrough') },
    { id: 'code', icon: 'code', label: t('notes.editorPage.toolCode'), pressed: state.code, run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'code'), group: true },
    { id: 'h2', text: 'H2', label: t('notes.editorPage.toolHeading'), pressed: state.block === 'h2', run: () => setBlock('h2') },
    { id: 'h3', text: 'H3', label: t('notes.editorPage.toolSubheading'), pressed: state.block === 'h3', run: () => setBlock('h3') },
    { id: 'quote', icon: 'quote', label: t('notes.editorPage.toolQuote'), pressed: state.block === 'quote', run: () => setBlock('quote') },
    { id: 'bullets', icon: 'bullets', label: t('notes.editorPage.toolBullets'), pressed: state.block === 'bullet', run: () => setBlock('bullet') },
    { id: 'numbers', icon: 'numbers', label: t('notes.editorPage.toolNumbers'), pressed: state.block === 'number', run: () => setBlock('number') },
    { id: 'codeBlock', icon: 'codeBlock', label: t('notes.editorPage.toolCodeBlock'), pressed: state.block === 'code', run: () => setBlock('code'), group: true },
    { id: 'link', icon: 'link', label: t('notes.editorPage.toolLink'), keys: 'K', pressed: state.link, run: openLink },
  ]

  // One tab stop for the whole toolbar; the arrow keys, Home and End move between its buttons.
  function onKeyDown(event) {
    const moves = { ArrowRight: focusIndex + 1, ArrowLeft: focusIndex - 1, Home: 0, End: tools.length - 1 }
    if (!(event.key in moves)) return
    event.preventDefault()
    const next = (moves[event.key] + tools.length) % tools.length
    setFocusIndex(next)
    buttons.current[next]?.focus()
  }

  return (
    <>
      <div role="toolbar" aria-label={t('notes.editorPage.toolbar')} onKeyDown={onKeyDown} className="flex flex-wrap items-center gap-1 border-b border-white/10 p-1.5">
        {tools.map((tool, index) => (
          <span key={tool.id} className="contents">
            <button
              ref={(node) => {
                buttons.current[index] = node
              }}
              type="button"
              tabIndex={index === focusIndex ? 0 : -1}
              aria-pressed={tool.pressed}
              aria-label={tool.label}
              aria-keyshortcuts={tool.keys ? `Control+${tool.keys} Meta+${tool.keys}` : undefined}
              title={tool.keys ? `${tool.label} (${mod}+${tool.keys})` : tool.label}
              // Keep the editor's selection: a click on the toolbar must not take the focus away.
              onMouseDown={(event) => event.preventDefault()}
              onFocus={() => setFocusIndex(index)}
              onClick={tool.run}
              className={`inline-flex size-9 items-center justify-center rounded-md border font-label text-xs transition-colors ${
                tool.pressed ? 'border-primary/60 bg-primary-soft text-arcane-hi' : 'border-transparent text-muted hover:bg-white/5 hover:text-ink'
              }`}
            >
              {tool.icon ? <EditorIcon name={tool.icon} /> : tool.text}
            </button>
            {tool.group && <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-white/10" />}
          </span>
        ))}
      </div>
      {linkBox && <LinkBox id={linkId} initial={linkBox.url} editing={linkBox.editing} onApply={applyLink} onRemove={removeLink} onClose={closeLink} />}
    </>
  )
}

// The article's writing area: what you see is what readers get. It takes the body as Markdown and
// hands back Markdown on every change (see markdown.js for the subset it speaks).
export default function ArticleEditor({ id, initialMarkdown = '', onChange, label, placeholder, describedBy }) {
  const config = {
    namespace: 'article',
    nodes: ARTICLE_NODES,
    theme: THEME,
    editorState: () => $importArticle(initialMarkdown),
    onError: (error) => {
      throw error
    },
  }

  return (
    <LexicalComposer initialConfig={config}>
      <div className="article-editor mt-3 rounded-md border border-white/15 bg-inset">
        <Toolbar />
        <div className="relative">
          <RichTextPlugin
            contentEditable={
              <ContentEditable
                id={id}
                aria-label={label}
                aria-describedby={describedBy}
                aria-multiline="true"
                aria-placeholder={placeholder}
                placeholder={<div className="pointer-events-none absolute top-3 left-4 right-4 text-base text-muted/70">{placeholder}</div>}
                className="article-editor-content min-h-80 space-y-4 px-4 py-3 text-base leading-relaxed text-ink outline-none"
              />
            }
            ErrorBoundary={LexicalErrorBoundary}
          />
        </div>
      </div>
      <HistoryPlugin />
      <ListPlugin />
      <LinkPlugin validateUrl={(url) => safeHref(url) !== null} />
      <MarkdownShortcutPlugin transformers={ARTICLE_TRANSFORMERS} />
      <OnChangePlugin ignoreSelectionChange onChange={(editorState) => editorState.read(() => onChange?.($exportArticle()))} />
    </LexicalComposer>
  )
}

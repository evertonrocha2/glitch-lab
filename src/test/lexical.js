import { act } from '@testing-library/react'
import { $createRangeSelection, $getRoot, $setSelection, CONTROLLED_TEXT_INSERTION_COMMAND, INSERT_PARAGRAPH_COMMAND } from 'lexical'

// jsdom has no layout: Lexical measures the caret after each update to scroll it into view.
const NO_RECT = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) }
if (globalThis.Range && !Range.prototype.getBoundingClientRect) {
  Range.prototype.getBoundingClientRect = () => NO_RECT
  Range.prototype.getClientRects = () => []
}

// jsdom has no real text input for contenteditable, so typing into a Lexical editor goes through the
// commands Lexical runs when a browser types: one character at a time, which is also what the
// Markdown shortcuts (**bold**, "# ", "- ") listen for. "\n" presses Enter.
export const editorOf = (box) => box.__lexicalEditor

export async function typeInEditor(box, text) {
  const editor = editorOf(box)
  box.focus()
  await act(async () => editor.update(() => $getRoot().selectEnd(), { discrete: true }))
  for (const char of text) {
    await act(async () => {
      if (char === '\n') editor.dispatchCommand(INSERT_PARAGRAPH_COMMAND, undefined)
      else editor.dispatchCommand(CONTROLLED_TEXT_INSERTION_COMMAND, char)
    })
  }
}

// Selects `word` (the first time it shows up), or everything when no word is given, as a drag would.
export async function selectInEditor(box, word) {
  box.focus()
  await act(async () =>
    editorOf(box).update(
      () => {
        const nodes = $getRoot().getAllTextNodes()
        const selection = $createRangeSelection()
        if (word === undefined) {
          const last = nodes.at(-1)
          selection.anchor.set(nodes[0].getKey(), 0, 'text')
          selection.focus.set(last.getKey(), last.getTextContentSize(), 'text')
        } else {
          const node = nodes.find((item) => item.getTextContent().includes(word))
          const start = node.getTextContent().indexOf(word)
          selection.anchor.set(node.getKey(), start, 'text')
          selection.focus.set(node.getKey(), start + word.length, 'text')
        }
        $setSelection(selection)
      },
      { discrete: true },
    ),
  )
}

import { $createLinkNode } from '@lexical/link'
import { $createListItemNode, $createListNode } from '@lexical/list'
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text'
import { $createParagraphNode, $createTextNode, $getRoot, createEditor } from 'lexical'
import { expect, it } from 'vitest'
import { parseBody, parseInline } from '../../../../shared/article-markdown.js'
import { $exportArticle, $importArticle, ARTICLE_NODES } from './markdown.js'

const newEditor = () =>
  createEditor({
    nodes: ARTICLE_NODES,
    onError: (error) => {
      throw error
    },
  })

function importToJson(markdown) {
  const editor = newEditor()
  editor.update(() => $importArticle(markdown), { discrete: true })
  return editor
}

const exported = (editor) => editor.getEditorState().read(() => $exportArticle())
const roundTrip = (markdown) => exported(importToJson(markdown))

// Lexical's format bits, by the names the page's reader uses.
const BITS = { bold: 1, italic: 2, strike: 4, underline: 8, code: 16 }

// [char, formats, href] for every character the reader shows.
function readerChars(nodes, formats = 0, href = null) {
  return nodes.flatMap((node) => {
    if (node.type === 'text') return [...node.text].map((char) => [char, formats, href])
    if (node.type === 'code') return [...node.text].map((char) => [char, formats | BITS.code, href])
    if (node.type === 'link') return readerChars(node.children, formats, node.href)
    return readerChars(node.children, formats | BITS[node.type], href)
  })
}

// The same from the editor's own text nodes.
function editorChars(editor) {
  return editor.getEditorState().read(() =>
    $getRoot()
      .getAllTextNodes()
      .flatMap((node) => {
        const link = node.getParent()?.getType() === 'link' ? node.getParent().getURL() : null
        return [...node.getTextContent()].map((char) => [char, node.getFormat(), link])
      }),
  )
}

// Spaces at the edge of a formatted run may lose the mark (Markdown can't open a tag on a space),
// so only the characters people read are compared for formats.
const visible = (chars) => chars.filter(([char]) => /\S/.test(char))

it('keeps old plain text articles as they were', () => {
  const old = 'First line\nsame paragraph\n\nSecond `x.y` here\n\n```js\nconst a = {}\n\nconsole.log(a.b)\n```\n\nAfter'
  expect(roundTrip(old)).toBe(old)
  // Characters that mean something in Markdown come back escaped, and the page reads them as typed.
  const symbols = 'i++ and ++j in c++, snake_case_name, a * b * c, arr[0] <div> ~/home C:\\temp'
  const saved = roundTrip(symbols)
  expect(parseBody(saved)).toHaveLength(1)
  expect(readerChars(parseInline(parseBody(saved)[0].text)).map(([char]) => char).join('')).toBe(symbols)
  expect(roundTrip(saved)).toBe(saved)
})

it('writes every kind of block the toolbar makes, and reads them back the same', () => {
  const editor = newEditor()
  editor.update(
    () => {
      const root = $getRoot()
      root.append($createHeadingNode('h2').append($createTextNode('Section')))
      root.append($createHeadingNode('h3').append($createTextNode('Sub')))
      root.append($createQuoteNode().append($createTextNode('A quote')))
      root.append($createListNode('bullet').append($createListItemNode().append($createTextNode('dot'))))
      root.append($createListNode('number').append($createListItemNode().append($createTextNode('one')), $createListItemNode().append($createTextNode('two'))))
      root.append($createParagraphNode().append($createTextNode('see '), $createLinkNode('https://x.dev/a_(b)').append($createTextNode('docs'))))
    },
    { discrete: true },
  )
  const markdown = exported(editor)
  expect(markdown).toBe('## Section\n\n### Sub\n\n> A quote\n\n- dot\n\n1. one\n2. two\n\nsee [docs](https://x.dev/a_\\(b\\))')
  expect(parseBody(markdown).map((block) => block.type)).toEqual(['heading', 'heading', 'quote', 'list', 'list', 'paragraph'])
  expect(roundTrip(markdown)).toBe(markdown)
})

it('opens "# " as a section heading, since the article title is the only h1', () => {
  expect(roundTrip('# Big\n\n#### Deep')).toBe('## Big\n\n### Deep')
})

// A small seeded random, so a failure always comes back the same way.
function random(seed) {
  let state = seed
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
}

it('reads back every mix of bold, italic, strike, underline, code and links the editor saves', () => {
  const words = ['word', 'two words', 'x', 'a.b', 'end!', 'snake_case', 'c++', '2 * 3']
  const formats = [0, 0, BITS.bold, BITS.italic, BITS.strike, BITS.underline, BITS.code, BITS.bold | BITS.italic, BITS.bold | BITS.underline, BITS.strike | BITS.underline, BITS.italic | BITS.strike]
  for (let seed = 1; seed <= 300; seed += 1) {
    const next = random(seed)
    const pick = (list) => list[Math.floor(next() * list.length)]
    const editor = newEditor()
    editor.update(
      () => {
        const paragraph = $createParagraphNode()
        const pieces = 2 + Math.floor(next() * 4)
        for (let index = 0; index < pieces; index += 1) {
          const node = $createTextNode(pick(words)).setFormat(pick(formats))
          const piece = next() < 0.15 ? $createLinkNode('https://x.dev/p').append(node) : node
          paragraph.append(piece)
          if (index < pieces - 1) paragraph.append($createTextNode(' '))
        }
        $getRoot().append(paragraph)
      },
      { discrete: true },
    )
    const markdown = exported(editor)
    const blocks = parseBody(markdown)
    expect(blocks, markdown).toHaveLength(1)
    const read = readerChars(parseInline(blocks[0].text))
    const wrote = editorChars(editor)
    expect(read.map(([char]) => char).join(''), markdown).toBe(wrote.map(([char]) => char).join(''))
    expect(visible(read), markdown).toEqual(visible(wrote))
  }
})

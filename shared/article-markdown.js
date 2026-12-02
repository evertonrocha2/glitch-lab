// Article bodies are Markdown: the small part of it the article editor writes (src/components/community/
// article-editor/markdown.js), read here for the article page, the list excerpts and the server.
// Older articles were plain text with `code` and ``` fences, which is the same Markdown minus the rest,
// so they read the way they always did.
//
// Everything comes out as plain data (blocks, then inline nodes with text) that the page renders as
// React elements: no HTML from an article ever reaches the page, and a link only keeps an http(s) or
// mailto address.

// ---------- Blocks ----------

const FENCE_OPEN = /^\s*(`{3,})\s*([\w+#.-]*)\s*$/
const FENCE_CLOSE = /^\s*(`{3,})\s*$/
const HEADING = /^(#{1,6})\s+(.*)$/
const QUOTE = /^>(?:\s(.*))?$/
const LIST_ITEM = /^(\s*)(?:([-*+])|(\d{1,9})\.)\s+(.*)$/

const indentOf = (spaces) => spaces.replace(/\t/g, '    ').length

function listItem(line) {
  const match = LIST_ITEM.exec(line)
  if (!match) return null
  return { indent: indentOf(match[1]), ordered: match[3] !== undefined, start: match[3] ? Number(match[3]) : 1, text: match[4] }
}

// A line that starts a block of its own (and so ends a paragraph or a quote).
const startsBlock = (line) => FENCE_OPEN.test(line) || HEADING.test(line) || QUOTE.test(line) || LIST_ITEM.test(line)

// Paragraphs (blank lines split them, single line breaks stay), ``` code blocks, ## and ### headings,
// > quotes, and - or 1. lists (nested by indenting). An unclosed fence runs to the end as code.
//   { type: 'paragraph' | 'quote', text }  { type: 'heading', level: 2 | 3, text }
//   { type: 'code', lang, text }  { type: 'list', ordered, start, items: [{ text, list? }] }
export function parseBody(body) {
  const lines = String(body ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
  const blocks = []
  let open = null // the paragraph, quote or list still taking lines
  let stack = [] // the open list levels: { indent, list }

  const close = () => {
    if (open && open.type !== 'list') {
      const text = open.lines.join('\n').trim()
      if (text) blocks.push({ type: open.type, text })
    }
    open = null
    stack = []
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]

    const fence = FENCE_OPEN.exec(line)
    if (fence) {
      close()
      const code = []
      let end = index + 1
      while (end < lines.length) {
        const closing = FENCE_CLOSE.exec(lines[end])
        if (closing && closing[1].length >= fence[1].length) break
        code.push(lines[end])
        end += 1
      }
      blocks.push({ type: 'code', lang: fence[2].toLowerCase(), text: code.join('\n') })
      index = end
      continue
    }

    if (line.trim() === '') {
      // A blank line between two items keeps the list going.
      if (open?.type === 'list') {
        let next = index + 1
        while (next < lines.length && lines[next].trim() === '') next += 1
        if (next < lines.length && listItem(lines[next])) continue
      }
      close()
      continue
    }

    const heading = HEADING.exec(line)
    if (heading) {
      close()
      const text = heading[2].trim()
      if (text) blocks.push({ type: 'heading', level: heading[1].length <= 2 ? 2 : 3, text })
      continue
    }

    const quote = QUOTE.exec(line)
    if (quote) {
      if (open?.type !== 'quote') {
        close()
        open = { type: 'quote', lines: [] }
      }
      open.lines.push(quote[1] ?? '')
      continue
    }

    const item = listItem(line)
    if (item) {
      addListItem(item)
      continue
    }

    // A plain line: more of the open paragraph, quote or list item, or a new paragraph.
    if (open?.type === 'list') {
      const last = stack.at(-1).list.items.at(-1)
      last.text += `\n${line.trim()}`
    } else if (open) open.lines.push(line)
    else open = { type: 'paragraph', lines: [line] }
  }
  close()
  return blocks

  function addListItem(item) {
    const entry = { text: item.text }
    if (open?.type !== 'list') {
      close()
      const list = { type: 'list', ordered: item.ordered, start: item.start, items: [entry] }
      blocks.push(list)
      open = list
      stack = [{ indent: item.indent, list }]
      return
    }
    while (stack.length > 1 && item.indent < stack.at(-1).indent) stack.pop()
    const top = stack.at(-1)
    if (item.indent >= top.indent + 2) {
      // Deeper than the item above it: a list inside that item.
      const parent = top.list.items.at(-1)
      parent.list = { ordered: item.ordered, start: item.start, items: [entry] }
      stack.push({ indent: item.indent, list: parent.list })
    } else if (stack.length === 1 && item.ordered !== top.list.ordered) {
      // Switching between - and 1. at the top starts a new list.
      open = null
      addListItem(item)
    } else top.list.items.push(entry)
  }
}

// ---------- Inline ----------

const ESCAPABLE = /[!-/:-@[-`{-~]/
const CHAR_REF = /^&#(?:(\d{1,7})|[xX]([\da-fA-F]{1,6}));/
const SPECIAL = /[\\&`[*_~]/
const isSpace = (char) => char === undefined || /\s/u.test(char)
const isPunct = (char) => char !== undefined && /[\p{P}\p{S}]/u.test(char)
const SAFE_LINK = /^(https?:\/\/[^\s/?#]+|mailto:[^\s@]+@\S+)/i

function charRef(digits, hex) {
  const code = digits !== undefined ? Number(digits) : Number.parseInt(hex, 16)
  return code === 0 || (code >= 0xd800 && code <= 0xdfff) || code > 0x10ffff ? '\uFFFD' : String.fromCodePoint(code)
}

// Backslash escapes and numeric references, for link addresses.
function unescape(text) {
  return text.replace(/\\([!-/:-@[-`{-~])|&#(?:(\d{1,7})|[xX]([\da-fA-F]{1,6}));/g, (_, escaped, digits, hex) => escaped ?? charRef(digits, hex))
}

// The address a link may point to, or null: only web and mail links, never javascript: or data:.
export function safeHref(value) {
  const href = String(value ?? '').trim()
  return SAFE_LINK.test(href) && !/[\s<>"]/.test(href) ? href : null
}

// What someone typed in the link box, as an address to save, or null: example.com gets https://,
// a bare email gets mailto:.
export function linkAddress(value) {
  const typed = String(value ?? '').trim()
  if (/^[a-z][a-z\d+.-]*:/i.test(typed)) return safeHref(typed)
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(typed)) return safeHref(`mailto:${typed}`)
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]\S*)?$/.test(typed)) return safeHref(`https://${typed}`)
  return null
}

// [label](address "title") starting at `start` (a "["), or null.
function readLink(source, start) {
  let depth = 0
  let index = start
  for (; index < source.length; index += 1) {
    const char = source[index]
    if (char === '\\') index += 1
    else if (char === '[') depth += 1
    else if (char === ']') {
      depth -= 1
      if (depth === 0) break
    }
  }
  if (depth !== 0 || source[index + 1] !== '(') return null
  const label = source.slice(start + 1, index)
  let at = index + 2
  while (/[ \t]/.test(source[at] ?? '')) at += 1
  let address = ''
  if (source[at] === '<') {
    const end = source.slice(at + 1).search(/(?<!\\)>/)
    if (end < 0) return null
    address = source.slice(at + 1, at + 1 + end)
    at += end + 2
  } else {
    let parens = 0
    const from = at
    for (; at < source.length; at += 1) {
      const char = source[at]
      if (char === '\\' && at + 1 < source.length && !/\s/.test(source[at + 1])) at += 1
      else if (/\s/.test(char)) break
      else if (char === '(') parens += 1
      else if (char === ')') {
        if (parens === 0) break
        parens -= 1
      }
    }
    address = source.slice(from, at)
  }
  // An optional title, which the page does not show.
  const title = /^\s+(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\((?:\\.|[^()\\])*\))/.exec(source.slice(at))
  if (title) at += title[0].length
  while (/[ \t]/.test(source[at] ?? '')) at += 1
  if (source[at] !== ')') return null
  return { label, href: unescape(address), end: at + 1 }
}

// The flat run of a paragraph: text, code spans, links, and the *, _ and ~ runs still to be paired.
function tokenize(source, inLink) {
  const tokens = []
  const text = (value) => {
    const last = tokens.at(-1)
    if (last?.type === 'text') last.text += value
    else tokens.push({ type: 'text', text: value })
  }
  let index = 0
  while (index < source.length) {
    const char = source[index]
    if (char === '\\') {
      const next = source[index + 1]
      if (next !== undefined && ESCAPABLE.test(next)) {
        text(next)
        index += 2
      } else if (next === '\n') {
        text('\n')
        index += 2
      } else {
        text(char)
        index += 1
      }
      continue
    }
    if (char === '&') {
      const ref = CHAR_REF.exec(source.slice(index))
      if (ref) {
        text(charRef(ref[1], ref[2]))
        index += ref[0].length
      } else {
        text(char)
        index += 1
      }
      continue
    }
    if (char === '`') {
      let run = index
      while (source[run] === '`') run += 1
      const fence = source.slice(index, run)
      // The closing run must be exactly as long as the opening one.
      const pattern = new RegExp(`(?<!\`)${fence}(?!\`)`, 'g')
      pattern.lastIndex = run
      const closing = pattern.exec(source)
      if (closing) {
        let code = source.slice(run, closing.index).replace(/\n/g, ' ')
        if (code.length > 2 && code.startsWith(' ') && code.endsWith(' ') && code.trim()) code = code.slice(1, -1)
        tokens.push({ type: 'code', text: code })
        index = closing.index + fence.length
      } else {
        text(fence)
        index = run
      }
      continue
    }
    if (char === '[' && !inLink) {
      const link = readLink(source, index)
      if (link) {
        const href = safeHref(link.href)
        const children = parseInline(link.label, true)
        // A link to anywhere else keeps its words, not the address.
        if (href) tokens.push({ type: 'link', href, children })
        else tokens.push(...children)
        index = link.end
        continue
      }
      text(char)
      index += 1
      continue
    }
    if (char === '*' || char === '_' || char === '~') {
      let run = index
      while (source[run] === char) run += 1
      const before = source[index - 1]
      const after = source[run]
      const leftFlanking = !isSpace(after) && (!isPunct(after) || isSpace(before) || isPunct(before))
      const rightFlanking = !isSpace(before) && (!isPunct(before) || isSpace(after) || isPunct(after))
      // An underscore inside a word (snake_case) never formats.
      const canOpen = char === '_' ? leftFlanking && (!rightFlanking || isPunct(before)) : leftFlanking
      const canClose = char === '_' ? rightFlanking && (!leftFlanking || isPunct(after)) : rightFlanking
      tokens.push({ type: 'delim', char, count: run - index, length: run - index, canOpen, canClose })
      index = run
      continue
    }
    const rest = source.slice(index + 1).search(SPECIAL)
    const end = rest < 0 ? source.length : index + 1 + rest
    text(source.slice(index, end))
    index = end
  }
  return tokens
}

// CommonMark's rule of 3: a run that can both open and close pairs only when the lengths allow it.
function canPair(opener, closer) {
  if (opener.char !== closer.char || !opener.canOpen || opener.count === 0) return false
  if (opener.char === '~') return true
  if ((opener.canClose || closer.canOpen) && (opener.length + closer.length) % 3 === 0) {
    return opener.length % 3 === 0 && closer.length % 3 === 0
  }
  return true
}

// Pairs the delimiter runs into bold, italic, strike and underline (each closer with the nearest
// opener before it), then turns whatever is left back into text.
function pairDelimiters(tokens) {
  let index = 0
  while (index < tokens.length) {
    const closer = tokens[index]
    if (closer.type !== 'delim' || !closer.canClose || closer.count === 0) {
      index += 1
      continue
    }
    let at = index - 1
    while (at >= 0 && !(tokens[at].type === 'delim' && canPair(tokens[at], closer))) at -= 1
    if (at < 0) {
      index += 1
      continue
    }
    const opener = tokens[at]
    const strong = opener.count >= 2 && closer.count >= 2
    const used = strong ? 2 : 1
    const type = opener.char === '~' ? (strong ? 'strike' : 'underline') : strong ? 'bold' : 'italic'
    // Runs between the two that found no partner stay as plain text.
    const inner = tokens.slice(at + 1, index).map((token) => (token.type === 'delim' ? { type: 'text', text: token.char.repeat(token.count) } : token))
    opener.count -= used
    closer.count -= used
    tokens.splice(at + 1, index - at - 1, { type, children: mergeText(inner) })
    index = at + 2
    if (opener.count === 0) {
      tokens.splice(at, 1)
      index -= 1
    }
    if (closer.count === 0) tokens.splice(index, 1)
  }
  return mergeText(tokens.map((token) => (token.type === 'delim' ? { type: 'text', text: token.char.repeat(token.count) } : token)))
}

function mergeText(nodes) {
  const merged = []
  for (const node of nodes) {
    const last = merged.at(-1)
    if (node.type === 'text' && last?.type === 'text') last.text += node.text
    else if (node.type !== 'text' || node.text) merged.push(node.type === 'text' ? { ...node } : node)
  }
  return merged
}

// One paragraph's inline Markdown as a tree:
//   { type: 'text' | 'code', text }  { type: 'link', href, children }
//   { type: 'bold' | 'italic' | 'strike' | 'underline', children }
export function parseInline(source, inLink = false) {
  return pairDelimiters(tokenize(String(source ?? ''), inLink))
}

// The words of an inline tree, with every mark taken off.
export function inlineText(nodes) {
  return nodes.map((node) => (node.children ? inlineText(node.children) : node.text)).join('')
}

// The words of every block but code, for excerpts and search snippets.
export function bodyText(body) {
  const words = []
  const addList = (list) => {
    for (const item of list.items) {
      words.push(inlineText(parseInline(item.text)))
      if (item.list) addList(item.list)
    }
  }
  for (const block of parseBody(body)) {
    if (block.type === 'code') continue
    if (block.type === 'list') addList(block)
    else words.push(inlineText(parseInline(block.text)))
  }
  return words.join(' ')
}

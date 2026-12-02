import { CodeNode } from '@lexical/code'
import { LinkNode } from '@lexical/link'
import { ListItemNode, ListNode } from '@lexical/list'
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  CODE,
  INLINE_CODE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  LINK,
  ORDERED_LIST,
  QUOTE,
  STRIKETHROUGH,
  UNORDERED_LIST,
} from '@lexical/markdown'
import { $createHeadingNode, $isHeadingNode, $isQuoteNode, HeadingNode, QuoteNode } from '@lexical/rich-text'

// Articles are stored as Markdown (shared/article-markdown.js reads it for the article page). These
// transformers are the exact subset the editor writes and reads back, nothing more.

// The page title is the only h1, so "# " and "## " both make a section heading (h2), "### " and
// deeper a subheading (h3). They go out as "## " and "### ".
export const HEADING = {
  dependencies: [HeadingNode],
  export: (node, exportChildren) => {
    if (!$isHeadingNode(node)) return null
    return `${node.getTag() === 'h3' ? '###' : '##'} ${exportChildren(node)}`
  },
  regExp: /^(#{1,6})\s/,
  replace: (parentNode, children, match, isImport) => {
    // A quote holds inline text only: a heading typed inside one stays text (as Lexical's own does).
    if (!isImport && $isQuoteNode(parentNode)) return false
    const node = $createHeadingNode(match[1].length <= 2 ? 'h2' : 'h3')
    node.append(...children)
    parentNode.replace(node)
    if (!isImport) node.select(0, 0)
  },
  triggerOnEnter: true,
  type: 'element',
}

// Markdown has no underline. A single tilde is ours: the export escapes every typed "~" as "\~", so
// only the editor can write one, and "c++" or "i++" in an article never turn into formatting.
export const UNDERLINE = { format: ['underline'], tag: '~', type: 'text-format' }
// Struck through and underlined at once goes out as ~~~text~~~.
export const STRIKE_UNDERLINE = { format: ['strikethrough', 'underline'], tag: '~~~', type: 'text-format' }

// Longer tags before the shorter ones that start the same way; inline code first, so nothing inside
// it ever turns into formatting.
export const ARTICLE_TRANSFORMERS = [
  HEADING,
  QUOTE,
  UNORDERED_LIST,
  ORDERED_LIST,
  CODE,
  INLINE_CODE,
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  STRIKE_UNDERLINE,
  STRIKETHROUGH,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  UNDERLINE,
  LINK,
]

export const ARTICLE_NODES = [HeadingNode, QuoteNode, ListNode, ListItemNode, CodeNode, LinkNode]

// Call inside editor.update(): the editor's content becomes this Markdown.
export function $importArticle(markdown) {
  $convertFromMarkdownString(String(markdown ?? '').replace(/\r\n?/g, '\n'), ARTICLE_TRANSFORMERS)
}

// Call inside editor.read() / editorState.read(): the content as Markdown, the way it is saved.
export function $exportArticle() {
  return $convertToMarkdownString(ARTICLE_TRANSFORMERS)
}

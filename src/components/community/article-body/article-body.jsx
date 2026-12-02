import { parseBody, parseInline } from '../../../../shared/article-markdown.js'
import { useT } from '../../../lib/i18n/I18nProvider.jsx'

// An article's Markdown (shared/article-markdown.js) as React elements. Everything is a text node or
// an element made here: an article can never put HTML on the page, whatever its author types, and its
// links only go to web or mail addresses.

const MARKS = {
  bold: (children, key) => (
    <strong key={key} className="font-bold">
      {children}
    </strong>
  ),
  italic: (children, key) => <em key={key}>{children}</em>,
  strike: (children, key) => <s key={key}>{children}</s>,
  underline: (children, key) => (
    <u key={key} className="underline-offset-2">
      {children}
    </u>
  ),
}

function inline(nodes) {
  return nodes.map((node, index) => {
    if (node.type === 'text') return node.text
    if (node.type === 'code') {
      // Same font as the sentence around it: code names only get weight, never a font switch.
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: pieces of one fixed paragraph
        <code key={index} className="font-sans font-semibold text-ink">
          {node.text}
        </code>
      )
    }
    if (node.type === 'link') {
      return (
        <a
          // biome-ignore lint/suspicious/noArrayIndexKey: pieces of one fixed paragraph
          key={index}
          href={node.href}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          className="text-primary underline underline-offset-2 hover:text-ink"
        >
          {inline(node.children)}
        </a>
      )
    }
    return MARKS[node.type](inline(node.children), index)
  })
}

const Inline = ({ text }) => inline(parseInline(text))

function List({ list }) {
  const Tag = list.ordered ? 'ol' : 'ul'
  return (
    <Tag start={list.ordered && list.start !== 1 ? list.start : undefined} className={`space-y-1.5 pl-6 ${list.ordered ? 'list-decimal' : 'list-disc'} marker:text-muted`}>
      {list.items.map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: items of one fixed list
        <li key={index} className="whitespace-pre-line break-words pl-1">
          <Inline text={item.text} />
          {item.list && (
            <div className="mt-1.5">
              <List list={item.list} />
            </div>
          )}
        </li>
      ))}
    </Tag>
  )
}

function Block({ block }) {
  switch (block.type) {
    case 'code':
      return (
        <figure className="border-2 border-ink bg-white shadow-pixel-secondary">
          {block.lang && <figcaption className="border-b-2 border-ink bg-secondary-soft px-3 py-1 font-label text-[10px] text-secondary">{block.lang}</figcaption>}
          <pre className="overflow-x-auto p-4 font-mono text-sm leading-relaxed">
            <code>{block.text}</code>
          </pre>
        </figure>
      )
    case 'heading':
      return block.level === 2 ? (
        <h2 className="pt-2 font-pixel text-2xl font-bold leading-tight text-ink">
          <Inline text={block.text} />
        </h2>
      ) : (
        <h3 className="pt-1 text-xl font-bold leading-snug text-ink">
          <Inline text={block.text} />
        </h3>
      )
    case 'quote':
      return (
        <blockquote className="whitespace-pre-line break-words border-l-2 border-primary pl-4 text-muted">
          <Inline text={block.text} />
        </blockquote>
      )
    case 'list':
      return <List list={block} />
    default:
      return (
        <p className="whitespace-pre-line break-words">
          <Inline text={block.text} />
        </p>
      )
  }
}

export default function ArticleBody({ body }) {
  const t = useT()
  const blocks = parseBody(body)
  if (!blocks.length) return <p className="text-muted">{t('notes.articles.empty')}</p>
  return (
    <div className="space-y-5 text-lg leading-relaxed text-ink">
      {blocks.map((block, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: blocks of one fixed body
        <Block key={index} block={block} />
      ))}
    </div>
  )
}

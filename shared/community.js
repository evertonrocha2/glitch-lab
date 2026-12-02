import { bodyText } from './article-markdown.js'

// Community articles: rules shared by the API (which enforces them) and the pages (which hint at them).
// query: longest search, articlesPerDay / commentsPerDay: publishing limits, pageSize: articles per page.
export const COMMUNITY_LIMITS = {
  title: 120,
  body: 12000,
  tags: 5,
  tag: 24,
  comment: 2000,
  query: 80,
  articlesPerDay: 5,
  commentsPerDay: 40,
  pageSize: 10,
}

export const SORTS = [
  { id: 'new', label: 'New' },
  { id: 'top', label: 'Top likes' },
  { id: 'valid', label: 'Most valid' },
]
export const SORT_IDS = SORTS.map((sort) => sort.id)

export const RATINGS = ['valid', 'bad']

const TAG_CHARS = /^[a-z0-9][a-z0-9-]*$/

// A message saying what's wrong with one tag, or null when it's fine.
export function tagProblem(tag) {
  if (tag.length > COMMUNITY_LIMITS.tag) return `Keep each tag up to ${COMMUNITY_LIMITS.tag} characters.`
  if (!TAG_CHARS.test(tag)) return 'Tags use only lowercase letters, numbers and -.'
  return null
}

// "JavaScript, loops #react" or an array of words: trimmed, lowercase, no leading #, no repeats.
export function parseTags(value) {
  const words = Array.isArray(value) ? value : String(value ?? '').split(/[\s,]+/)
  const tags = words.map((word) => String(word).trim().toLowerCase().replace(/^#+/, '')).filter(Boolean)
  return [...new Set(tags)]
}

// The body is Markdown (see article-markdown.js): parseBody splits it into blocks for the pages.
export { parseBody } from './article-markdown.js'

// The first words of the prose (code blocks and Markdown marks left out), for list cards.
export function excerpt(body, max = 220) {
  const prose = bodyText(body).replace(/\s+/g, ' ').trim()
  if (prose.length <= max) return prose
  return `${prose.slice(0, max).replace(/\s+\S*$/, '')}…`
}

// Search text: letters, numbers, spaces and a few code-ish symbols, so it is safe to put in any filter.
export function cleanQuery(value) {
  if (typeof value !== 'string') return ''
  return value
    .replace(/[^\p{L}\p{N} _.@#+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, COMMUNITY_LIMITS.query)
    .trim()
}

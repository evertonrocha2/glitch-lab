// @vitest-environment node
import { expect, it } from 'vitest'
import { bodyText, inlineText, linkAddress, parseBody, parseInline, safeHref } from '../../shared/article-markdown.js'

const text = (value) => ({ type: 'text', text: value })

it('reads old plain text articles the way they always read', () => {
  const body = 'First line\nsame paragraph\n\n\nSecond `x.y` here\n\n```js\nconst a = {}\n\nconsole.log(a.b)\n```\nAfter'
  expect(parseBody(body)).toEqual([
    { type: 'paragraph', text: 'First line\nsame paragraph' },
    { type: 'paragraph', text: 'Second `x.y` here' },
    { type: 'code', lang: 'js', text: 'const a = {}\n\nconsole.log(a.b)' },
    { type: 'paragraph', text: 'After' },
  ])
  expect(parseInline('i++ and ++j in c++, snake_case_name, a * b * c, 2 * 3, ~/home')).toEqual([text('i++ and ++j in c++, snake_case_name, a * b * c, 2 * 3, ~/home')])
})

it('reads headings, quotes and lists', () => {
  const body = '# Big\n\n## Section\n\n### Sub\n\n#### Deep\n\n> said\n> twice\nlazy\n\n- a\n- b\n    - nested\n- c\ncontinued\n\n1. one\n2. two\n\n3. three\n\n7. seven'
  expect(parseBody(body)).toEqual([
    { type: 'heading', level: 2, text: 'Big' },
    { type: 'heading', level: 2, text: 'Section' },
    { type: 'heading', level: 3, text: 'Sub' },
    { type: 'heading', level: 3, text: 'Deep' },
    { type: 'quote', text: 'said\ntwice\nlazy' },
    {
      type: 'list',
      ordered: false,
      start: 1,
      items: [{ text: 'a' }, { text: 'b', list: { ordered: false, start: 1, items: [{ text: 'nested' }] } }, { text: 'c\ncontinued' }],
    },
    { type: 'list', ordered: true, start: 1, items: [{ text: 'one' }, { text: 'two' }, { text: 'three' }, { text: 'seven' }] },
  ])
})

it('ends a paragraph where a block starts and splits - from 1. lists', () => {
  expect(parseBody('Steps:\n- a\n1. b\n#hashtag stays text')).toEqual([
    { type: 'paragraph', text: 'Steps:' },
    { type: 'list', ordered: false, start: 1, items: [{ text: 'a' }] },
    { type: 'list', ordered: true, start: 1, items: [{ text: 'b\n#hashtag stays text' }] },
  ])
})

it('closes a fence only with one at least as long', () => {
  expect(parseBody('````\n```\ninside\n```\n````')).toEqual([{ type: 'code', lang: '', text: '```\ninside\n```' }])
  expect(parseBody('Look:\n```\nx = 1')).toEqual([
    { type: 'paragraph', text: 'Look:' },
    { type: 'code', lang: '', text: 'x = 1' },
  ])
})

it('reads bold, italic, strike, underline and inline code', () => {
  expect(parseInline('**b** *i* _i_ __b__ ~~s~~ ~u~ `c` ***bi*** ~~~su~~~')).toEqual([
    { type: 'bold', children: [text('b')] },
    text(' '),
    { type: 'italic', children: [text('i')] },
    text(' '),
    { type: 'italic', children: [text('i')] },
    text(' '),
    { type: 'bold', children: [text('b')] },
    text(' '),
    { type: 'strike', children: [text('s')] },
    text(' '),
    { type: 'underline', children: [text('u')] },
    text(' '),
    { type: 'code', text: 'c' },
    text(' '),
    { type: 'italic', children: [{ type: 'bold', children: [text('bi')] }] },
    text(' '),
    { type: 'underline', children: [{ type: 'strike', children: [text('su')] }] },
  ])
  expect(parseInline('**bold *both*** after')).toEqual([{ type: 'bold', children: [text('bold '), { type: 'italic', children: [text('both')] }] }, text(' after')])
})

it('keeps formatting out of code and escaped characters', () => {
  expect(parseInline('`**not bold**` and \\*literal\\* and `` a`b ``')).toEqual([
    { type: 'code', text: '**not bold**' },
    text(' and *literal* and '),
    { type: 'code', text: 'a`b' },
  ])
  expect(parseInline('arr&#91;0&#93; &#60;div> &amp;')).toEqual([text('arr[0] <div> &amp;')])
  expect(parseInline('a lone ` tick and ** stars')).toEqual([text('a lone ` tick and ** stars')])
})

it('reads links, and keeps only web and mail addresses', () => {
  expect(parseInline('see [the **docs**](https://x.dev/a_\\(b\\) "Title") now')).toEqual([
    text('see '),
    { type: 'link', href: 'https://x.dev/a_(b)', children: [text('the '), { type: 'bold', children: [text('docs')] }] },
    text(' now'),
  ])
  expect(parseInline('[mail](mailto:a@b.co)')[0]).toMatchObject({ type: 'link', href: 'mailto:a@b.co' })
  expect(parseInline('[click](javascript:alert(1)) [data](data:text/html,x) [rel](/admin)')).toEqual([text('click data rel')])
  expect(parseInline('[not a link] (x)')).toEqual([text('[not a link] (x)')])
  expect(safeHref(' https://ok.dev ')).toBe('https://ok.dev')
  expect(safeHref('JaVaScRiPt:alert(1)')).toBeNull()
})

it('never lets markup through as anything but text', () => {
  const nodes = parseInline('<script>alert(1)</script> <img src=x onerror=alert(1)>')
  expect(nodes).toEqual([text('<script>alert(1)</script> <img src=x onerror=alert(1)>')])
})

it('gives the plain words of a body', () => {
  expect(inlineText(parseInline('**a** [b](https://c.dev) `d`'))).toBe('a b d')
  expect(bodyText('## Head\n\n- one\n    - two\n\n```\ncode\n```\n\n> quote')).toBe('Head one two quote')
})

it('turns what was typed in the link box into a safe address', () => {
  expect(linkAddress('https://x.dev/a?b=1#c')).toBe('https://x.dev/a?b=1#c')
  expect(linkAddress(' example.com/guide ')).toBe('https://example.com/guide')
  expect(linkAddress('ada@mail.com')).toBe('mailto:ada@mail.com')
  expect(linkAddress('javascript:alert(1)')).toBeNull()
  expect(linkAddress('data:text/html,x')).toBeNull()
  expect(linkAddress('just words')).toBeNull()
  expect(linkAddress('https://')).toBeNull()
})

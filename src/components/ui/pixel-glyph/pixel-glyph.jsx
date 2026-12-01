// Small pixel icons drawn from rows of '#', in the text's color. They replace the old text marks
// ("> " before a kicker, ">" on a submenu): a drawn icon reads as part of the kit, a typed ">" didn't.
//   rune: a four point spark, before section and page kickers.
//   chevron: points right (rotate it for open/closed); chevronLeft: back.
//   arrow: a pixel arrow for buttons that go somewhere.
//   bolt: what broke (before a symptom or an error).
//   tick: a check mark (right answer, done).
//   dice: a die (random). heart: hit points.
//   cursor: a block cursor, for inputs that look like a console.
const GLYPHS = {
  rune: ['...#...', '...#...', '..###..', '###.###', '..###..', '...#...', '...#...'],
  chevron: ['##...', '.##..', '..##.', '...##', '..##.', '.##..', '##...'],
  chevronLeft: ['...##', '..##.', '.##..', '##...', '.##..', '..##.', '...##'],
  arrow: ['....#...', '....##..', '#######.', '########', '#######.', '....##..', '....#...'],
  bolt: ['...###', '..###.', '.###..', '######', '..###.', '.###..', '.##...', '##....'],
  tick: ['......##', '.....##.', '##..##..', '.####...', '..##....'],
  dice: ['#######', '#.....#', '#.#.#.#', '#.....#', '#.#.#.#', '#.....#', '#######'],
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  cursor: ['###', '###', '###', '###', '###', '###', '###'],
}

// One path for all the filled cells: one rect per run of '#' in a row.
function pathOf(rows) {
  let d = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (row[x] !== '#') {
        x += 1
        continue
      }
      let end = x
      while (row[end] === '#') end += 1
      d += `M${x} ${y}h${end - x}v1h${x - end}z`
      x = end
    }
  })
  return d
}

const PATHS = Object.fromEntries(Object.entries(GLYPHS).map(([name, rows]) => [name, { d: pathOf(rows), w: rows[0].length, h: rows.length }]))

export const GLYPH_NAMES = Object.keys(GLYPHS)

export default function PixelGlyph({ name, className = 'size-3' }) {
  const glyph = PATHS[name] ?? PATHS.rune
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${glyph.w} ${glyph.h}`} shapeRendering="crispEdges" className={`inline-block shrink-0 fill-current ${className}`}>
      <path d={glyph.d} />
    </svg>
  )
}

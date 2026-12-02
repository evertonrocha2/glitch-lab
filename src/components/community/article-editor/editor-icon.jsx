// Pixel icons for the article editor's toolbar, drawn from rows of '#' in the text's color.
const ICONS = {
  bold: ['#####.', '##..##', '##..##', '#####.', '##..##', '##..##', '#####.'],
  italic: ['..####', '...##.', '...##.', '..##..', '.##...', '.##...', '####..'],
  underline: ['##..##', '##..##', '##..##', '##..##', '.####.', '......', '######'],
  strike: ['.####.', '##..##', '##....', '######', '....##', '##..##', '.####.'],
  code: ['..#...#..', '.#.....#.', '#.......#', '.#.....#.', '..#...#..'],
  quote: ['##..##.', '##..##.', '.#...#.', '#...#..'],
  bullets: ['##.#####', '........', '##.#####', '........', '##.#####'],
  numbers: ['.#..####', '##......', '.#..####', '.#......', '###.####'],
  link: ['..###..', '.#...#.', '.#...#.', '...#...', '.#...#.', '.#...#.', '..###..'],
  codeBlock: ['#######', '#.....#', '#.#...#', '#..#..#', '#.#.###', '#.....#', '#######'],
}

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

const PATHS = Object.fromEntries(Object.entries(ICONS).map(([name, rows]) => [name, { d: pathOf(rows), w: rows[0].length, h: rows.length }]))

export default function EditorIcon({ name }) {
  const icon = PATHS[name]
  // Each pixel is 2px, whatever the icon's size, so they all share one crisp grid.
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${icon.w} ${icon.h}`} width={icon.w * 2} height={icon.h * 2} shapeRendering="crispEdges" className="shrink-0 fill-current">
      <path d={icon.d} />
    </svg>
  )
}

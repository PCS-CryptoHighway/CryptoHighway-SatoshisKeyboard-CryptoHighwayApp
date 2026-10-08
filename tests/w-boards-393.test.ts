// Web Blok 114 (w-ns-ayrim), part 2: the Leaderboards chip rows at phone width.
// Measured 10-09 at 393 pt (karne/web/w-ns-ayrim/kare-once.json, EN and TR): the FUN lane row did not wrap, its group
// box grew to the row's width, "Merge Fall" broke onto two lines and "PvP Arena" sat past the screen edge (the page
// clips it: document overflow 0, the chip unreachable). One role, every row: the lane rows and the period row are the
// same selector chips.
//   B1 every chip row wraps (flex-wrap) and its group box may shrink to the screen (min-w-0 max-w-full)
//   B2 every chip keeps its label on one line (whitespace-nowrap)
// The frame run (kare.mjs, kare.json) measures it in the browser: every chip visible, one line, EN + TR, 393 and 1280.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const src = readFileSync(join(ROOT, 'src/screens/Leaderboards.tsx'), 'utf8')
// The two selector blocks: the lane groups (LANES.filter) and the periods (['daily', 'weekly', …]).
const block = (from: string, to: string) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)))
const lanes = block('{groups.map((g) => (', '{periodic && (')
const periods = block("{(['daily', 'weekly', 'monthly', 'all'] as const)", '<Info id="boards.periods" />')
const rowBefore = (marker: string) => {
  const i = src.indexOf(marker)
  const open = src.lastIndexOf('<div className="', i)
  return /<div className="([^"]*)"/.exec(src.slice(open))![1]!
}

describe('B1 · the chip rows wrap at phone width', () => {
  it('the lane row and the period row are flex-wrap', () => {
    expect(lanes.length).toBeGreaterThan(0)
    expect(periods.length).toBeGreaterThan(0)
    expect(rowBefore('{LANES.filter((l) => l.group === g)').split(' ')).toContain('flex-wrap')
    expect(rowBefore("{(['daily', 'weekly', 'monthly', 'all'] as const)").split(' ')).toContain('flex-wrap')
  })

  it('a group box shrinks to the screen instead of growing to its row', () => {
    expect(lanes).toMatch(/<div key=\{g\} className="[^"]*\bmin-w-0\b[^"]*\bmax-w-full\b[^"]*">/)
  })
})

describe('B2 · a chip label stays on one line', () => {
  it('every lane and period chip is whitespace-nowrap', () => {
    for (const [name, part] of [['lanes', lanes], ['periods', periods]] as const) {
      const classes = [...part.matchAll(/className=\{`([^`]*rounded-sm border[^`]*)`\}/g)].map((m) => m[1]!)
      expect(classes.length, name).toBeGreaterThan(0)
      for (const c of classes) expect(c.split(' '), name).toContain('whitespace-nowrap')
    }
  })
})

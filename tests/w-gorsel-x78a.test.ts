import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// X78a (X76-W denetimi A1, B1, B2). A2 lives beside the token card's other rules in price-feed.test.ts.
const read = (p: string) => readFileSync(p, 'utf8')
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const p = join(d, n)
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []
})
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

describe('X78a', () => {
  it('A1 a grid that gains columns at a breakpoint has a bounded single column below it', () => {
    const open: string[] = []
    for (const f of walk('src')) {
      for (const m of read(f).matchAll(/className=(?:"|\{?`)([^"`]*)/g)) {
        const c = m[1]!
        if (/(?<![\w:-])grid(?![\w-])/.test(c) && /\b(sm|md|lg|xl):grid-cols-/.test(c) && !/(?<![:\w-])grid-cols-/.test(c)) open.push(`${f}: ${c}`)
      }
    }
    expect(open).toEqual([])
  })

  it('B1 on a touch screen every control answers over 44 x 44, and the info sign opens on release there', () => {
    const css = read('src/styles/app.css')
    expect(css).toMatch(/@media \(pointer: coarse\)/)
    expect(css).toMatch(/width: max\(100%, 44px\);\s*height: max\(100%, 44px\);/)
    const info = read('src/components/info/Info.tsx')
    expect(info).toMatch(/if \(e\.pointerType === 'mouse'\) open\(id, live, liveTitle\)/)
    expect(info).toMatch(/e\.detail !== 0 && pointer\.current !== 'mouse'/)
  })

  it('B2 faint text reads at 4.5:1 on every surface, in both themes; decoration keeps the quiet colour', () => {
    const tokens = read('src/theme/tokens.css')
    const themes = tokens.split('--color-ink:').slice(1)
    expect(themes).toHaveLength(2)
    for (const t of themes) {
      const value = (name: string) => new RegExp(`--color-${name}: (#[0-9a-fA-F]{6})`).exec(`--color-ink:${t}`)![1]!
      for (const bg of ['ink', 'panel', 'panel-2', 'panel-deep']) expect(contrast(value('amber-faint'), value(bg))).toBeGreaterThanOrEqual(4.5)
      expect(contrast(value('amber-rule'), value('panel'))).toBeLessThan(3)
    }
    for (const f of walk('src')) expect(read(f), f).not.toMatch(/\b(decoration|border|stroke|from|bg)-amber-faint/)
  })
})

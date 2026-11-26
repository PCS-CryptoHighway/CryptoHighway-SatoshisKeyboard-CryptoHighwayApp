import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BTCFALL_COLORS_BY_THEME } from '../src/theme/btcfall'
import { PALETTES, type Palette } from '../src/theme/palette'
import { TIER_COLORS_BY_THEME } from '../src/theme/tiers'

// Raw colours live only in the theme homes: every theme's values in @ch/sk-core (theme/), this page's CSS tokens in
// src/theme. Everything else reads a token, so a theme is one file.
const THEME_HOMES = [join('src', 'theme'), join('packages', 'sk-core', 'src', 'theme')]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return THEME_HOMES.includes(path) ? [] : sourceFiles(path)
    return /\.(ts|tsx|css)$/.test(name) ? [path] : []
  })
}

// @ch/sk-core ships inside the same product (the web bundles its source), so its source is read too.
const SOURCES = ['src', 'packages/sk-core/src'].flatMap(sourceFiles).map((file) => ({ file, lines: readFileSync(file, 'utf8').split('\n') }))

function hits(pattern: RegExp): string[] {
  return SOURCES.flatMap(({ file, lines }) =>
    lines.flatMap((line, i) => [...line.matchAll(pattern)].map((m) => `${file}:${i + 1} ${m[0]}`)),
  )
}

// A literal rgb()/rgba() whose channels differ carries a hue; plain black/white/grey is not a theme colour.
function tintedRgb(): string[] {
  return hits(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)[^)]*\)/g).filter((hit) => {
    const [r, g, b] = hit.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/)!.slice(1)
    return !(r === g && g === b)
  })
}

// Old amber-theme leaks in files this slice does not own (W1-tema ownership, WEB-MIMARI-NOTU §8 A).
// Self-closing: the list must match exactly, so fixing one fails this test until its line is removed.
// Line numbers re-measured after the W2 i18n merge (sk-web-birlesim) shifted these files; values unchanged.
const KNOWN_LEAKS = [
  'src/components/agent/RealTxSheet.tsx:131 rgba(255,90,31,0.25)',
  'src/components/fx/TransformCinematic.tsx:78 rgba(255,90,31,0.14)',
  'src/components/fx/TrialEndCinematic.tsx:208 rgba(255,90,31,0.75)',
  'src/screens/Legend.tsx:139 rgba(255,194,51,0.28)',
  'src/screens/Profile.tsx:251 rgba(255,176,0,0.45)', // 239 until Blok 112 (one import line), 240 until Blok 457 (server record), 249 until X151-web (the Link import), 250 until #503 (the X381 tone import)
]

function cssBlock(css: string, opener: string): Record<string, string> {
  const start = css.indexOf(opener)
  expect(start, opener).toBeGreaterThanOrEqual(0)
  const body = css.slice(start + opener.length, css.indexOf('\n}', start))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

const CSS_TO_PALETTE: Record<string, keyof Palette> = {
  '--color-ink': 'ink',
  '--color-panel': 'panel',
  '--color-panel-2': 'panel2',
  '--color-fg': 'fg',
  '--color-amber': 'accent',
  '--color-amber-dim': 'accentDim',
  '--color-amber-faint': 'accentFaint',
  '--color-amber-rule': 'accentRule',
  '--color-data': 'data',
  '--color-data-dim': 'dataDim',
  '--color-ember': 'ember',
  '--color-fire': 'fire',
  '--color-gold': 'gold',
  '--color-compare': 'compare',
  '--color-line': 'line',
}

describe('theme lint', () => {
  it('has no hex colour outside src/theme', () => {
    const long = hits(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6})\b/g)
    const short = hits(/(?<=["'`[(:,_\s])#[0-9a-fA-F]{3,4}(?=["'`\]);,_\s])/g).filter((h) => !h.startsWith(join('src', 'content')))
    expect([...long, ...short]).toEqual([])
  })

  it('has no tinted rgb() outside src/theme except the listed leaks', () => {
    expect(tintedRgb().sort()).toEqual([...KNOWN_LEAKS].sort())
  })

  it('keeps tokens.css and palette.ts equal in both themes', () => {
    const css = readFileSync('src/theme/tokens.css', 'utf8')
    const blocks = { ch: cssBlock(css, '@theme {'), amber: cssBlock(css, '[data-theme="amber"] {') }
    for (const theme of ['ch', 'amber'] as const) {
      for (const [name, key] of Object.entries(CSS_TO_PALETTE)) {
        expect(blocks[theme][name]?.toLowerCase(), `${theme} ${name}`).toBe(String(PALETTES[theme][key]).toLowerCase())
      }
    }
  })

  it('overrides every CH token in the amber theme', () => {
    const css = readFileSync('src/theme/tokens.css', 'utf8')
    const ch = { ...cssBlock(css, '@theme {'), ...cssBlock(css, ':root {') }
    const amber = cssBlock(css, '[data-theme="amber"] {')
    expect(Object.keys(ch).filter((name) => !(name in amber))).toEqual([])
  })

  it('gives every tier a material in both themes', () => {
    expect(Object.keys(TIER_COLORS_BY_THEME.ch).sort()).toEqual(Object.keys(TIER_COLORS_BY_THEME.amber).sort())
  })

  it('gives BTC Fall its canvas colours in both themes, the board from the palette', () => {
    for (const theme of ['ch', 'amber'] as const) {
      const c = BTCFALL_COLORS_BY_THEME[theme]
      expect(c.board, theme).toBe(PALETTES[theme].ink)
      expect(c.tiers.length, theme).toBe(9)
    }
  })
})

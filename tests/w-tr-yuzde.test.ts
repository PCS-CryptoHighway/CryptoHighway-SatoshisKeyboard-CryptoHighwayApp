// W-tr-yuzde (KARAR 62, KARAR 52 i): a percent is written in the app's language. EN 45% · 12.5% · TR %45 · %12,5
// (CLDR tr: the sign comes first). A change carries its sign (fmtPct: +%9,38); a share, a chance or a rate does not
// (fmtPercent). No screen glues "%" after a bare number.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fmtPercent } from '@ch/sk-core/core/format'
import { resources } from '../src/i18n'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []
  })

describe('fmtPercent: an unsigned percent in the app language', () => {
  it('EN after, TR before, the language’s decimal mark', () => {
    expect(fmtPercent(45, 'en')).toBe('45%')
    expect(fmtPercent(45, 'tr')).toBe('%45')
    expect(fmtPercent(12.5, 'en', { min: 1, max: 1 })).toBe('12.5%')
    expect(fmtPercent(12.5, 'tr', { min: 1, max: 1 })).toBe('%12,5')
    expect(fmtPercent(0.0123, 'tr', { min: 3, max: 3 })).toBe('%0,012')
    expect(fmtPercent(1234.5, 'tr', { min: 0, max: 1 })).toBe('%1.234,5')
    expect(fmtPercent(-3, 'tr')).toBe('-%3')
    expect(fmtPercent(-3, 'en')).toBe('-3%')
    expect(fmtPercent(Number.NaN, 'tr')).toBe('—')
  })
})

describe('guard: no "%" glued after a number on a screen', () => {
  // `<number>%` built in code: toFixed(…)%, Math.round(…)%, {v}%, ${…}% — CSS sizes (width/left/top/height) excepted.
  const GLUED = /(toFixed\([^)]*\)\}?%|Math\.round\([^)]*\)\}?%|\{[\w.]+\}%|\$\{[^}]*\}%)/
  const CSS = /\b(width|height|left|top|right|bottom|inset)\b\s*[:=]|style=|animate=|backgroundSize/
  // The info sheets' live rows are written in English as a whole (labels and numbers, `'en'`); a Turkish
  // line for them is a separate slice (W-tr-yuzde rapor).
  const ENGLISH_ROWS = 'src/content/info/live/'

  it('every percent on a screen goes through fmtPercent / fmtPct', () => {
    const bad: string[] = []
    for (const f of files('src')) {
      if (f.startsWith(ENGLISH_ROWS)) continue
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (GLUED.test(l) && !CSS.test(l) && !l.trim().startsWith('//')) bad.push(`${f}:${i + 1}`)
      })
    }
    expect(bad).toEqual([])
  })
})

describe('guard: Turkish catalog lines put "%" first', () => {
  // Kept as written: a typed command the agent reads ("trail 1%"), and an info line mirrored byte for byte from the
  // Server catalog (info.json; its Turkish line is the Server's to change — W-tr-yuzde rapor).
  const KEEP = new Set(['agent:help.orders', 'info:overlay.crate.how.2'])

  it('no Turkish line writes a number or a placeholder followed by "%"', () => {
    const bad = Object.entries(resources.tr).flatMap(([ns, cat]) =>
      Object.entries(cat)
        .filter(([k, v]) => /(\d|\}\})%/.test(v) && !KEEP.has(`${ns}:${k}`))
        .map(([k, v]) => `${ns}:${k} = ${v}`),
    )
    expect(bad).toEqual([])
  })
})

describe('guard: every number a player reads is written in the app language', () => {
  // `toFixed` and `toLocaleString('en-US')` write an English number (1,234.5) on a Turkish page too. Kept: SVG path
  // data and CSS values (not read as text), the presenter panel (English only) and the info sheets' live rows.
  const RAW = /\.toFixed\(|toLocaleString\('en-US'\)/
  const NOT_TEXT = /`\$\{i \? 'L' : 'M'\}|setProperty\(|rgbaCss\(|style=\{/
  const SKIP = ['src/content/info/live/', 'src/presenter/']

  it('no toFixed / en-US number on a screen', () => {
    const bad: string[] = []
    for (const f of files('src')) {
      if (SKIP.some((d) => f.startsWith(d))) continue
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (RAW.test(l) && !NOT_TEXT.test(l) && !l.trim().startsWith('//')) bad.push(`${f}:${i + 1}`)
      })
    }
    expect(bad).toEqual([])
  })
})

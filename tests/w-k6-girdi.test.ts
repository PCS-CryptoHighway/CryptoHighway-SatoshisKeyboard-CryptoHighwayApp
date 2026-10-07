import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { decimalInputChars, parseDecimalInput, toInputText, type MoneyLang } from '@ch/sk-core/core/format'
import { optionalNumber } from '../src/screens/terminal/OrderPanel'
import { setLang } from '../src/i18n'

// W-K6 first commit (K6-TR-BICIM-MIMARI-NOTU-2026-10-07.md §4.1): a typed amount reads both separators. The terminal's
// fields dropped every character but digits and "." — TR "2,99" became 299 (measured in the browser: margin 2,99 → size
// $1.495,00 at 5.0x instead of $14,95), TR "1.234,5" became 1.2345. One parser in @ch/sk-core, every field uses it.

const ROOT = resolve(import.meta.dirname, '..')

// [typed, en, tr] — null means "not a number" (the ticket stays closed, nothing is guessed).
const VECTORS: Array<[string, number | null, number | null]> = [
  // the decimal mark of either language
  ['2.99', 2.99, 2.99],
  ['2,99', 2.99, 2.99],
  ['0,5', 0.5, 0.5],
  ['.5', 0.5, 0.5],
  [',5', 0.5, 0.5],
  ['250', 250, 250],
  // both marks: the last one is decimal, the other groups thousands
  ['1.234,5', 1234.5, 1234.5],
  ['1,234.5', 1234.5, 1234.5],
  ['12.345.678,9', 12345678.9, 12345678.9],
  ['12,345,678.9', 12345678.9, 12345678.9],
  // one mark more than once: grouping only, groups of three
  ['1.234.567', 1234567, 1234567],
  ['1,234,567', 1234567, 1234567],
  ['1.23.4', null, null],
  // the ambiguous case, written down: one mark once before exactly three digits
  //   the language's own decimal mark → decimal; the other language's mark → thousands (how that language writes them)
  ['1,234', 1234, 1.234],
  ['1.234', 1.234, 1234],
  ['0.234', 0.234, 0.234], // a zero lead is never a thousands group
  ['0,234', 0.234, 0.234],
  ['1234,567', 1234.567, 1234.567], // four digits before the mark: not a group
  // typing in progress, spaces, junk
  ['2,', 2, 2],
  ['2.', 2, 2],
  [' 2,99 ', 2.99, 2.99],
  ['1 234,5', 1234.5, 1234.5],
  ['', null, null],
  [',', null, null],
  ['2,,9', null, null],
  ['2.,9', null, null],
  ['-2', null, null],
  ['2e3', null, null],
  ['abc', null, null],
]

describe('parseDecimalInput — both separators, both languages (the vectors are the rule)', () => {
  for (const [typed, en, tr] of VECTORS) {
    it(`${JSON.stringify(typed)} → EN ${en} · TR ${tr}`, () => {
      expect(parseDecimalInput(typed, 'en')).toBe(en)
      expect(parseDecimalInput(typed, 'tr')).toBe(tr)
    })
  }

  it('a number put into a field reads like typing in that language and parses back to itself (presets, TP/SL refill)', () => {
    for (const lang of ['en', 'tr'] as const) for (const n of [83747.7, 250.5, 0.00123, 12, 1234.56]) expect(parseDecimalInput(toInputText(n, lang), lang)).toBe(n)
    expect([toInputText(83747.7, 'tr'), toInputText(83747.7, 'en'), toInputText(Number.NaN, 'tr')]).toEqual(['83747,7', '83747.7', ''])
  })

  it('the field keeps both marks (it never throws the comma away)', () => {
    expect(decimalInputChars('2,99')).toBe('2,99')
    expect(decimalInputChars('$ 1.234,5 USD')).toBe('1.234,5')
    expect(decimalInputChars('-2e3')).toBe('23')
  })

  it('the report case: TR 2,99 is 2.99, a hundredfold away from 299', () => {
    const lang: MoneyLang = 'tr'
    expect(parseDecimalInput('2,99', lang)! * 5).toBeCloseTo(14.95, 10)
    expect(parseDecimalInput('2,99', lang)).not.toBe(299)
  })
})

describe('the terminal reads the field in the app language', () => {
  afterEach(() => setLang('en'))

  it('optionalNumber (TP · SL · trailing stop, ticket and open positions) reads TR and EN', () => {
    setLang('tr')
    expect(optionalNumber('83.450,5')).toBe(83450.5)
    expect(optionalNumber('2,5')).toBe(2.5)
    setLang('en')
    expect(optionalNumber('83,450.5')).toBe(83450.5)
    expect(optionalNumber('2.5')).toBe(2.5)
    expect(optionalNumber('')).toBeNull()
    expect(optionalNumber('0')).toBeNull()
  })

  it('no typed-number field in the web strips the comma any more, and each one reads through the parser', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : /\.tsx?$/.test(n) ? [join(dir, n)] : []))
    const sources = [...files(join(ROOT, 'src')), ...files(join(ROOT, 'packages/sk-core/src'))].map((f) => [f.slice(ROOT.length + 1), readFileSync(f, 'utf8')] as const)
    expect(sources.filter(([, s]) => s.includes('[^0-9.]/g')).map(([f]) => f)).toEqual([])
    const read = (f: string) => sources.find(([n]) => n === f)![1]
    expect(read('src/screens/terminal/OrderPanel.tsx')).toMatch(/onChange\(decimalInputChars\(e\.target\.value\)\)/)
    expect(read('src/screens/terminal/OrderPanel.tsx').match(/parseDecimalInput\(form\.margin, currentLang\(\)\)/g)).toHaveLength(2)
    expect(read('src/screens/terminal/OrderPanel.tsx')).not.toMatch(/(?<![A-Za-z])Number\((?:form\.|s\))/)
    expect(read('src/screens/terminal/PositionPanel.tsx').match(/set\(decimalInputChars\(e\.target\.value\)\)/g)).toHaveLength(2)
    expect(read('src/screens/Vote.tsx')).toMatch(/setLock\(decimalInputChars\(e\.target\.value\)\)/)
    expect(read('src/screens/Vote.tsx')).toMatch(/parseDecimalInput\(lock, currentLang\(\)\)/)
    // Fields filled by the game write the app language too (no String(n) / n.toString() into a field).
    expect(read('src/screens/terminal/PositionPanel.tsx').match(/toInputText\((?:pos|dto)\.(?:tp|sl|trailPct), currentLang\(\)\)/g)).toHaveLength(6)
    expect(read('src/screens/terminal/PositionPanel.tsx')).not.toMatch(/\?\.toString\(\) \?\? ''/)
    expect(read('src/screens/terminal/OrderPanel.tsx')).not.toMatch(/margin: String\(|margin: marginShare\(/)
  })
})

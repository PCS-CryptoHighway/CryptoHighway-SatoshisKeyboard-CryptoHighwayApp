// KARAR 62 multiplier glyph, web (W-info-x): leverage and multipliers in player text are "number + x at the end"
// (3x, 2.5x ATR · TR 2,5x). Same patterns as the Server guard (tests/icerik/carpan-glifi-nobet.test.ts, sk-k6-ek
// 35b1ec0f): no × glued to a number, no leading x (x3), no "the × multiplier"; TR no dotted 1.0x, EN no comma 1,0x.
// Arithmetic "a × b" with spaces on both sides stays free (KARAR 62 b). Every catalog the web ships is read.
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'

const COMMON = {
  gluedGlyph: /\d×|×\d|×\{|\}×/,
  leadingX: /(?<![A-Za-z0-9#_$])x(?:\d+(?:[.,]\d+)?(?![A-Za-z0-9_])|\{\{)/,
  glyphName: /\bthe × multiplier\b|^Afiş × çarpanı/,
}
const FORBIDDEN = {
  en: { ...COMMON, commaMultiplier: /(?<![\d.,])\d+,\d{1,2}x(?![A-Za-z])/ },
  tr: { ...COMMON, dottedMultiplier: /(?<![\d.,])\d+\.\d{1,2}x(?![A-Za-z])/ },
} as const

// Open exceptions, each with its reason: `${lang}:${ns}:${key}`. Empty today.
const EXCEPT: Record<string, string> = {}

describe('KARAR 62: multiplier glyph in every web catalog', () => {
  for (const lang of ['en', 'tr'] as const) {
    it(`${lang}: number first, x last`, () => {
      const bad: string[] = []
      let seen = 0
      for (const [ns, cat] of Object.entries(resources[lang])) {
        for (const [key, value] of Object.entries(cat)) {
          seen += 1
          if (EXCEPT[`${lang}:${ns}:${key}`]) continue
          for (const [name, re] of Object.entries(FORBIDDEN[lang])) if (re.test(value)) bad.push(`${name} ${ns}:${key} = ${value.slice(0, 90)}`)
        }
      }
      expect(seen).toBeGreaterThan(3000)
      expect(bad).toEqual([])
    })
  }

  it('self-test: each pattern catches its own sample and passes the right form', () => {
    expect(COMMON.gluedGlyph.test('0,5× ATR')).toBe(true)
    expect(COMMON.gluedGlyph.test("×3'ten")).toBe(true)
    expect(COMMON.leadingX.test('UP x3')).toBe(true)
    expect(COMMON.leadingX.test('x{{lev}}')).toBe(true)
    expect(COMMON.glyphName.test('the × multiplier')).toBe(true)
    expect(FORBIDDEN.tr.dottedMultiplier.test('1.0x')).toBe(true)
    expect(FORBIDDEN.en.commaMultiplier.test('1,0x')).toBe(true)
    for (const ok of ['UP 3x', '2.5x ATR', '{{lev}}x', '2 × 3', 'max 50x', 'BTCUSDT']) expect(Object.values(COMMON).some((re) => re.test(ok)), ok).toBe(false)
    expect(FORBIDDEN.tr.dottedMultiplier.test('1,0x')).toBe(false)
  })
})

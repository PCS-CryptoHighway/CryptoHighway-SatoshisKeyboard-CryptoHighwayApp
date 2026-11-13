import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'
import { axisPriceFormatter, fmtAmount, fmtAxis, fmtCompact, fmtDecimalString, fmtInt, fmtKeys, fmtMultiplier, fmtNum, fmtNumber, fmtPct, fmtPrice, fmtLeverageText, type MoneyLang } from '@ch/sk-core/core/format'
import { fmtLeverage } from '@ch/sk-core/rules/keyboard'
import { resources } from '../src/i18n'

// W-K6 (K6-TR-BICIM-MIMARI-NOTU-2026-10-07.md §2.3 + §3.2; KARAR 52 a, d, i · KARAR 62): every number the web draws is
// written in the app's language, by one formatter per kind, with the language required. The rules and the vectors are
// the Server's (X192 `sk-x192` 4c038495: sayi.rules.ts + tests/icerik/sayi-vektorleri.json v4); the web keeps a
// byte-for-byte copy in tests/fixtures and checks it against the Server commit when the Server repo is next to it.

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(ROOT, '..', 'Server')
const SHA = '4c038495' // v4 (KARAR 154 a: the 1–1000 price band 3 → 2 digits; 564b6a50 was v3, c676f8ea v2)
const FIXTURE = join(ROOT, 'tests/fixtures/sayi-vektorleri.json')
type Row = { n: number; en: string; tr: string; min?: number; max?: number; hane?: number; s?: string }
const V = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<'sayi' | 'fiyat' | 'yuzde' | 'dize' | 'kaldirac' | 'carpan' | 'eksen', Row[]> & { surum: number }
const LANGS: MoneyLang[] = ['en', 'tr']
const hasServer = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()

describe('the shared vectors (Server sayi-vektorleri.json v4)', () => {
  it.skipIf(!hasServer)(`the copy is the Server's file at ${SHA}, byte for byte`, () => {
    expect(readFileSync(FIXTURE, 'utf8')).toBe(execFileSync('git', ['-C', SERVER, 'show', `${SHA}:tests/icerik/sayi-vektorleri.json`], { encoding: 'utf8' }))
  })

  it('version 4, every group present with its count (number 11 · price 9 · percent 5 · string 5 · leverage 6 · multiplier 4 · axis 5)', () => {
    expect(V.surum).toBe(4)
    expect([V.sayi, V.fiyat, V.yuzde, V.dize, V.kaldirac, V.carpan, V.eksen].map((g) => g.length)).toEqual([11, 9, 5, 5, 6, 4, 5])
    // v3's two edges: the digits come from the exact binary value (toFixed), never from Intl's shortest decimal form.
    expect([fmtNumber(1.005, 'en', { min: 2, max: 2 }), fmtPrice(0.000012345, 'tr')]).toEqual(['1.00', '0,00001234'])
  })

  for (const lang of LANGS) {
    it(`${lang}: number · price · percent · decimal string`, () => {
      for (const r of V.sayi) expect(fmtNumber(r.n, lang, { min: r.min, max: r.max }), JSON.stringify(r)).toBe(r[lang])
      for (const r of V.fiyat) expect(fmtPrice(r.n, lang), JSON.stringify(r)).toBe(r[lang])
      for (const r of V.yuzde) expect(fmtPct(r.n, lang), JSON.stringify(r)).toBe(r[lang])
      for (const r of V.dize) expect(fmtDecimalString(r.s!, lang), JSON.stringify(r)).toBe(r[lang])
    })
    it(`${lang}: leverage (KARAR 62 a, b) and multiplier (62 c) — small ASCII x after the number`, () => {
      for (const r of V.kaldirac) {
        expect(fmtLeverageText(r.n, lang, r.hane), JSON.stringify(r)).toBe(r[lang])
        if (r.hane === 1) expect(fmtLeverage(r.n, lang), JSON.stringify(r)).toBe(r[lang])
      }
      for (const r of V.carpan) expect(fmtMultiplier(r.n, lang, { min: r.min, max: r.max }), JSON.stringify(r)).toBe(r[lang])
    })
    it(`${lang}: chart axis — the formatter a chart gets, digits fixed per chart (K6-b), no "$" (K6-a)`, () => {
      for (const r of V.eksen) {
        expect(fmtAxis(r.n, lang, r.hane!), JSON.stringify(r)).toBe(r[lang])
        expect(axisPriceFormatter(r.hane!, lang)(r.n), JSON.stringify(r)).toBe(r[lang])
      }
    })
  }

  it('ASCII minus everywhere (KARAR 52 d) — every formatter, both languages', () => {
    const out = LANGS.flatMap((l) => [fmtNum(-1234.5, l), fmtInt(-1875, l), fmtPct(-3.8, l), fmtPrice(-150, l), fmtKeys(-21_000_000, l), fmtAmount(-1.25, l), fmtCompact(-12_345, l), fmtAxis(-1.5, l, 2), fmtLeverageText(-1, l)])
    expect(out.filter((s) => s.includes('−'))).toEqual([])
    expect(out.every((s) => s.startsWith('-'))).toBe(true)
  })

  it('compact amounts: EN K/M/B, TR the virtual $ short units (B · Mn · Mr after a no-break space)', () => {
    expect([fmtCompact(950, 'en'), fmtCompact(12_345, 'en'), fmtCompact(4_560_000, 'en'), fmtCompact(1_200_000_000, 'en')]).toEqual(['950', '12.3K', '4.56M', '1.2B'])
    expect([fmtCompact(950, 'tr'), fmtCompact(12_345, 'tr'), fmtCompact(4_560_000, 'tr'), fmtCompact(1_200_000_000, 'tr')]).toEqual(['950', '12,3 B', '4,56 Mn', '1,2 Mr'])
  })
})

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : /\.tsx?$/.test(n) ? [join(dir, n)] : []))
const SOURCES = [...files(join(ROOT, 'src')), ...files(join(ROOT, 'packages/sk-core/src'))].map((f) => ({ file: f.slice(ROOT.length + 1), raw: readFileSync(f, 'utf8') }))
const literals = (file: string, raw: string): string[] => {
  const sf = ts.createSourceFile(file, raw, ts.ScriptTarget.ES2022, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out: string[] = []
  const visit = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) out.push(n.text)
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return out
}

describe('one formatter, the language required — the source keeps to it', () => {
  it('format.ts writes numbers through its own rules: no toLocaleString, no en-US outside the virtual $ Intl', () => {
    const src = readFileSync(join(ROOT, 'packages/sk-core/src/core/format.ts'), 'utf8').replace(/\/\/.*$/gm, '')
    expect(src).not.toMatch(/toLocaleString\(/)
    expect(src.match(/'en-US'/g)).toHaveLength(2) // MONEY_LOCALE + usdFull.en (the virtual $ Intl, KARAR 52)
    expect(src).not.toMatch(/−/)
    // No default language on any number formatter.
    expect(src).not.toMatch(/lang: MoneyLang = /)
  })

  // Web X73-W: the Server `train` group (a verbatim copy, i18n-parite) labels P18's net row «BOUGHT − SOLD / ALINAN −
  // SATILAN»: the operator between two words, no number's sign. Named; a minus on a number stays red.
  const MINUS_OPERATOR: readonly string[] = ['train:p18.kart.buPencereEtiket']
  it('no U+2212 in a string the web writes, nor in its own catalogs (the info mirror is the Server\'s)', () => {
    const hits = SOURCES.flatMap(({ file, raw }) => literals(file, raw).filter((s) => s.includes('−')).map((s) => `${file} → ${s.slice(0, 60)}`))
    for (const lang of ['en', 'tr'] as const) for (const [ns, cat] of Object.entries(resources[lang])) if (ns !== 'info') for (const [k, v] of Object.entries(cat)) if (v.includes('−') && !MINUS_OPERATOR.includes(`${ns}:${k}`)) hits.push(`${lang} ${ns}:${k}`)
    expect(hits).toEqual([])
  }, 60_000)

  it('no hand-written leverage or multiplier: no number glued to "x", no leading "×" (KARAR 62 b, c; the presenter tool aside)', () => {
    const hand = SOURCES.filter(({ file }) => !file.endsWith('core/format.ts') && !file.startsWith('src/presenter/')).flatMap(({ file, raw }) => (raw.replace(/^\s*\/\/.*$/gm, '').match(/\.toFixed\(\d\)\}x|toFixed\(\d\)\s*\+\s*'x'|\)\}x[`'<\s]|×\{/g) ?? []).map((m) => `${file} → ${m}`))
    expect(hand).toEqual([])
  })

  it('both price charts take their axis from applyAxis (one formatter per chart, app locale for time)', () => {
    const read = (f: string) => SOURCES.find((s) => s.file === f)!.raw
    expect(read('src/components/charts/CandleChart.tsx')).toMatch(/applyAxis\(chartRef\.current, series, last\.close, lang, axisRef\.current\)/)
    expect(read('src/screens/terminal/PriceChart.tsx')).toMatch(/applyAxis\(chartRef\.current, series, close, currentLang\(\), axisRef\.current\)/)
    const axis = read('src/components/charts/axis.ts')
    // X208: still one formatter — the plain one, wrapped only to blank round numbers behind a label (and the dev probe)
    expect(axis).toMatch(/priceFormatter: recorded\(series, hideFormatter\(axisPriceFormatter\(digits, lang\), hide\)\)/)
    expect(axis).toMatch(/locale: LOCALE\[lang\]/)
    expect(axis).toMatch(/const digits = priceDigits\(lastClose\)/)
  })
})

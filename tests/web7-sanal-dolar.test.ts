import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fmtPnlUsd, fmtSignedUsd, fmtUsd, fmtUsdShort, type MoneyLang } from '@ch/sk-core/core/format'

// KARAR 52 · web W1 — virtual $ through ONE formatter with the language required (SANAL-DOLAR-ISTEMCI-KURALI.md at the
// project root). The shared vectors are the server's (Server tests/icerik/sanal-dolar-vektorleri.json v2, #506
// `fix/506-sifir-isaret` c344ff82: the isaretli and pnl tables): the copy is pinned here and checked against the Server
// checkout (SK_SERVER_DIR, default ../Server) when it holds that commit.

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '..', 'Server'))
const SHA = 'c344ff82'
type Row = { p1x: number | 'NaN'; en: string; tr: string }
const V = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/sanal-dolar-vektorleri.json'), 'utf8')) as { surum: number; metin: Row[]; isaretli: Row[]; pnl: Row[]; kisa: Row[] }
const usd = (r: Row) => (r.p1x === 'NaN' ? Number.NaN : r.p1x / 100)
const LANGS: MoneyLang[] = ['en', 'tr']
const hasServer = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()

describe('the shared vectors, both languages', () => {
  it('metin (fmtUsd): 9 rows × 2 languages', () => {
    expect(V.metin).toHaveLength(9)
    for (const r of V.metin) for (const l of LANGS) expect(fmtUsd(usd(r), l), `${r.p1x} ${l}`).toBe(r[l])
  })
  it('kisa (fmtUsdShort): 10 rows × 2 languages — floor toward -∞, a negative steps up, TR no-break space', () => {
    expect(V.kisa).toHaveLength(10)
    for (const r of V.kisa) for (const l of LANGS) expect(fmtUsdShort(usd(r), l), `${r.p1x} ${l}`).toBe(r[l])
    // The rule's own examples beyond the table: under $1,000 floored, not rounded ($999.99 → $999; -$999.49 → -$1K).
    expect([fmtUsdShort(999.99, 'en'), fmtUsdShort(-999.49, 'en'), fmtUsdShort(-999.49, 'tr')]).toEqual(['$999', '-$1K', '-$1\u00a0B'])
  })
  it('v2 · isaretli (fmtSignedUsd): 6 rows × 2 languages — + at zero (the rule file)', () => {
    expect(V.surum).toBe(2)
    expect(V.isaretli).toHaveLength(6)
    for (const r of V.isaretli) for (const l of LANGS) expect(fmtSignedUsd(usd(r), l), `${r.p1x} ${l}`).toBe(r[l])
  })
  it('v2 · pnl (fmtPnlUsd): 9 rows × 2 languages — a cent-zero amount unsigned, half a cent away from zero', () => {
    expect(V.pnl).toHaveLength(9)
    for (const r of V.pnl) for (const l of LANGS) expect(fmtPnlUsd(usd(r), l), `${r.p1x} ${l}`).toBe(r[l])
    expect([fmtPnlUsd(-0, 'en'), fmtPnlUsd(-0.004, 'tr'), fmtPnlUsd(0.004, 'en')]).toEqual(['$0.00', '$0,00', '$0.00'])
  })
  it('isaretli (fmtSignedUsd): + at zero and above, ASCII minus, the same separators', () => {
    expect([fmtSignedUsd(0.75, 'en'), fmtSignedUsd(-0.75, 'en'), fmtSignedUsd(0, 'en')]).toEqual(['+$0.75', '-$0.75', '+$0.00'])
    expect([fmtSignedUsd(0.75, 'tr'), fmtSignedUsd(-0.75, 'tr'), fmtSignedUsd(-0.004, 'tr')]).toEqual(['+$0,75', '-$0,75', '+$0,00'])
    expect(fmtSignedUsd(Number.NaN, 'en')).toBe('—')
  })
  it('never U+2212 and never -$0.00 in a virtual $ amount', () => {
    for (const n of [-0, -0.001, -0.75, -1234.5, -1e9]) for (const l of LANGS) for (const f of [fmtUsd, fmtSignedUsd, fmtPnlUsd, fmtUsdShort]) expect(f(n, l)).not.toContain('−')
    expect([fmtUsd(-0, 'en'), fmtUsd(-0.001, 'tr')]).toEqual(['$0.00', '$0,00'])
  })
  it.skipIf(!hasServer)(`the pinned copy is the server's file at ${SHA}, byte for byte`, () => {
    const server = execFileSync('git', ['-C', SERVER, 'show', `${SHA}:tests/icerik/sanal-dolar-vektorleri.json`], { encoding: 'utf8' })
    expect(readFileSync(join(ROOT, 'tests/fixtures/sanal-dolar-vektorleri.json'), 'utf8').trim()).toBe(server.trim())
  })
})

// ── the code: one formatter, the language passed everywhere ───────────────────────────────────────────────────
const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? sourceFiles(join(dir, n)) : /\.tsx?$/.test(n) ? [join(dir, n)] : []))
const SOURCES = ['src', 'packages/sk-core/src'].flatMap((d) => sourceFiles(join(ROOT, d))).map((f) => ({ f: f.slice(ROOT.length + 1), text: readFileSync(f, 'utf8') }))

describe('one formatter in the code', () => {
  it('every virtual $ call passes a language (two arguments)', () => {
    const one: string[] = []
    for (const { f, text } of SOURCES) {
      if (f.endsWith('core/format.ts')) continue
      for (const m of text.matchAll(/\b(fmtUsd|fmtSignedUsd|fmtPnlUsd|fmtUsdShort|p1xToUsd)\(/g)) {
        let depth = 1
        let commas = 0
        let k = m.index! + m[0].length
        while (depth > 0 && k < text.length) {
          const c = text[k]!
          if ('([{'.includes(c)) depth++
          else if (')]}'.includes(c)) depth--
          else if (c === ',' && depth === 1) commas++
          k++
        }
        if (commas === 0 && !/function\s+$/.test(text.slice(Math.max(0, m.index! - 9), m.index))) one.push(`${f}:${text.slice(0, m.index).split('\n').length}`)
      }
    }
    expect(one).toEqual([])
  })
  it('#506 · PnL surfaces print through fmtPnlUsd; fmtSignedUsd only where the signed amount is not a PnL', () => {
    // Transparency's ledger: the economy's net mint/burn flow and the trace rows (not a player's profit or loss).
    const signed = SOURCES.filter(({ f, text }) => !f.endsWith('core/format.ts') && /\bfmtSignedUsd\(/.test(text)).map(({ f }) => f)
    expect(signed).toEqual(['src/screens/Transparency.tsx'])
  })
  it('no hand-written "$" in front of a compact or whole-number amount (virtual $ goes through the formatter)', () => {
    // `$${fmtCompact(` in a template, or `$` then `{fmtCompact(` in JSX text.
    const hits = SOURCES.filter(({ text }) => /\$\$\{fmt(Compact|Int)\(|(?:^[ \t]*|>)\$\{fmt(Compact|Int)\(/m.test(text)).map(({ f }) => f)
    expect(hits).toEqual([])
  })
  it('the formatter itself has no default language and no U+2212', () => {
    const fmt = readFileSync(join(ROOT, 'packages/sk-core/src/core/format.ts'), 'utf8')
    for (const fn of ['fmtUsd', 'fmtSignedUsd', 'fmtPnlUsd', 'fmtUsdShort']) expect(fmt, fn).toMatch(new RegExp(`export function ${fn}\\(usd: number, lang: MoneyLang\\): string`))
    const money = fmt.slice(fmt.indexOf('// ── virtual $'), fmt.indexOf('export function fmtNum('))
    expect(money).not.toContain('MINUS')
    expect(money).not.toContain('−')
  })
})

// ── hand-written text: each language its own way (Server tests/icerik/tr-para-bicimi.test.ts, the same patterns) ──
const TR_FORBIDDEN: Record<string, RegExp> = {
  enGroup: /\$\d{1,3}(?:,\d{3})+/,
  enDecimal: /\$\d+\.\d{1,2}(?!\d)/,
  enShort: /\$\d+(?:[.,]\d+)?[KMB]\b/,
  dollarAfter: /\d \$(?![\w{])/,
  doubleUnit: /\$\d[\d.,]*\s+sanal\s+(?:dolar|\$)|sanal \$ olarak \$/i,
}
const EN_FORBIDDEN: Record<string, RegExp> = {
  trGroup: /\$\d{1,3}(?:\.\d{3})+(?!\d)/,
  trDecimal: /\$\d+,\d{1,2}(?!\d)/,
  trShort: /\$\d+(?:[.,]\d+)?[\s ](?:B|Mn|Mr|Tn)\b/,
  dollarAfter: /\d \$(?![\w{])/,
}
const catalog = (lang: 'en' | 'tr') =>
  readdirSync(join(ROOT, 'src/i18n', lang)).flatMap((f) => Object.entries(JSON.parse(readFileSync(join(ROOT, 'src/i18n', lang, f), 'utf8')) as Record<string, string>).map(([k, v]) => [`${lang}/${f}:${k}`, v] as const))

// The info catalog is the server's text mirrored as it is (scripts/info-tr-al.ts, Server `sk`); the web does not edit it.
// These four approved Turkish lines carried an en-US form at `sk` f7b4404f; Server `sk-sanal-dolar` 07a913da fixed them,
// and the mirror moved past it (fd29bfd7, web canli-dil): the list is empty and only shrinks, so it stays empty.
const SERVER_OWNED_TR: string[] = []

describe('hand-written money in the catalogs', () => {
  it('Turkish text has no en-US money forms (the server-owned list of the info mirror is empty since fd29bfd7)', () => {
    const rows = catalog('tr')
    expect(rows.length).toBeGreaterThan(500)
    const hits = rows.flatMap(([k, v]) => Object.entries(TR_FORBIDDEN).filter(([, re]) => re.test(v)).map(([n]) => `${k} (${n})`))
    expect(hits.filter((h) => !SERVER_OWNED_TR.includes(h))).toEqual([])
    // A listed line that is gone (the mirror moved) leaves the list too.
    expect(SERVER_OWNED_TR.filter((h) => !hits.includes(h))).toEqual([])
  })

  it.skipIf(!hasServer)(`the server already fixed those four at ${SHA}`, () => {
    const group = (g: string) => JSON.stringify(JSON.parse(execFileSync('git', ['-C', SERVER, 'show', `${SHA}:src/content/sk/info-tr/${g}.icerik.tr.json`], { encoding: 'utf8' })))
    for (const g of ['arcade', 'terminal', 'wallet']) for (const [n, re] of Object.entries(TR_FORBIDDEN)) expect(new RegExp(re.source, 'gi').test(group(g)), `${g} ${n}`).toBe(false)
  })
  it('English text has no Turkish money forms', () => {
    const rows = catalog('en')
    expect(rows.length).toBeGreaterThan(2000)
    const hits = rows.flatMap(([k, v]) => Object.entries(EN_FORBIDDEN).filter(([, re]) => re.test(v)).map(([n]) => `${k} (${n})`))
    expect(hits).toEqual([])
  })
  it('self-test: each pattern catches its own example and passes the right form', () => {
    expect(['$10,000', '$0.10', '$2,5M', '1.000 $', '$10.000 sanal dolar'].map((x) => Object.values(TR_FORBIDDEN).some((re) => re.test(x)))).toEqual([true, true, true, true, true])
    expect(['$10.000', '$0,10', '$2,5 Mn', 'sanal $10.000'].some((x) => Object.values(TR_FORBIDDEN).some((re) => re.test(x)))).toBe(false)
    expect(['$1.000', '$0,10', '$1,2 B'].map((x) => Object.values(EN_FORBIDDEN).some((re) => re.test(x)))).toEqual([true, true, true])
    expect(['$1,000', '$0.10', '$1.2K'].some((x) => Object.values(EN_FORBIDDEN).some((re) => re.test(x)))).toBe(false)
  })
})

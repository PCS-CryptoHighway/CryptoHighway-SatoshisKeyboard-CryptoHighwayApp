import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'
import { fmtKeys, fmtKeysNumber, type MoneyLang } from '@ch/sk-core/core/format'
import { resources } from '../src/i18n'
import { serverNote, serverPresent } from './helpers/server'

// Blok 103 (KARAR 52 i · SANAL-DOLAR-ISTEMCI-KURALI.md › SAYI BİÇİMİ "KEYS sabit hane"): a KEYS amount has one look
// everywhere — four fixed decimals, the app's language, " KEYS" after it. iOS `SKKeysBicim` (IOS-k6-birlesim-6
// d51ecb3c) and Server `keysMetni` (engel.rules.ts) write four; the web wrote 0, 1, 2, 3 or 4 by call site (the
// Leaderboards team reward 1, the lane rewards 2). One formatter, no digits argument; the rounding is iOS's: integer
// key units to 0.0001 KEYS, half away from zero, no float, a negative that rounds to zero carries no sign.

const ROOT = resolve(import.meta.dirname, '..')
// X81: the commit is read from git, so any checkout of the iOS repo holds it; the old fixed folder is gone.
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '..', 'IOS'))
const IOS_SHA = 'd51ecb3c'
const IOS_FILE = 'CryptoHighway/SK/Paket/SKPaketServisi.swift'
const LANGS: MoneyLang[] = ['en', 'tr']

// keyUnits → EN · TR (1 KEYS = 1e8 key units).
const V: Array<[number, string, string]> = [
  [21_000_000, '0.2100 KEYS', '0,2100 KEYS'],
  [67_200_000, '0.6720 KEYS', '0,6720 KEYS'],
  [0, '0.0000 KEYS', '0,0000 KEYS'],
  [100_000_000, '1.0000 KEYS', '1,0000 KEYS'],
  [112_049_000_000, '1,120.4900 KEYS', '1.120,4900 KEYS'],
  [2_100_000_000_000_000, '21,000,000.0000 KEYS', '21.000.000,0000 KEYS'],
  [15_000, '0.0002 KEYS', '0,0002 KEYS'], // exactly half: away from zero (float 0.00015 would give 0.0001)
  [14_999, '0.0001 KEYS', '0,0001 KEYS'],
  [4_999, '0.0000 KEYS', '0,0000 KEYS'],
  [-4_999, '0.0000 KEYS', '0,0000 KEYS'], // rounds to zero → no sign
  [-21_000_000, '-0.2100 KEYS', '-0,2100 KEYS'],
  [-15_000, '-0.0002 KEYS', '-0,0002 KEYS'],
]

const hasIos = (() => {
  try {
    execFileSync('git', ['-C', IOS, 'cat-file', '-e', `${IOS_SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()

describe('H1 · one KEYS look: four fixed decimals, the app language (iOS SKKeysBicim)', () => {
  for (const lang of LANGS) {
    it(`${lang}: the vectors`, () => {
      for (const [k, en, tr] of V) expect(fmtKeys(k, lang), String(k)).toBe(lang === 'en' ? en : tr)
      for (const [k, en, tr] of V) expect(fmtKeysNumber(k, lang), String(k)).toBe((lang === 'en' ? en : tr).replace(/ KEYS$/, ''))
    })
  }

  it('not a number → "—", never "NaN KEYS"', () => {
    for (const lang of LANGS) for (const n of [NaN, Infinity]) expect(fmtKeys(n, lang)).toBe('—')
  })

  it('the formatter takes no digits: (keyUnits, lang) only', () => {
    const src = readFileSync(join(ROOT, 'packages/sk-core/src/core/format.ts'), 'utf8')
    const file = ts.createSourceFile('format.ts', src, ts.ScriptTarget.Latest, true)
    const params: Record<string, number> = {}
    file.forEachChild((n) => {
      if (ts.isFunctionDeclaration(n) && n.name && /^fmtKeys/.test(n.name.text)) params[n.name.text] = n.parameters.length
    })
    expect(params).toEqual({ fmtKeys: 2, fmtKeysNumber: 2 })
  })

  it.skipIf(!hasIos)(`iOS ${IOS_SHA} writes four decimals too (SKKeysBicim.hane = 10_000)`, () => {
    const swift = execFileSync('git', ['-C', IOS, 'show', `${IOS_SHA}:${IOS_FILE}`], { encoding: 'utf8' })
    const m = /enum SKKeysBicim[\s\S]*?private static let hane: Int64 = ([\d_]+)/.exec(swift)
    expect(m?.[1]?.replace(/_/g, '')).toBe('10000')
    expect(fmtKeysNumber(1, 'en').split('.')[1]).toHaveLength(Math.log10(10_000))
  })
})

// Every .ts/.tsx under src and the core, tests aside.
function sources(): string[] {
  const out: string[] = []
  const walk = (d: string) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(e) && !/\.test\.|\.d\.ts$/.test(e)) out.push(p)
    }
  }
  walk(join(ROOT, 'src'))
  walk(join(ROOT, 'packages/sk-core/src'))
  return out
}
const FORMAT = join(ROOT, 'packages/sk-core/src/core/format.ts')
const parsed = sources().map((p) => ({ p: relative(ROOT, p), f: ts.createSourceFile(p, readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true, p.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS) }))
function visit(f: ts.SourceFile, fn: (n: ts.Node) => void) {
  const go = (n: ts.Node) => {
    fn(n)
    n.forEachChild(go)
  }
  go(f)
}
// No exception left (Blok 112): the local cutoff record's two-place Server copy closed with Server Blok 105.
const at = (p: string, f: ts.SourceFile, n: ts.Node) => `${p}:${f.getLineAndCharacterOfPosition(n.getStart()).line + 1}`

describe('H2 · KEYS amounts come only from the one formatter (role rule: table, wallet, pack, craft, forge, ⓘ)', () => {
  it('every fmtKeys / fmtKeysNumber call passes (keyUnits, lang) — no digits', () => {
    const bad: string[] = []
    for (const { p, f } of parsed)
      visit(f, (n) => {
        if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && /^fmtKeys(Number)?$/.test(n.expression.text) && n.arguments.length !== 2) bad.push(at(p, f, n))
      })
    expect(bad).toEqual([])
  })

  it('no number glued to a " KEYS" outside the formatter (template `${n} KEYS` or n + " KEYS")', () => {
    const bad: string[] = []
    for (const { p, f } of parsed) {
      if (resolve(ROOT, p) === FORMAT) continue
      visit(f, (n) => {
        if (ts.isTemplateSpan(n) && /^\s*KEYS\b/.test(n.literal.text)) bad.push(at(p, f, n))
        if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken && ts.isStringLiteralLike(n.right) && /^\s*KEYS\b/.test(n.right.text)) bad.push(at(p, f, n))
      })
    }
    expect(bad).toEqual([])
  })

  // A catalog text that writes "{{x}} KEYS" gets x from fmtKeysNumber, at every t() call that fills it.
  const ARGS_KEYS: Record<string, string[]> = {
    'transparency:today.of': ['target'],
    'transparency:today.weak': ['covered', 'need', 'left'],
    'transparency:history.short': ['need', 'left'],
    'transparency:history.covered': ['need'],
  }
  it('the catalog texts with "{{x}} KEYS" are the listed ones (EN + TR)', () => {
    const found = new Set<string>()
    for (const lang of LANGS)
      for (const [ns, table] of Object.entries(resources[lang] as Record<string, Record<string, string>>))
        for (const [k, s] of Object.entries(table)) if (typeof s === 'string' && /\{\{\w+\}\}\s?KEYS/.test(s)) found.add(`${ns}:${k}`)
    // leaderboards:hall.dispute is in the catalog but no screen draws it (only the ⓘ `hall.dispute` builds its own row).
    expect([...found].sort()).toEqual([...Object.keys(ARGS_KEYS), 'leaderboards:hall.dispute'].sort())
    const callers = parsed.flatMap(({ p, f }) => {
      const out: string[] = []
      visit(f, (n) => {
        if (ts.isCallExpression(n) && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0]) && n.arguments[0].text === 'hall.dispute' && p.startsWith('src/screens')) out.push(at(p, f, n))
      })
      return out
    })
    expect(callers).toEqual([])
  })

  it('every t() that fills those texts passes fmtKeysNumber(...) for the KEYS arguments', () => {
    const bad: string[] = []
    let calls = 0
    const src = parsed.find(({ p }) => p === 'src/screens/Transparency.tsx')!
    visit(src.f, (n) => {
      if (!ts.isCallExpression(n) || !ts.isIdentifier(n.expression) || n.expression.text !== 't') return
      const key = n.arguments[0]
      if (!key || !ts.isStringLiteralLike(key) || !ARGS_KEYS[`transparency:${key.text}`]) return
      calls++
      const obj = n.arguments[1]
      for (const name of ARGS_KEYS[`transparency:${key.text}`]!) {
        const prop = obj && ts.isObjectLiteralExpression(obj) ? obj.properties.find((q) => q.name && ts.isIdentifier(q.name) && q.name.text === name) : undefined
        const init = prop && ts.isPropertyAssignment(prop) ? prop.initializer : undefined
        if (!init || !ts.isCallExpression(init) || !ts.isIdentifier(init.expression) || init.expression.text !== 'fmtKeysNumber') bad.push(`${at(src.p, src.f, n)} ${key.text}.${name}`)
      }
    })
    expect(calls).toBe(4)
    expect(bad).toEqual([])
  })

  it('the KEYS figures without the word beside them use the formatter too: emission column, KEYS minted, next payout', () => {
    const src = readFileSync(join(ROOT, 'src/screens/Transparency.tsx'), 'utf8')
    expect(src).toMatch(/emission\.\$\{period\}[\s\S]{0,200}fmtKeysNumber\(/)
    expect(src).toMatch(/t\('ledger\.keysMinted'\), d\.keysMinted == null \? t\('ledger\.notMeasured'\) : fmtKeysNumber\(/)
    expect(src).toMatch(/figure\.keysTreasurySub', \{ n: fmtKeys\(/)
  })
})

// The cutoff record's `summary` is the Server's English line (Server `kesim.rules` kesimOzetMetni(…, 'en'), KEYS at
// four places since Blok 105). The screens draw the reward in the app language from the record's numbers; the local
// record keeps the Server's text (w-odul-kalan C1) with the one formatter — the two-place copy closed in Blok 112.
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const NOTE = serverPresent(SERVER) ? serverNote(SERVER, REF) : ''
const serverKesim = (() => {
  try {
    return execFileSync('git', ['-C', SERVER, 'show', `${REF}:src/features/sk-kesim/kesim.rules.ts`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
})()

describe('H3 · the cutoff reward line: the app language on screen, the Server copy only in the record', () => {
  it('no screen, component or ⓘ draws a cutoff record’s `summary`; the three draw rewardSummary', () => {
    const bad: string[] = []
    for (const { p, f } of parsed) {
      if (p.startsWith('src/api/') || p === 'src/store/cutoff.ts') continue
      visit(f, (n) => {
        if (ts.isPropertyAccessExpression(n) && n.name.text === 'summary') bad.push(`${at(p, f, n)} ${n.getText(f)}`)
      })
    }
    expect(bad).toEqual([])
    for (const file of ['src/components/fx/CutoffCinematic.tsx', 'src/screens/Profile.tsx', 'src/content/info/live/terminal.ts'])
      expect(readFileSync(join(ROOT, file), 'utf8'), file).toMatch(/rewardSummary\(\{ totalKey: [^,]+totalKeyUnits, h2o: [^,]+\.h2o, gold: [^}]+goldPaid \}\)/)
  })

  it.skipIf(serverKesim == null)(`the local record writes KEYS the way the Server's summary does (${REF})`, () => {
    // Server Blok 105 (KARAR 79 b): the stored `summary` is kesimOzetMetni(…, 'en'), KEYS from keysMetni (4 fixed
    // places, iOS rounding) = the web's fmtKeys. The two-decimal copy (Blok 103 exception) closed with it (Blok 112).
    // Server Blok 113 (KARAR 84 F-2) passes the gold given (goldTamSayi) into the same line; KEYS unchanged.
    const serverFour = /summary: kesimOzetMetni\(\{ keyUnits: totalKey, h2o, gold(?:: goldTamSayi\(gold\))? \}, 'en'\)/.test(serverKesim!) && /`\+\$\{keysMetni\(t\.keyUnits, dil\)\}`/.test(serverKesim!)
    const cutoff = readFileSync(join(ROOT, 'src/store/cutoff.ts'), 'utf8')
    expect(serverFour, NOTE || 'the Server summary is four places (Blok 105); a two-place Server needs the old copy back').toBe(true)
    expect(cutoff).not.toMatch(/serverSummaryKeys/)
    expect(cutoff).toMatch(/totalKey > 0 \? `\+\$\{fmtKeys\(totalKey, 'en'\)\}`/)
  })
})

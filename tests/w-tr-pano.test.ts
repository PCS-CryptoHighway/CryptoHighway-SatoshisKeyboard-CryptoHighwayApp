import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

// W-tr-pano (2026-10-08): Turkish "tahta" by role (KARAR 59 n + o), mirror of Server Blok 71 (`tests/sk/tr-pano.test.ts`)
// and RN Blok 77 (`tools/nobet/tr_pano.py`).
//   leaderboard / ranking "board"        → tablo   (ARCADE TABLOSU, menu BOARDS → TABLOLAR, "Tablo yükleniyor…")
//   quest board / Daily Challenge board  → pano    (no Turkish web line carries this role today)
//   play field (BTC Fall, Merge Fall)    → tahta STAYS, named exceptions below
// English and keys are not touched (59 o).
//   P1 every Turkish value (src/i18n/tr/*.json, the Server-owned info/iz mirrors included, and the pending drafts in
//      karne/web/tr-taslak/*.json) and every string literal with a space in src/**/*.ts(x) says "tahta" only in an
//      exception.
//   P2 role anchors: each fixed line carries its role word (no green by deletion), never the opposite one.
//   P3 exceptions are alive: the key exists, still says "tahta", and its English says "board".
//   P4 vacuum floor.
//   P5 no Turkish value says "Leaderboard" (59 n).

const ROOT = resolve(import.meta.dirname, '..')
const lower = (s: string) => s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase()
const TAHTA = /tahta/
type Flat = Map<string, string>

function flatten(o: unknown, path: string, out: Flat) {
  if (typeof o === 'string') out.set(path, o)
  else if (Array.isArray(o)) o.forEach((v, i) => flatten(v, `${path}.${i}`, out))
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flatten(v, path ? `${path}.${k}` : k, out)
}
const readJson = (rel: string) => JSON.parse(readFileSync(resolve(ROOT, rel), 'utf8')) as unknown

// Turkish values: `tr/<ns>.json` → "tr/<ns>:key"; drafts `{ key: { en, tr } }` → "taslak/<ns>:key".
export function turkishValues(): Flat {
  const out: Flat = new Map()
  for (const f of readdirSync(resolve(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.json'))) {
    const flat: Flat = new Map()
    flatten(readJson(`src/i18n/tr/${f}`), '', flat)
    for (const [k, v] of flat) out.set(`tr/${f.replace(/\.json$/, '')}:${k}`, v)
  }
  for (const f of readdirSync(resolve(ROOT, 'karne/web/tr-taslak')).filter((x) => x.endsWith('.json') && x !== 'pairs.json')) {
    const d = readJson(`karne/web/tr-taslak/${f}`) as Record<string, { tr?: unknown }>
    for (const [k, v] of Object.entries(d)) if (v && typeof v.tr === 'string') out.set(`taslak/${f.replace(/\.json$/, '')}:${k}`, v.tr)
  }
  return out
}

function englishOf(id: string): string {
  const [where, key] = id.split(':')
  const [kind, ns] = where.split('/')
  if (kind === 'taslak') return (readJson(`karne/web/tr-taslak/${ns}.json`) as Record<string, { en?: string }>)[key]?.en ?? ''
  const flat: Flat = new Map()
  flatten(readJson(`src/i18n/en/${ns}.json`), '', flat)
  return flat.get(key) ?? ''
}

// Play field "tahta" (59 n): BTC Fall replays the moves, not the board; Merge Fall rebuilds your board.
export const EXCEPTIONS: Record<string, string> = {
  'tr/info:btcfall.page.tradeoffs.0': '59 n play field (BTC Fall, Server-owned info mirror)',
  'tr/m4:mf.sending': '59 n play field (Merge Fall)',
}

const TABLO = 'tablo'
export const ROLE: Record<string, 'tablo' | 'pano'> = {
  'tr/appbar:nav.boards': TABLO, // 59 n: menu/drawer BOARDS → TABLOLAR (not PANOLAR)
  'tr/arcade:tahta': TABLO, // Blok 114: the Server's line (was the web's arcade board.title)
  'tr/leaderboards:eyebrow': TABLO, // LEADERBOARDS → LİDERLİK TABLOLARI
  'tr/leaderboards:loadingBoard': TABLO,
  // 'tr/leaderboards:empty' is now the closed TEAM lane («Takım kulvarları şu an kapalı.», #521 Paket 3 B4): no tablo role word
  'tr/terminal:tahta.bekliyor': TABLO, // Blok 114: the Server's line (was board.loading)
  'tr/terminalScreen:board.connect': TABLO,
  'tr/terminalScreen:board.followedOpened': TABLO,
  'tr/terminalScreen:board.empty': TABLO,
  'tr/terminalScreen:ranked.noBoard': TABLO,
  'tr/arcadeScreen:board.empty': TABLO, // Blok 141: approved (Blok 140 §E W2), out of the draft
  'tr/m4:source.local': TABLO, // Blok 131: the draft row left (its Turkish ships)
}
const OPPOSITE = { tablo: /\bpano/, pano: /\btablo/ }

// Source literals: quoted, with a space (a sentence), "tahta" not glued after a letter (not `tahtaCanli`).
const LITERAL = /(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g
const LITERAL_TAHTA = /(?<![A-Za-zçğıöşüÇĞİÖŞÜ])(?:tahta|Tahta|TAHTA)/
export function literalHits(text: string): number[] {
  const hits: number[] = []
  text.split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return
    for (const m of line.matchAll(LITERAL)) if (m[2].includes(' ') && LITERAL_TAHTA.test(m[2])) hits.push(i + 1)
  })
  return hits
}
const sources = () =>
  execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', 'src/**/*.ts', 'src/**/*.tsx', 'packages/**/*.ts'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((p) => p && !p.includes('/node_modules/'))

describe('w-tr-pano · KARAR 59 n', () => {
  const values = turkishValues()

  it('P4 vacuum floor (2026-10-08: 3 600+ Turkish values, 300+ source files)', () => {
    expect(values.size).toBeGreaterThan(3000)
    expect(sources().length).toBeGreaterThan(250)
  })

  it('P1 Turkish "tahta" only in a play-field exception', () => {
    const bad = [...values].filter(([id, v]) => TAHTA.test(lower(v)) && !(id in EXCEPTIONS)).map(([id]) => id)
    expect(bad).toEqual([])
  })

  it('P1 no "tahta" sentence in source literals', () => {
    const bad = sources().flatMap((f) => literalHits(readFileSync(resolve(ROOT, f), 'utf8')).map((n) => `${f}:${n}`))
    expect(bad).toEqual([])
  })

  it('P2 every fixed line carries its role word, never the opposite', () => {
    const bad: string[] = []
    for (const [id, role] of Object.entries(ROLE)) {
      const v = values.get(id)
      if (v === undefined) bad.push(`${id} missing`)
      else {
        if (!new RegExp(`\\b${role}`).test(lower(v))) bad.push(`${id} lacks ${role}`)
        if (OPPOSITE[role].test(lower(v))) bad.push(`${id} carries the opposite role`)
      }
    }
    expect(bad).toEqual([])
  })

  it('P5 no Turkish "Leaderboard" (59 n: liderlik tablosu / tablo)', () => {
    const bad = [...values].filter(([, v]) => /leader\s*board/.test(lower(v))).map(([id]) => id)
    expect(bad).toEqual([])
  })

  it('P3 exceptions are alive and their English says board', () => {
    const bad: string[] = []
    for (const id of Object.keys(EXCEPTIONS)) {
      const v = values.get(id)
      if (v === undefined) bad.push(`${id} missing`)
      else if (!TAHTA.test(lower(v))) bad.push(`${id} dead exception`)
      if (!/board/i.test(englishOf(id))) bad.push(`${id} English is not board`)
    }
    expect(bad).toEqual([])
  })

  it('detector self-test (Turkish case, glued identifiers, comments)', () => {
    expect(TAHTA.test(lower('ARCADE TAHTASI · BUGÜN'))).toBe(true)
    expect(TAHTA.test(lower('ARCADE TABLOSU · BUGÜN'))).toBe(false)
    expect(literalHits("t('x', 'Tahta yükleniyor…')")).toEqual([1])
    expect(literalHits("const r = sc.rules.tahtaCanli({ a: 1 })")).toEqual([])
    expect(literalHits("// 'tahta okunur' yorum")).toEqual([])
  })
})

// Web Blok 131 (w-tr-taslak-temiz): the Turkish drafts (karne/web/tr-taslak/<ns>.json, KARAR 23 / 81) say only what is
// still waiting, and say it against today's English.
//   D1 a draft file is named after its i18n namespace (`arcadeScreen.json`, not the pre-Blok 114 `arcade.json`).
//   D2 every draft key lives in that namespace's English (a key the English dropped — forge `strike.refused.NO_FUNDS`
//      since Blok 119 — is stale).
//   D3 every draft key is still pending in that namespace (tr-pending.json): a line whose Turkish already ships in
//      src/i18n/tr/<ns>.json has nothing left to wait for, so its draft row is a leftover.
//   D4 the draft's `en` is today's English (a Turkish written for an English that changed answers the old sentence).
//   D5 the rows this slice must not touch stay as they were (fairness.override TR = EN, board.empty's proposal).
//      Blok 141 (Blok 140 §E): fairness.override ÖLÜ → gone; board.empty ONAY → TR bundle; both out of the drafts.
//   D6 vacuum floor + the detectors catch synthetic stale input.
//   B1 `strike:board.you` is the First Strike board's own row (onboarding LeaderboardSlide: your handle, or YOU when the
//      visitor has none — M0 `leaderboardSlide()` the same). iOS draws that role from its wake-up table
//      (`uyanis.tablo.sen`, SKUyanisStrikeSahnesi); the Server's `m3:piyasa.board.sen` is the Manipulation board's row
//      (iOS SKManipulationEkrani) — same words, another role. The web line equals the iOS wake-up line in EN and TR up to
//      letter case (M0 writes the row upper case, iOS title case).
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T

type Row = { en?: unknown; tr?: unknown }
type Drafts = Record<string, Record<string, Row>>
type Catalog = Record<string, Record<string, string>>

function flatten(o: unknown, path: string, out: Record<string, string>) {
  if (typeof o === 'string') out[path] = o
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flatten(v, path ? `${path}.${k}` : k, out)
}
const flatJson = (rel: string) => {
  const out: Record<string, string> = {}
  flatten(json<unknown>(rel), '', out)
  return out
}

export const DRAFT_DIR = 'karne/web/tr-taslak'
export function loadDrafts(): Drafts {
  const out: Drafts = {}
  for (const f of readdirSync(join(ROOT, DRAFT_DIR)).filter((x) => x.endsWith('.json'))) out[f.replace(/\.json$/, '')] = json(`${DRAFT_DIR}/${f}`)
  return out
}
const english = (): Catalog => {
  const out: Catalog = {}
  for (const f of readdirSync(join(ROOT, 'src/i18n/en')).filter((x) => x.endsWith('.json'))) out[f.replace(/\.json$/, '')] = flatJson(`src/i18n/en/${f}`)
  return out
}

// The four laws as pure functions: each returns the offending `<draft file>:<key>` (or file) ids.
// A file is misnamed when the namespaces that hold all of its (still living) keys do not include its own name — the web
// has a Server `arcade` group and a web `arcadeScreen`, so "a namespace of that name exists" is not enough.
export const misnamed = (d: Drafts, en: Catalog) =>
  Object.entries(d)
    .filter(([ns, rows]) => {
      const alive = Object.keys(rows).filter((k) => Object.values(en).some((c) => k in c))
      const owners = Object.keys(en).filter((n) => alive.every((k) => k in en[n]))
      return !(ns in en) || (alive.length > 0 && !owners.includes(ns))
    })
    .map(([ns]) => ns)
export const staleKeys = (d: Drafts, en: Catalog) =>
  Object.entries(d).flatMap(([ns, rows]) => Object.keys(rows).filter((k) => !(k in (en[ns] ?? {}))).map((k) => `${ns}:${k}`))
export const landed = (d: Drafts, pending: Record<string, string[]>) =>
  Object.entries(d).flatMap(([ns, rows]) => Object.keys(rows).filter((k) => !(pending[ns] ?? []).includes(k)).map((k) => `${ns}:${k}`))
export const oldEnglish = (d: Drafts, en: Catalog) =>
  Object.entries(d).flatMap(([ns, rows]) =>
    Object.entries(rows)
      .filter(([k, r]) => k in (en[ns] ?? {}) && r.en !== en[ns][k])
      .map(([k]) => `${ns}:${k}`),
  )

describe('D · the Turkish drafts wait only for what is pending, against today’s English', () => {
  const drafts = loadDrafts()
  const en = english()
  const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')

  it('D1 every draft file is named after its i18n namespace', () => {
    expect(misnamed(drafts, en)).toEqual([])
    for (const ns of Object.keys(drafts)) expect(resources.en[ns as keyof typeof resources.en], ns).toBeTruthy()
  })

  it('D2 no draft key the live English no longer has', () => {
    expect(staleKeys(drafts, en)).toEqual([])
  })

  it('D3 no draft row whose key already ships in Turkish (not pending)', () => {
    expect(landed(drafts, pending)).toEqual([])
  })

  it('D4 every draft answers today’s English', () => {
    expect(oldEnglish(drafts, en)).toEqual([])
  })

  it('D4 every row is { en, tr }, both non-empty strings', () => {
    const bad = Object.entries(drafts).flatMap(([ns, rows]) =>
      Object.entries(rows)
        .filter(([, r]) => typeof r?.en !== 'string' || typeof r?.tr !== 'string' || !r.en.trim() || !(r.tr as string).trim())
        .map(([k]) => `${ns}:${k}`),
    )
    expect(bad).toEqual([])
  })

  it('D5 the two rows left for the new TR reading were read (Blok 140 §E → Blok 141): out of the drafts and pending', () => {
    expect(drafts.forge?.['fairness.override']).toBeUndefined()
    expect(en.forge['fairness.override']).toBeUndefined()
    expect(drafts.arcadeScreen?.['board.empty']).toBeUndefined()
    expect(pending.forge ?? []).not.toContain('fairness.override')
    expect(pending.arcadeScreen ?? []).not.toContain('board.empty')
  })

  // X106 (Reader 11-10, KARAR 132): the two dead community rows were deleted with their keys → community.json left.
  it('D6 vacuum floor (Blok 131: 17 draft files, 70 rows waiting; X92, TR read 264: nine left, 51 rows; X106: 15 files, 49 rows; 546 web TR: 52 mirrored, Onay 267 moved 51, three SOR rows; X117 Reader 11-11 deleted them: TR gate open, 0 drafts, 0 pending)', () => {
    expect(Object.keys(drafts).length).toBe(0)
    expect(Object.values(json<Record<string, string[]>>('src/i18n/tr-pending.json')).flat()).toEqual([])
  })

  it('D6 the detectors bite on synthetic stale input', () => {
    const cat: Catalog = { forge: { a: 'A' }, arcadeScreen: { b: 'B' }, arcade: { sec: 'S' } }
    const d: Drafts = { forge: { a: { en: 'A', tr: 'a' }, gone: { en: 'G', tr: 'g' } }, arcade: { b: { en: 'B', tr: 'b' } } }
    expect(misnamed(d, cat)).toEqual(['arcade'])
    expect(misnamed({ ghost: { b: { en: 'B', tr: 'b' } } }, cat)).toEqual(['ghost'])
    expect(misnamed({ arcadeScreen: { b: { en: 'B', tr: 'b' } }, forge: { gone: { en: 'G', tr: 'g' } } }, cat)).toEqual([])
    expect(staleKeys(d, cat)).toEqual(['forge:gone', 'arcade:b'])
    expect(landed({ forge: { a: { en: 'A', tr: 'a' } } }, { forge: [] })).toEqual(['forge:a'])
    expect(landed({ forge: { a: { en: 'A', tr: 'a' } } }, { forge: ['a'] })).toEqual([])
    expect(oldEnglish({ forge: { a: { en: 'old A', tr: 'a' } } }, cat)).toEqual(['forge:a'])
  })
})

// ── B1 · strike:board.you ──────────────────────────────────────────────────────────────────────────────────────────

const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_SHA = 'ac30b063' // iOS Blok 122 (sk-ios-tr-ek-soru), the pin w-tr-onay-forge Y1 reads
const iosShow = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${IOS_SHA}:${path}`], { encoding: 'utf8' })
  } catch {
    return null
  }
}
const iosLine = (src: string | null, key: string): string | undefined =>
  src ? new RegExp(`^"${key.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";$`, 'm').exec(src)?.[1] : undefined
const PRESENT = iosShow('CryptoHighway/Localization/en.lproj/SKUyanis.strings') !== null
const M0 = resolve(process.env.SK_M0_DIR ?? resolve(ROOT, '../M0'), 'm0/ch-sk-m0.html')
if (!existsSync(M0)) throw new Error(`ölçülemedi: M0 yok (${M0}) — SK_M0_DIR ver`)

describe('B1 · strike:board.you is the First Strike board’s own row', () => {
  it('the web draws it in one place: the onboarding board, when the visitor has no handle', () => {
    const hits = execFileSync('git', ['grep', '-l', "strike:board.you", '--', 'src'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
    expect(hits).toEqual(['src/screens/onboarding/LeaderboardSlide.tsx'])
    // Blok 151: the handle is the game server session's (getSession().handle), else YOU / SEN.
    expect(read('src/screens/onboarding/LeaderboardSlide.tsx')).toMatch(/\{handle \?\? t\('strike:board\.you'\)\}/)
  })

  it('M0 draws the same row the same way (handle, else YOU)', () => {
    const m0 = readFileSync(M0, 'utf8')
    const slide = /function leaderboardSlide\(\)\{[\s\S]*?\n/.exec(m0)?.[0] ?? ''
    expect(slide).toContain("G.wallet?esc(G.wallet.handle):'YOU'")
    expect(resources.en.strike?.['board.you']).toBe('YOU')
  })

  it.skipIf(!PRESENT)('iOS draws the role from uyanis.tablo.sen in the Strike wake-up scene; m3 is the Manipulation board', () => {
    expect(iosShow('CryptoHighway/SK/Uyanis/SKUyanisStrikeSahnesi.swift')).toMatch(/SKUyanisMetin\.t\("uyanis\.tablo\.sen"\)/)
    expect(iosShow('CryptoHighway/SK/Ekranlar/Manipulation/SKManipulationEkrani.swift')).toMatch(/"sk\.m3\.piyasa\.board\.sen"/)
  })

  it.skipIf(!PRESENT).each(['en', 'tr'] as const)('%s: the web line = iOS uyanis.tablo.sen (letter case aside), Turkish present', (lang) => {
    const ios = iosLine(iosShow(`CryptoHighway/Localization/${lang}.lproj/SKUyanis.strings`), 'uyanis.tablo.sen')
    expect(ios, 'iOS line').toBeTruthy()
    const web = resources[lang].strike?.['board.you']
    expect(web, 'web line').toBeTruthy()
    expect(web!.toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-US')).toBe(ios!.toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-US'))
    expect(web).toBe(web!.toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en-US'))
  })
})

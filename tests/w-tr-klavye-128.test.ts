// Web Blok 134 (w-tr-klavye-128): the item's Turkish name is "klavye" (KARAR 57 d), mirrored from Server Blok 127 + 128
// (Server-tr-keyboard 8ec9b5c8 ⊇ da66ca27).
//   K1 no web Turkish (bundle src/i18n/tr + drafts karne/web/tr-taslak) says "Keyboard" for the item: every hit is
//      "Satoshi's Keyboard", a `{{keyboard}}` placeholder, or a named exception. The exceptions are the Server's own
//      (tests/sk/tr-klavye-esya.test.ts K1/K4): world/section/chip/drawer/tab names (the web Turkish has none) and the
//      rarity-named item in MASTER_TIER ("<Tier> Keyboard için önce <Tier> Master gerekir.", RC-I9). Web Blok 141
//      (Blok 140 SOR-2): the web line says "<Tier> klavye" → the web has no exception left.
//   K2 the exceptions are alive: the key exists, still says Keyboard, equals the Server's template at 8ec9b5c8. Blok 141:
//      none left; the Server template at the pin still says Keyboard until the Server SOR-2 slice (engel.rules:220).
//      Blok 169: that slice is in Server 146 (6e300d8a) — the Server template says "klavye" as well.
//   K3 the Server copies are 128's: ⓘ ch/forge, `ors`, `boards` (kulvar.play "Kripto piyasası", sirada "{{p1}}
//      SIRALANDI" — the web `boards` namespace IS the Server's verbatim copy, scripts/info-tr-al.ts UI_COPIES; the
//      Leaderboards screen draws it through leaderboardLabels.ts, same role as iOS sk.boards.*).
//   K4 one role, one place: the Forge picker's list header and empty line are the Server's `ors:secici.klavyeler` /
//      `ors:secici.klavyeyok` (same English, the same picker in iOS SKOrs); the web's own forge copy is gone, and the
//      Inventory's empty shelf reads the same Server line.
//   K5 KARAR 57 d's own forms: account NFT kind "Klavye", Inventory tab "KLAVYELER", the TRIAL / LEGEND_LOST refusals =
//      the Server's `ors:engel.trial` / `ors:engel.kayip`.
//   K6 vacuum floor + the detector bites.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = '36933f6d' // 36933f6d since Web #214 (Server main 36933f6d: #332 EN mode names · #430 KARAR 172 poz labels · #136 KARAR 169 last-trade lock · #423/#427 P03/P15 fee lines; ⊇ b58e35ad) · b58e35ad since Web #408 (Server #399 b58e35ad: Onay 231 closed-root words, KARAR 167 · terminal hata.sayi ⊇ 1639146b) · 1639146b since Web X395 (Server sk-x395-aktif-odul: Onay 294 2.b-2.e bar.h2o.nasil[2] ⊇ eec40cce origin/sk ⊇ fa02f030) · fa02f030 since Web Onay 287-289 (Server sk-onay-287-288-icerik: Onay 287 1-2 · 7a and Onay 289 3c ⊇ 94915533 origin/sk, Onay 286 2 ⊇ c5d9cf2f) · c5d9cf2f since Web X224 (Server origin/sk: X223 p18Izleme pencere, no catalog change ⊇ 98d4b2ef) · 98d4b2ef since Web X200 (Server origin/sk: train p18.siradaki NEXT / SIRADAKİ, Onay 280 ⊇ cf94ee4a) · cf94ee4a since Web X145 (Server origin/sk: P18 piyasaPayi X132, no catalog byte ⊇ a2c60f4d) · a2c60f4d since Web X122 (Server origin/sk: train hata.ESZAMANLI, Onay 271 ⊇ 52710750) · 52710750 since Web X110 (Server sk-x110: Onay 266 profile.card ⊇ c75346ae) · c75346ae since Web X121 (Server origin/sk, X120 Onay 269 ⊇ 4eb7a436) · 4eb7a436 since Web X99 (Server origin/sk, X93 + Onay seals ⊇ c0aa922c) · c0aa922c since Web X73-W (Server origin/sk, X73-S + Onay 257/259 seals ⊇ de3ae23c) · de3ae23c since Web Blok 509 (Server origin/sk, Blok 506 ⊇ fa9206fc) · fa9206fc since Web Blok 481 (Server sk-server-zar-481, Blok 481 ⊇ fee80f77) · fee80f77: fee80f77 since Web Blok 471 (Server origin/sk, Blok 466 ⊇ 5453afec) · 5453afec since Web Blok 449-W (Server origin/sk, Blok 426 ⊇ ebdff89a) · ebdff89a since Web Blok 436-W (Server sk-server-soz-436 ⊇ 1fc47b3d ⊇ 3db04970, KARAR 131) · 3db04970 since Web Blok 391 (Server sk-server-ek-391 ⊇ b0455aec ⊇ a79230ba) · b0455aec since Web Blok 393 (Server origin/sk, Blok 387) · a79230ba since Web Blok 386 (Server origin/sk ⊇ 372 · 374 · 377) · 16c91987 since Web Blok 376 · 16c91987 since Web Blok 376 (Server origin/sk, Blok 1022-S ⊇ 241 · 251 · 276 · 318 · 359 · 361 · 366) · Server origin/sk 02904ccb ⊇ 180 220571a1 (web Blok 322: KARAR 91 straight apostrophe, EN + TR, and two Server lines) · Server Blok 180 ⊇ 166 b8bba9fa (web Blok 186) · Server Blok 166 ⊇ 146 6e300d8a (web Blok 176) · Server Blok 146 ⊇ 136 9a2ed6a2 ⊇ 128 8ec9b5c8 (sk-tr-keyboard) ⊇ 127 da66ca27; ors secici.trial "edilemez" (web Blok 169)
const PRESENT = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const serverGroup = (lang: string, g: string) => JSON.parse(show(`src/content/sk/i18n/${lang}/${g}.json`)) as Record<string, string>

/** Every "keyboard" word that is not "Satoshi's Keyboard" and not a `{{keyboard}}` placeholder, with its suffix. */
export const itemKeyboard = (s: string): string[] =>
  [...s.replace(/\{\{\s*keyboard\s*\}\}/gi, '').matchAll(/keyboard[’']?[\p{L}]*/giu)]
    .filter((m) => !/Satoshi[’']s $/i.test(s.replace(/\{\{\s*keyboard\s*\}\}/gi, '').slice(Math.max(0, (m.index ?? 0) - 10), m.index)))
    .map((m) => m[0])

// The Server's exceptions, named (its K1 list has no web twin; K4's rarity-named item had one until Blok 141 SOR-2).
export const EXCEPTIONS: Record<string, string> = {}

function flatten(o: unknown, path: string, out: Map<string, string>) {
  if (typeof o === 'string') out.set(path, o)
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flatten(v, path ? `${path}.${k}` : k, out)
}
export function turkish(): Map<string, string> {
  const out = new Map<string, string>()
  for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.json'))) {
    const flat = new Map<string, string>()
    flatten(json(`src/i18n/tr/${f}`), '', flat)
    for (const [k, v] of flat) out.set(`tr/${f.slice(0, -5)}:${k}`, v)
  }
  for (const f of readdirSync(join(ROOT, 'karne/web/tr-taslak')).filter((x) => x.endsWith('.json'))) {
    for (const [k, r] of Object.entries(json<Record<string, { tr?: unknown }>>(`karne/web/tr-taslak/${f}`)))
      if (typeof r?.tr === 'string') out.set(`taslak/${f.slice(0, -5)}:${k}`, r.tr)
  }
  return out
}

describe('K · the item is "klavye" in every web Turkish line (KARAR 57 d, Server Blok 128)', () => {
  const tr = turkish()

  it('K1 no item "Keyboard" outside a named exception', () => {
    const bad = [...tr].filter(([id, v]) => itemKeyboard(v).length > 0 && !(id in EXCEPTIONS)).map(([id, v]) => `${id} "${v}"`)
    expect(bad).toEqual([])
  })

  it('K2 no web exception is left (Blok 141, Blok 140 SOR-2): MASTER_TIER says klavye', () => {
    expect(EXCEPTIONS).toEqual({})
    expect(tr.get('tr/forge:strike.refused.MASTER_TIER')).toBe('{{tier}} klavye için önce {{tier}} Master gerekir.')
  })

  // Blok 169: the Server's SOR-2 slice landed in 146 (ce06611b) — its template says "klavye" too, no exception left on
  // either side.
  it.skipIf(!PRESENT)(`K2 the Server's rarity-named template at ${SHA} says klavye (Server SOR-2, Blok 146)`, () => {
    expect(show('tests/sk/tr-klavye-esya.test.ts')).not.toContain('ISTISNA_KADEME')
    expect(show('src/features/sk-forge/engel.rules.ts')).toContain('tr: `${t} klavye için önce ${t} Master gerekir.`')
  })

  it.skipIf(!PRESENT)(`K3 the Server copies are ${SHA}'s (ⓘ, ors, boards)`, () => {
    for (const lang of ['en', 'tr'] as const) {
      for (const g of ['ors', 'boards']) expect(Object.entries(resources[lang][g as 'ors'] ?? {}), `${lang} ${g}`).toEqual(Object.entries(serverGroup(lang, g)))
    }
    expect(resources.tr.boards?.['kulvar.play']).toBe('Kripto piyasası')
    expect(resources.tr.boards?.sirada).toBe('{{p1}} SIRALANDI')
    expect(json<{ server: { commit: string } }>('src/content/info/source.json').server.commit.startsWith(SHA)).toBe(true)
    const info = [...tr].filter(([id]) => id.startsWith('tr/info:'))
    expect(info.length).toBeGreaterThan(1500)
    expect(tr.get('tr/info:ch.pro.leverage.title')).toBe('Kaldıraç klavyeden')
  })

  it('K3 the Leaderboards labels read the Server boards copy', () => {
    const src = read('src/screens/leaderboardLabels.ts')
    expect(src).toMatch(/t\(`boards:kulvar\.\$\{lane\}`\)/)
    expect(src).toMatch(/t\('boards:sirada', \{ p1: n \}\)/)
  })

  it.skipIf(!PRESENT)('K4 the Forge picker and the Inventory shelf read the Server picker lines', () => {
    const picker = read('src/screens/forge/ItemPicker.tsx')
    expect(picker).toMatch(/t\('ors:secici\.klavyeler'\)/)
    expect(picker).toMatch(/t\('ors:secici\.klavyeyok'\)/)
    expect(read('src/screens/Inventory.tsx')).toMatch(/\('ors:secici\.klavyeyok'\)/)
    for (const lang of ['en', 'tr'] as const) {
      expect(resources[lang].forge?.['picker.keyboards.title'], lang).toBeUndefined()
      expect(resources[lang].forge?.['picker.keyboards.empty'], lang).toBeUndefined()
    }
    expect(serverGroup('en', 'ors')['secici.klavyeler']).toBe('KEYBOARDS')
    expect(serverGroup('en', 'ors')['secici.klavyeyok']).toBe('No keyboards yet.')
  })

  it.skipIf(!PRESENT)('K5 KARAR 57 d forms: Klavye, KLAVYELER, the Server refusal sentences', () => {
    expect(resources.tr.account?.['nftKind.keyboard']).toBe('Klavye')
    expect(resources.tr.inventory?.['tabs.keyboards']).toBe('KLAVYELER')
    const ors = serverGroup('tr', 'ors')
    expect(resources.tr.forge?.['strike.refused.TRIAL']).toBe(ors['engel.trial'])
    expect(resources.tr.forge?.['strike.refused.LEGEND_LOST']).toBe(ors['engel.kayip'])
    expect(ors['engel.trial']).toBe('Deneme klavyeleri reforge edilemez.')
  })

  it('K6 vacuum floor (Blok 134: 4 000+ Turkish lines)', () => {
    expect(tr.size).toBeGreaterThan(4000)
  })

  it('K6 the detector bites (suffix, case, apostrophes) and spares the two allowed forms', () => {
    expect(itemKeyboard("Kaldıraç Keyboard'dan")).toEqual(["Keyboard'dan"])
    expect(itemKeyboard('KEYBOARD’LAR')).toEqual(['KEYBOARD’LAR'])
    expect(itemKeyboard('Henüz keyboard yok.')).toEqual(['keyboard'])
    expect(itemKeyboard("Bu Satoshi's Keyboard kaybedildi.")).toEqual([])
    expect(itemKeyboard('SATOSHI’S KEYBOARD · PnL KARTI')).toEqual([])
    expect(itemKeyboard('{{keyboard}} üzerinde açıldı')).toEqual([])
  })
})

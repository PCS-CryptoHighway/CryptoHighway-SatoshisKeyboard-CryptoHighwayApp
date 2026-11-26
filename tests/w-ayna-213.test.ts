// Web Blok 213 (w-ayna-213): the web mirrors Server Blok 206 (sk 02904ccb) and applies the fourth TR reading
// (DENETIM-TR-ONAY-4-2026-10-12.md §L WEB (1)–(6); DERSLER KARAR 90, 91).
//   A1 the pin: src/content/info/source.json names 02904ccb, and info-tr-al --check against it is clean.
//   L1 the TR ledger: the five approved lines (§D W1–W5) are out; the three forge ladder lines (§G-5) it then held were
//      approved by DENETIM-TR-ONAY-6 §C (w-tr-onay-6), so it is empty.
//   L2 terminalScreen order.optional ships the approved iOS E1 Turkish; it is not pending.
//   L3 §G-5 the ladder names the real caps by role: EN pal "An on-chain perps exchange's cap", TR "tavanı" ×3; the
//      surface-map sourceTrail keep for that line is gone.
//   L4 §G-6 the Vote market-set bar: no "Pyth", no "Jupiter verified"; the oracle and the swap router by role.
//   L5 §G-7 surface-map outside does not list Pyth; no web screen text names Pyth.
//   L6 KARAR 91 the apostrophe is the straight ' in the web's own catalogs (en, tr, web-overrides) and the shown code
//      strings; the two forge refusal lines that are Server engel.rules.ts byte for byte keep the Server's ’ until the
//      Server sweeps that file (named here, so the exception closes by test, not by memory).
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const SHA = '36933f6d' // 36933f6d since Web #214 (Server main 36933f6d: #332 EN mode names · #430 KARAR 172 poz labels · #136 KARAR 169 last-trade lock · #423/#427 P03/P15 fee lines; ⊇ b58e35ad) · b58e35ad since Web #408 (Server #399 b58e35ad: Onay 231 closed-root words, KARAR 167 · terminal hata.sayi ⊇ 1639146b) · 1639146b since Web X395 (Server sk-x395-aktif-odul: Onay 294 2.b-2.e bar.h2o.nasil[2] ⊇ eec40cce origin/sk ⊇ fa02f030) · fa02f030 since Web Onay 287-289 (Server sk-onay-287-288-icerik: Onay 287 1-2 · 7a and Onay 289 3c ⊇ 94915533 origin/sk, Onay 286 2 ⊇ c5d9cf2f) · c5d9cf2f since Web X224 (Server origin/sk: X223 p18Izleme pencere, no catalog change ⊇ 98d4b2ef) · 98d4b2ef since Web X200 (Server origin/sk: train p18.siradaki NEXT / SIRADAKİ, Onay 280 ⊇ cf94ee4a) · cf94ee4a since Web X145 (Server origin/sk: P18 piyasaPayi X132, no catalog byte ⊇ a2c60f4d) · a2c60f4d since Web X122 (Server origin/sk: train hata.ESZAMANLI, Onay 271 ⊇ 52710750) · 52710750 since Web X110 (Server sk-x110: Onay 266 profile.card ⊇ c75346ae) · c75346ae since Web X121 (Server origin/sk, X120 Onay 269 ⊇ 4eb7a436) · 4eb7a436 since Web X99 (Server origin/sk, X93 + Onay seals ⊇ c0aa922c) · c0aa922c since Web X73-W (Server origin/sk, X73-S + Onay 257/259 seals ⊇ de3ae23c) · de3ae23c since Web Blok 509 (Server origin/sk, Blok 506 ⊇ fa9206fc) · fa9206fc since Web Blok 481 (Server sk-server-zar-481, Blok 481 ⊇ fee80f77) · fee80f77: Server origin/sk (Blok 466) since Web Blok 471 (5453afec = Server origin/sk (Blok 426) since Web Blok 449-W (ebdff89a = Server sk-server-soz-436 since Web Blok 436-W (3db04970 since Web Blok 391 (b0455aec since Web Blok 393 (a79230ba since Web Blok 386 (16c91987 since Web Blok 376) (was 02904ccb = Server Blok 206; the A2 line holds there too)
const PRESENT = serverPresent(SERVER)
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const ownCatalogs = (lang: 'en' | 'tr') => readdirSync(join(ROOT, 'src/i18n', lang)).filter((f) => f.endsWith('.json') && f !== 'info.json')

// Server engel.rules.ts at 02904ccb wrote these with ’; Server 216 (6f7d7cb9) swept them, and web Blok 252 followed
// byte for byte (w-paket-113 F2 reads 6f7d7cb9). The exception is closed: no named Server copy keeps a ’.
const SERVER_CURLY: Record<string, string> = {}

describe(`A · the web mirrors Server Blok 206 (${SHA})`, () => {
  it(`A1 source.json names ${SHA}`, () => {
    expect(json<{ server: { commit: string; ref: string } }>('src/content/info/source.json').server.commit.startsWith(SHA)).toBe(true)
  })
  it.skipIf(!PRESENT)(`A1 info-tr-al --check against ${SHA} is clean`, () => {
    const run = () =>
      execFileSync('node', ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: SHA }, encoding: 'utf8', stdio: 'pipe' })
    expect(run).not.toThrow()
  }, 60_000)
  it('A2 F1: a real prediction market takes 1% (EN + TR)', () => {
    expect(cat('en', 'info')['arcade.pool.how.4']).toMatch(/a real prediction market takes 1%/)
    expect(cat('tr', 'info')['arcade.pool.how.4']).toMatch(/gerçek bir tahmin piyasası %1 alır/)
  })
})

describe('L · DENETIM-TR-ONAY-4 §L WEB', () => {
  it('L1 the ledger is empty (W1–W5 out here; the three §G-5 lines out after DENETIM-TR-ONAY-6 §C)', () => {
    expect(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')).toEqual({})
  })
  it('L2 order.optional is the iOS E1 Turkish, not pending', () => {
    expect(cat('tr', 'terminalScreen')['order.optional']).toBe('Zarar durdur, kâr al ve izleyen stop isteğe bağlıdır')
    expect(json<Record<string, string[]>>('src/i18n/tr-pending.json').terminalScreen).not.toContain('order.optional')
  })
  it('L3 the ladder: role name in EN, "tavanı" in TR, no keep left for it', () => {
    expect(cat('en', 'forge')['ladder.real.pal']).toBe("An on-chain perps exchange's cap")
    expect(cat('tr', 'forge')['ladder.real.ancientLegendary']).toBe("50x, Hyperliquid'in tavanı")
    expect(cat('tr', 'forge')['ladder.real.primal']).toBe("125x, Binance, OKX ve Bitget'in tavanı")
    expect(cat('tr', 'forge')['ladder.real.pal']).toBe('Zincir üstü kaldıraçlı borsanın tavanı')
    expect(read('src/i18n/surface-map.json')).not.toMatch(/forge:ladder\.real\.pal|Jupiter Perps’ cap/)
  })
  it('L4 the Vote market-set bar names the oracle and the swap router by role', () => {
    const src = read('packages/sk-core/src/rules/community.ts')
    expect(src).not.toMatch(/Pyth|Jupiter verified/)
    expect(src.split('Bar: on-chain oracle price · verified on the swap router · organic score · pool depth. The web does not read these yet.').length - 1).toBe(6)
  })
  it('L5 Pyth is not an outside name any more, and no web screen text says it', () => {
    expect(Object.keys(json<{ outside: Record<string, string> }>('src/i18n/surface-map.json').outside).join(' ')).not.toMatch(/Pyth/)
    for (const lang of ['en', 'tr'] as const) for (const f of [...ownCatalogs(lang), 'info.json']) expect(read(`src/i18n/${lang}/${f}`), `${lang}/${f}`).not.toMatch(/Pyth/)
  })
})

describe('L6 · KARAR 91: one apostrophe, the straight one', () => {
  it('the web catalogs carry no ’ outside the named Server copies', () => {
    const found: string[] = []
    for (const lang of ['en', 'tr'] as const)
      for (const f of [...ownCatalogs(lang), 'info.json'])
        for (const [k, v] of Object.entries(cat(lang, f.slice(0, -5))))
          if (typeof v === 'string' && v.includes('’') && SERVER_CURLY[`${lang} ${f.slice(0, -5)}:${k}`] !== v) found.push(`${lang} ${f}:${k}`)
    expect(found).toEqual([])
  })
  it('the named Server copies are still the Server sentence (the exception closes when the Server sweeps)', () => {
    for (const [id, v] of Object.entries(SERVER_CURLY)) {
      const [lang, rest] = id.split(' ') as ['en' | 'tr', string]
      const [ns, k] = rest.split(':') as [string, string]
      expect(cat(lang, ns)[k], id).toBe(v)
    }
  })
  it('web-overrides and the shown code strings carry no ’', () => {
    expect(read('src/content/info/web-overrides.json')).not.toMatch(/’/)
    for (const f of ['packages/sk-core/src/rules/community.ts', 'packages/sk-core/src/rules/growth.ts', 'packages/sk-core/src/rules/trial.ts', 'src/presenter/PresenterPanel.tsx'])
      expect(read(f), f).not.toMatch(/’/)
  })
})

// Web Blok 186 (w-ayna-180): the web mirrors Server Blok 180 (220571a1).
//   A  the server catalog moved (SOR-J: terminal.feed's second tradeoff names the one price source the server reads,
//      Binance, and says it goes OFFLINE with no fallback; the other ten SOR-J lines are `urun` builder notes, which the
//      web never mirrors): scripts/info-tr-al.ts --check is clean against it, and source.json names that commit.
//   T  the player-visible line, EN and TR, word for word; the old "Jupiter prices / free plan" line is gone, and so
//      is its KARAR 22 kept-phrase exception (a stale exception fails tests/urun-yuzeyi.test.ts).
//
// The Server is read from git (SK_SERVER_DIR, SK_SERVER_REF); no Server = skipped.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import map from '../src/i18n/surface-map.json'
import { serverNote, serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = serverPresent(SERVER)
const KEY = 'terminal.feed.tradeoffs.1'
const EN = 'If Binance goes quiet for 5 seconds, the price shows OFFLINE and trading waits: there is no backup source.'
const TR = 'Binance 5 saniye sessiz kalırsa fiyat ÇEVRİMDIŞI görünür ve işlem bekler: yedek kaynak yoktur.'
const info = (lang: 'en' | 'tr') => JSON.parse(read(`src/i18n/${lang}/info.json`)) as Record<string, string>

describe('A · the mirror is the Server 180 catalog', () => {
  // Web Blok 376: the mirror is written against a commit id (source.json server.ref, e.g. 16c91987), so --check runs
  // against that label (with REF the label "origin/sk" itself made source.json stale, a red that was never the web's);
  // that REF holds the mirrored commit is its own claim (serverNote '' = merged).
  it.skipIf(!PRESENT)('A1 info-tr-al --check is clean, and REF holds the mirrored commit', () => {
    const pin = (JSON.parse(read('src/content/info/source.json')) as { server: { ref: string } }).server.ref
    const run = () => execFileSync('node', ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: pin }, encoding: 'utf8', stdio: 'pipe' })
    expect(run).not.toThrow()
    expect(serverNote(SERVER, REF)).toBe('')
  }, 60_000)

  // Web Blok 322 moved the mirror to Server origin/sk 02904ccb, which holds 220571a1 (the T lines below hold there);
  // Web Blok 376 to origin/sk 16c91987 (Blok 1022-S ⊇ 02904ccb), Web Blok 386 to a79230ba, Web Blok 393 to b0455aec, Web Blok 391 to 3db04970, Web Blok 436-W to ebdff89a (⊇ 1fc47b3d), Web Blok 449-W to 5453afec (⊇ ebdff89a, Blok 426), Web Blok 471 to fee80f77 (⊇ 5453afec, Blok 466) (the T lines hold there too).
  it('A2 source.json names Server 36933f6d (⊇ b58e35ad ⊇ ⊇ 1639146b ⊇ fa02f030 ⊇ c5d9cf2f ⊇ 98d4b2ef ⊇ cf94ee4a ⊇ a2c60f4d ⊇ 52710750 ⊇ c75346ae ⊇ 4eb7a436 ⊇ c0aa922c ⊇ de3ae23c ⊇ fa9206fc ⊇ fee80f77 ⊇ 5453afec ⊇ ebdff89a ⊇ 1fc47b3d ⊇ 3db04970 ⊇ b0455aec ⊇ a79230ba ⊇ 16c91987 ⊇ 02904ccb ⊇ 220571a1)', () => {
    const source = JSON.parse(read('src/content/info/source.json')) as { server: { commit: string } }
    expect(source.server.commit.startsWith('36933f6d')).toBe(true) // Web #214: Server main 36933f6d ⊇ b58e35ad · Web #408: Server #399 b58e35ad ⊇ 1639146b · Web X395: Server sk-x395-aktif-odul ⊇ eec40cce ⊇ fa02f030 · Web Onay 287-289: Server sk-onay-287-288-icerik ⊇ 94915533 ⊇ c5d9cf2f · Web X224: Server origin/sk X223, no catalog change ⊇ 98d4b2ef · Web X200: Server origin/sk Onay 280 ⊇ cf94ee4a · Web X145: Server origin/sk X132 ⊇ a2c60f4d · Web X122: Server origin/sk Onay 271 ⊇ 52710750 · Web X110: Server sk-x110 Onay 266 ⊇ c75346ae · Web X121: Server origin/sk X120 ⊇ 4eb7a436 · Web X99: Server origin/sk X93 ⊇ c0aa922c · Web X73-W: Server origin/sk X73-S ⊇ de3ae23c · Web Blok 509: Server origin/sk (Blok 506) ⊇ fa9206fc (Web Blok 481) ⊇ fee80f77
  })
})

describe('T · terminal.feed says OFFLINE, no backup source', () => {
  it('T1 EN line word for word', () => expect(info('en')[KEY]).toBe(EN))
  it('T2 TR line word for word', () => expect(info('tr')[KEY]).toBe(TR))
  it('T3 no catalog line keeps the old free-plan sentence', () => {
    for (const lang of ['en', 'tr'] as const) {
      const hits = Object.entries(info(lang)).filter(([, v]) => /free plan may not keep up|ücretsiz plan yetişemeyebilir/.test(v))
      expect(hits, lang).toEqual([])
    }
  })
  it('T4 the KARAR 22 kept phrase for that line is gone (EN and TR)', () => {
    const keep = (map as { keep: Record<string, Record<string, unknown>> }).keep
    expect(keep.en[`info:${KEY}`]).toBeUndefined()
    expect(keep.tr[`info:${KEY}`]).toBeUndefined()
  })
})

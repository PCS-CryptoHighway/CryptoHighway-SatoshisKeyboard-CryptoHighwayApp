import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n } from '../src/i18n'
import { fmtDaysT } from '../src/i18n/days'

// Web-6 TR code work (the web TR slice's two blockers, CryptoHighwayApp-tr/DURUM.md "Açık" 2–3):
//   (a) scripts/info-tr-al.ts reads Turkish for the web's own info overrides (web-overrides.json `tr`), but only when an
//       independent review marked it approved (`durum: "onayli"`, KARAR 23); a draft stays pending, with its own reason;
//   (b) a day count on a screen is "N days" in English and comes from the catalog in Turkish (no Turkish in the code).

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(ROOT, '..', 'Server')
// The info mirror's Server commit (src/content/info/source.json); was f7b4404f until web canli-dil, then fd29bfd7, 661cc221, 70f0a1b0; 35b1ec0f since W-info-x (sk-k6-ek, KARAR 62 multiplier glyph), 53d59e06 since W-tr-ek (sk-tr-info-rol), 3609339f since W-tr-ayna (sk-birlesim-4), f3c94050 since W-tr-ayna-2 (sk-tr-kusan-yaldiz on sk-birlesim-5), c87231b6 since W-info-cutoff-klavye (sk-birlesim-6 + Blok 61: "piyasaya sür", "Canlı tablo"), 79694fd9 since w-kaynak-2 (sk-manip-klavye Blok 73, KARAR 75 b), 75524aee since w-info-101 (sk-tr-info-3 Blok 101: TP/SL, yatırılan, pazar, paket blurb).
const SHA = 'a9be23d3' // 36933f6d since Web #214 (Server main 36933f6d: #332 EN mode names · #430 KARAR 172 poz labels · #136 KARAR 169 last-trade lock · #423/#427 P03/P15 fee lines; ⊇ b58e35ad) · b58e35ad since Web #408 (Server #399 b58e35ad: Onay 231 closed-root words, KARAR 167 · terminal hata.sayi ⊇ 1639146b) · 1639146b since Web X395 (Server sk-x395-aktif-odul: Onay 294 2.b-2.e bar.h2o.nasil[2] ⊇ eec40cce origin/sk ⊇ fa02f030) · fa02f030 since Web Onay 287-289 (Server sk-onay-287-288-icerik: Onay 287 1-2 · 7a and Onay 289 3c ⊇ 94915533 origin/sk, Onay 286 2 ⊇ c5d9cf2f) · c5d9cf2f since Web X224 (Server origin/sk: X223 p18Izleme pencere, no catalog change ⊇ 98d4b2ef) · 98d4b2ef since Web X200 (Server origin/sk: train p18.siradaki NEXT / SIRADAKİ, Onay 280 ⊇ cf94ee4a) · cf94ee4a since Web X145 (Server origin/sk: P18 piyasaPayi X132, no catalog byte ⊇ a2c60f4d) · a2c60f4d since Web X122 (Server origin/sk: train hata.ESZAMANLI, Onay 271 ⊇ 52710750) · 52710750 since Web X110 (Server sk-x110: Onay 266 profile.card ⊇ c75346ae) · c75346ae since Web X121 (Server origin/sk, X120 Onay 269 ⊇ 4eb7a436) · 4eb7a436 since Web X99 (Server origin/sk, X93 + Onay seals ⊇ c0aa922c) · c0aa922c since Web X73-W (Server origin/sk, X73-S + Onay 257/259 seals ⊇ de3ae23c) · de3ae23c since Web Blok 509 (Server origin/sk, Blok 506 ⊇ fa9206fc) · fa9206fc since Web Blok 481 (Server sk-server-zar-481, Blok 481 ⊇ fee80f77) · fee80f77: fee80f77 since Web Blok 471 (Server origin/sk, Blok 466 ⊇ 5453afec) · 5453afec since Web Blok 449-W (Server origin/sk, Blok 426 ⊇ ebdff89a) · ebdff89a since Web Blok 436-W (Server sk-server-soz-436 ⊇ 1fc47b3d ⊇ 3db04970, KARAR 131) · 3db04970 since Web Blok 391 (Server sk-server-ek-391 ⊇ b0455aec ⊇ a79230ba) · b0455aec since Web Blok 393 (Server origin/sk, Blok 387) · a79230ba since Web Blok 386 (Server origin/sk ⊇ 372 · 374 · 377) · 16c91987 since Web Blok 376 (Server origin/sk, Blok 1022-S ⊇ 241 · 251 · 276 · 318 · 359 · 361 · 366) · 02904ccb since w-rol-322 (Server origin/sk ⊇ 180, KARAR 91 apostrophe); 9a2ed6a2 since w-taban-160/141; 6e300d8a since w-ayna-146 (Server 146); b8bba9fa since w-ayna-166 (Server 166); 220571a1 since w-ayna-180 (Server 180); 75524aee since w-info-101; 67f42daf since w-boards-104 (Server 105 sk-keys-hane ⊇ 104 sk-i18n-boards ⊇ 101); b59befa4 then a527bcc7 since w-paket-113 (Server 113 sk-tr-paket-forge ⊇ 105; Server 118 sk-tr-tek-cumle ⊇ 113); 8ec9b5c8 since w-tr-klavye-128 (Server 128 sk-tr-keyboard ⊇ 127: item "klavye", boards TR); 9a2ed6a2 since w-details-125 (Server 136 ⊇ 125 + 128: details open, MATCH_MARKET marketId)
const hasServer = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()

// The script run as it is, in a scratch copy of the repo's inputs (it writes next to itself; the repo is not touched).
// Outside node_modules: Node strips TypeScript types only outside it.
const TMP = mkdtempSync(join(tmpdir(), 'web6-tr-'))
function runIn(overrides: unknown): { status: number | null; stderr: string; tr: Record<string, string>; pending: string[]; source: { pendingByReason: Record<string, number> } } {
  rmSync(TMP, { recursive: true, force: true })
  for (const d of ['scripts', 'src/content/info', 'src/i18n/en', 'src/i18n/tr']) mkdirSync(join(TMP, d), { recursive: true })
  cpSync(join(ROOT, 'scripts/info-tr-al.ts'), join(TMP, 'scripts/info-tr-al.ts'))
  cpSync(join(ROOT, 'src/content/info/sheet-labels.json'), join(TMP, 'src/content/info/sheet-labels.json'))
  cpSync(join(ROOT, 'src/i18n/tr-pending.json'), join(TMP, 'src/i18n/tr-pending.json'))
  // Web Blok 325: the script reads the unapproved ledger for `onaysiz` overrides (KARAR 81).
  cpSync(join(ROOT, 'src/i18n/tr-onaysiz.json'), join(TMP, 'src/i18n/tr-onaysiz.json'))
  writeFileSync(join(TMP, 'src/content/info/web-overrides.json'), JSON.stringify(overrides, null, 2))
  const r = spawnSync(process.execPath, ['scripts/info-tr-al.ts'], { cwd: TMP, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: SHA }, encoding: 'utf8' })
  const read = (p: string) => (existsSync(join(TMP, p)) ? JSON.parse(readFileSync(join(TMP, p), 'utf8')) : null)
  return { status: r.status, stderr: r.stderr, tr: read('src/i18n/tr/info.json') ?? {}, pending: read('src/i18n/tr-pending.json')?.info ?? [], source: read('src/content/info/source.json') ?? { pendingByReason: {} } }
}
afterAll(() => rmSync(TMP, { recursive: true, force: true }))

const real = JSON.parse(readFileSync(join(ROOT, 'src/content/info/web-overrides.json'), 'utf8')) as { pages: Record<string, Record<string, unknown>> }
const page = 'landing.prototype'
// A fixture of the script's rule, in full: since X78b the real page keeps only two of these lines.
const fixture = { how: ['No blockchain and no real money in the web game.', 'Prices come from the game server, which reads them from Binance. Your balances are virtual $.', 'Your progress is stored only in this browser. Reset clears it.'], 'connects.here': 'Nothing leaves your browser except price requests to the game server.' }
const withTr = (tr: Record<string, unknown>) => ({ ...real, pages: { ...real.pages, [page]: { ...fixture, tr } } })
const trLines = { how: ['Web oyununda blokzincir ve gerçek para yok.', 'Fiyatlar oyun sunucusundan gelir.', 'İlerlemen yalnız bu tarayıcıda durur.'], 'connects.here': 'Tarayıcından yalnız oyun sunucusuna fiyat istekleri çıkar.' }

// Each case runs the whole script once against the server's git (~2 s each).
describe.skipIf(!hasServer)(`(a) info-tr-al reads approved Turkish for the web's own overrides (Server ${SHA})`, { timeout: 60_000 }, () => {
  it('approved (onayli): the override keys get their Turkish and leave the pending list', () => {
    const r = runIn(withTr({ durum: 'onayli', ...trLines }))
    expect(r.status, r.stderr).toBe(0)
    expect(r.tr[`${page}.how.0`]).toBe(trLines.how[0])
    expect(r.tr[`${page}.connects.here`]).toBe(trLines['connects.here'])
    expect(r.pending).not.toContain(`${page}.how.0`)
    expect(r.pending).not.toContain(`${page}.connects.here`)
  })

  it('a draft (taslak) is not approved: the keys stay pending under their own reason, no Turkish is written', () => {
    const r = runIn(withTr({ durum: 'taslak', ...trLines }))
    expect(r.status, r.stderr).toBe(0)
    expect(r.tr[`${page}.how.0`]).toBeUndefined()
    expect(r.pending).toEqual(expect.arrayContaining([`${page}.how.0`, `${page}.connects.here`]))
    expect(r.source.pendingByReason['web override TR draft (awaiting review)']).toBe(4)
  })

  it('a Turkish that does not match the English override (line count, a field with no override, a state) writes nothing', () => {
    expect(runIn(withTr({ durum: 'onayli', how: ['tek satır'] })).status).toBe(1)
    expect(runIn(withTr({ durum: 'onayli', title: 'Başlık' })).status).toBe(1)
    expect(runIn(withTr({ durum: 'tamam', ...trLines })).status).toBe(1)
  })

  it('without any override Turkish the output is the repo’s own, byte for byte (--check is clean)', () => {
    const r = spawnSync(process.execPath, ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_REF: SHA }, encoding: 'utf8' })
    expect(r.status, r.stderr).toBe(0)
  })
})

describe('(b) a day count in the interface language, from the catalog', () => {
  afterAll(() => void i18n.changeLanguage('en'))
  it('English: one day, N days, grouped', async () => {
    await i18n.changeLanguage('en')
    expect([fmtDaysT(1), fmtDaysT(5), fmtDaysT(1234)]).toEqual(['1 day', '5 days', '1,234 days'])
  })

  it('Turkish: the catalog’s words once approved; while pending it falls back to English (never made up)', async () => {
    await i18n.changeLanguage('tr')
    const approved = (i18n.getResource('tr', 'common', 'days_other') as string | undefined) != null
    if (!approved) expect(fmtDaysT(5)).toBe('5 days')
    i18n.addResource('tr', 'common', 'days_one', '{{n}} gün')
    i18n.addResource('tr', 'common', 'days_other', '{{n}} gün')
    expect([fmtDaysT(1), fmtDaysT(5)]).toEqual(['1 gün', '5 gün'])
    if (!approved) {
      i18n.removeResourceBundle?.('tr', 'common')
      i18n.addResourceBundle('tr', 'common', JSON.parse(readFileSync(join(ROOT, 'src/i18n/tr/common.json'), 'utf8')), true, true)
    }
  })

  it('the screens that show a day count use the catalog helper, not the English-only formatter', () => {
    for (const f of ['src/screens/Council.tsx', 'src/screens/Legend.tsx', 'src/screens/Streak.tsx']) {
      const src = readFileSync(join(ROOT, f), 'utf8')
      expect(src, f).not.toMatch(/\bfmtDays\(/)
      expect(src, f).toMatch(/fmtDaysT\(/)
    }
    expect(readFileSync(join(ROOT, 'src/i18n/en/common.json'), 'utf8')).toContain('"days_other": "{{n}} days"')
  })
})

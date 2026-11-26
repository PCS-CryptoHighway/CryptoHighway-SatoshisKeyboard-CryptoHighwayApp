// Web Blok 322 (KARAR 110 L4; DENETIM-ROL-SOZU-2-2026-10-16.md §C, §D D1, §F (c), §L L4; DERSLER KARAR 97, 101, 110):
// one English role, one Turkish word on every surface.
//   R1 §D D1 (KARAR 110 d, 97): the chart's offline capsule names the last real value "last seen", as the web's own
//      `terminal:sonGorulen` and iOS 258 do: EN "· last seen ${{price}} · {{age}} ago", TR "· son görülen ${{price}} ·
//      {{age}} önce"; terminalScreen TR says "son fiyat" nowhere (the market-data "last price" is another role, kept
//      in the ⓘ sheets); PriceChart still draws the key with the real price and its age.
//   R2 §C (KARAR 101, 110 c): settled/realized PnL is "sonuçlanmış": `liveTerminal:events.settled` TR "Sonuçlanmış
//      PnL", `liveGrowth:manip.realizedToday` TR "Bugün sonuçlanan"; EN unchanged; no web-owned TR catalog says
//      "Kapanmış PnL", "Gerçekleşmiş/Gerçekleşmemiş PnL" or "gerçekleşen" (info.json is the Server's mirror: its
//      manip.board lines change with Server L3, not here).
//   R3 the three new TR lines were listed unapproved (KARAR 81: the writer does not approve); TR read 41
//      (DENETIM-TR-ONAY-41-SERVER-WEB-2026-10-15.md §F #11–#13, karne/web/tr-onay-41/okuma.json) approved all three, so
//      the ledger is empty again: each row is ONAY on record, none is listed, none is pending (their words stay R1/R2).
//   R4 §F (c) (KARAR 91): the ⓘ mirror is re-run (scripts/info-tr-al.ts, never hand-edited) at Server origin/sk
//      02904ccb ⊇ 220571a1, the Server commit that made the apostrophe straight in EN and TR (220fabf4): info.json
//      carries no curly ’ in TR (the audit's 44 keys / 51 marks) nor in EN (363 Server keys, the same rule; the 35
//      EN keys the web overrides itself follow with R5). The 44 TR keys
//      changed by the apostrophe only and equal the Server's info-tr byte for byte: 02904ccb all 44; sk-server-241
//      71bac92e 43, and `strike.trial.how.3` is the named one: 241 rewrote that whole page (EN too, ceee0b82), so it
//      lands with the mirror of 241, not one line of it here. Self-closing: the day the web holds 241's line, R4c
//      fails until the exception is removed. The same move brings two Server lines, EN + TR (arcade.pool.how.4,
//      vote.markets.how.0), and re-pins the mirror tests (w-ayna-146/180, w-boards-104, web6-tr, w-tr-klavye-128,
//      w-kaynak-2).
//   R5 KARAR 91 on the web's own ⓘ English (src/content/info/web-overrides.json, orkestra 571a6c0f after Blok 322): no
//      curly ’ in any override string, EN or TR; the 35 keys that carried it at 27873ab (50 marks, all EN) changed by
//      the apostrophe only (the text is the same), and info.json EN, generated from it, carries none.
//
// The Server is read from git (SK_SERVER_DIR; both pins are commit ids, any Server worktree holds them); no Server =
// the R4 Server checks are skipped (a SK_SERVER_DIR that is not a checkout throws, helpers/server.ts).
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const PRESENT = serverPresent(SERVER)
const SK_PIN = '36933f6d' // 36933f6d since Web #214 (Server main 36933f6d: #332 EN mode names · #430 KARAR 172 poz labels · #136 KARAR 169 last-trade lock · #423/#427 P03/P15 fee lines; ⊇ b58e35ad) · b58e35ad since Web #408 (Server #399 b58e35ad: Onay 231 closed-root words, KARAR 167 · terminal hata.sayi ⊇ 1639146b) · 1639146b since Web X395 (Server sk-x395-aktif-odul: Onay 294 2.b-2.e bar.h2o.nasil[2] ⊇ eec40cce origin/sk ⊇ fa02f030) · fa02f030 since Web Onay 287-289 (Server sk-onay-287-288-icerik: Onay 287 1-2 · 7a and Onay 289 3c ⊇ 94915533 origin/sk, Onay 286 2 ⊇ c5d9cf2f) · c5d9cf2f since Web X224 (Server origin/sk: X223 p18Izleme pencere, no catalog change ⊇ 98d4b2ef) · 98d4b2ef since Web X200 (Server origin/sk: train p18.siradaki NEXT / SIRADAKİ, Onay 280 ⊇ cf94ee4a) · cf94ee4a since Web X145 (Server origin/sk: P18 piyasaPayi X132, no catalog byte ⊇ a2c60f4d) · a2c60f4d since Web X122 (Server origin/sk: train hata.ESZAMANLI, Onay 271 ⊇ 52710750) · 52710750 since Web X110 (Server sk-x110: Onay 266 profile.card ⊇ c75346ae) · c75346ae since Web X121 (Server origin/sk, X120 Onay 269 ⊇ 4eb7a436) · 4eb7a436 since Web X99 (Server origin/sk, X93 + Onay seals ⊇ c0aa922c) · c0aa922c since Web X73-W (Server origin/sk, X73-S + Onay 257/259 seals ⊇ de3ae23c) · de3ae23c since Web Blok 509 (Server origin/sk, Blok 506 ⊇ fa9206fc) · fa9206fc since Web Blok 481 (Server sk-server-zar-481, Blok 481 ⊇ fee80f77) · fee80f77: Server origin/sk (Blok 466), the ⓘ mirror since Web Blok 471 (5453afec since 449-W; ebdff89a since 436-W; 3db04970 since 391; b0455aec since 393; a79230ba since 386; 16c91987 since 376; 02904ccb, R4 as written)
const PIN_322 = '02904ccb' // the Server the 44 were measured against when this block landed
const BASE = '5bffdf1'
// Web Blok 376: three of the 44 are new Server sentences at 16c91987 (approved there), not an apostrophe change:
// strike.trial.how.3 (Server 241's rewritten page, the exception R4c named until the web mirrored 241),
// ch.activity.modules.how.1 (KARAR 114 LASER) and overlay.throne.what (Blok 366 «koruyucu»). Named; each must differ
// from its 5bffdf1 line and equal the Server's. Web Blok 386 (Server a79230ba) adds landing.keyboard.how.2 (KARAR 118 a
// «teçhizat», Server 374). Web Blok 449-W (Server 426 bf4a04bb, KARAR 123 S2 «reforge işlemi», approval 94-S) adds
// bar.standard.connects.here, landing.keyboard.connects.here and transparency.stock.how.0. Web Blok 471 (Server 438-S in
// fee80f77, KARAR 123 S2 «vuruş», approval 106) adds ch.activity.streak.how.1.
const REWRITTEN_376: readonly string[] = ['bar.standard.connects.here', 'ch.activity.modules.how.1', 'ch.activity.streak.how.1', 'landing.keyboard.connects.here', 'landing.keyboard.how.2', 'overlay.throne.what', 'strike.trial.how.3', 'transparency.stock.how.0']
// Web X73-W (mirror de3ae23c → c0aa922c): vote.weight.connects.here was rewritten by X73-S (Onay 257 #14, «reforge KEYS'i»
// → «Reforge KEYS'i», the name). R4c still pins all 44 to SK_PIN byte for byte; this one is no longer the PIN_322 byte.
// Web Onay 287-289 (mirror c5d9cf2f → fa02f030): manip.position.how.0 was rewritten by Server Onay 289 (3c), «Maliyet:» → «Bedel:».
const REWRITTEN: readonly string[] = [...REWRITTEN_376, 'vote.weight.connects.here', 'manip.position.how.0']

const NEW_TR: Record<string, { en: string; tr: string }> = {
  'terminalScreen:chart.offline.lastPrice': { en: '· last seen ${{price}} · {{age}} ago', tr: '· son görülen ${{price}} · {{age}} önce' },
  'liveTerminal:events.settled': { en: 'Settled PnL', tr: 'Sonuçlanmış PnL' },
  'liveGrowth:manip.realizedToday': { en: 'Realized today', tr: 'Bugün sonuçlanan' },
}
const text = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return cat(lang, ns)[k]
}

describe('R1 · the offline capsule says "last seen" (KARAR 110 d, 97)', () => {
  const id = 'terminalScreen:chart.offline.lastPrice'
  it('R1a EN and TR word for word', () => {
    expect(text('en', id)).toBe(NEW_TR[id]!.en)
    expect(text('tr', id)).toBe(NEW_TR[id]!.tr)
  })
  it('R1b the same family as the web terminal\'s own "last seen" line', () => {
    expect(cat('en', 'terminal').sonGorulen).toMatch(/^last seen /)
    expect(cat('tr', 'terminal').sonGorulen).toMatch(/^son görülen /)
  })
  it('R1c terminalScreen TR says "son fiyat" nowhere (key named)', () => {
    const hits = Object.entries(cat('tr', 'terminalScreen')).filter(([, v]) => /son fiyat/iu.test(v)).map(([k]) => k)
    expect(hits).toEqual([])
  })
  it('R1d PriceChart still draws the key with the real price and its age', () => {
    expect(read('src/screens/terminal/PriceChart.tsx')).toMatch(/t\('chart\.offline\.lastPrice', \{ price: fmtPrice\(quote\.price, currentLang\(\)\), age: fmtAgoT\(now - quote\.ts\) \}\)/)
  })
})

describe('R2 · settled / realized PnL is "sonuçlanmış" (KARAR 101, 110 c)', () => {
  for (const id of ['liveTerminal:events.settled', 'liveGrowth:manip.realizedToday']) {
    it(`R2a ${id} EN unchanged, TR word for word`, () => {
      expect(text('en', id)).toBe(NEW_TR[id]!.en)
      expect(text('tr', id)).toBe(NEW_TR[id]!.tr)
    })
  }
  it('R2b the info rows still read these keys', () => {
    expect(read('src/content/info/live/terminal.ts')).toMatch(/\[L\('events\.settled'\), /)
    expect(read('src/content/info/live/growth.ts')).toMatch(/\[L\('manip\.realizedToday'\), /)
  })
  it('R2c no web-owned TR catalog says Kapanmış PnL, Gerçekleşmiş/Gerçekleşmemiş PnL or gerçekleşen', () => {
    const bad = /kapanmış pnl|gerçekleşmiş pnl|gerçekleşmemiş pnl|gerçekleşen/iu
    const hits: string[] = []
    for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((n) => n.endsWith('.json') && n !== 'info.json')) {
      for (const [k, v] of Object.entries(json<Record<string, string>>(`src/i18n/tr/${f}`))) if (bad.test(v.toLocaleLowerCase('tr'))) hits.push(`${f} ${k}`)
    }
    expect(hits).toEqual([])
  })
})

describe('R3 · the three new TR lines were read (TR read 41) and left the ledger (KARAR 81)', () => {
  it('the reading record names each row ONAY, from the e8f98c3 ledger', () => {
    const r = json<{ anlik: string; kaynak: string; satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-41/okuma.json')
    expect(r.anlik).toBe('e8f98c3')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-41-SERVER-WEB-2026-10-15\.md/)
    expect(r.satirlar.map((x) => x.id).sort()).toEqual(Object.keys(NEW_TR).sort())
    expect(r.satirlar.every((x) => x.hukum === 'ONAY')).toBe(true)
    const snap = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${r.anlik}:src/i18n/tr-onaysiz.json`], { encoding: 'utf8' })) as Record<string, string[]>
    expect(r.satirlar.map((x) => x.id)).toEqual(Object.entries(snap).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)))
  })
  it('the ledger is empty', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    expect(Object.entries(ledger).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`))).toEqual([])
  })
  it('none is pending', () => {
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    for (const id of Object.keys(NEW_TR)) {
      const [ns, k] = id.split(':') as [string, string]
      expect(pending[ns] ?? [], id).not.toContain(k)
    }
  })
  it('the named exception is gone: helpers/tr-onay.ts exports no LATER_ROWS', () => {
    expect(read('tests/helpers/tr-onay.ts')).not.toMatch(/export const LATER_ROWS/)
  })
})

// ---- R4 · info.json TR straight apostrophe (KARAR 91) ------------------------------------------------------------

const trInfo = () => cat('tr', 'info')
const baseTr = () => JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${BASE}:src/i18n/tr/info.json`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })) as Record<string, string>
const curlyAtBase = () => Object.entries(baseTr()).filter(([, v]) => v.includes('’'))

const FIELD: Record<string, string> = { baslik: 'title', nedir: 'what', nasil: 'how', prototip: 'connects.here', dengeler: 'tradeoffs' }
function serverTr(pin: string): Record<string, string> {
  const git = (args: string[]) => execFileSync('git', ['-C', SERVER, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  const out: Record<string, string> = {}
  const dir = 'src/content/sk/info-tr'
  for (const path of git(['ls-tree', '--name-only', pin, `${dir}/`]).split('\n').filter((p) => p.endsWith('.json'))) {
    const g = JSON.parse(git(['show', `${pin}:${path}`])) as { sayfalar: Record<string, Record<string, string | string[]>> }
    for (const [id, page] of Object.entries(g.sayfalar)) {
      for (const [field, value] of Object.entries(page)) {
        const name = FIELD[field]
        if (!name) continue
        if (Array.isArray(value)) value.forEach((line, i) => (out[`${id}.${name}.${i}`] = line))
        else out[`${id}.${name}`] = value
      }
    }
  }
  return out
}

describe('R4 · info.json TR has the Server\'s straight apostrophe (KARAR 91, §F c)', () => {
  it('R4a no curly ’ in info.json, TR or EN (the web\'s own EN overrides included, R5)', () => {
    for (const lang of ['tr', 'en'] as const) expect(Object.entries(cat(lang, 'info')).filter(([, v]) => v.includes('’')).map(([k]) => k), lang).toEqual([])
  })
  it('R4d source.json names Server 36933f6d (⊇ b58e35ad ⊇ ⊇ 1639146b ⊇ fa02f030 ⊇ c5d9cf2f ⊇ 98d4b2ef ⊇ cf94ee4a ⊇ a2c60f4d ⊇ 52710750 ⊇ c75346ae the mirror is generated, not edited)', () => {
    expect(json<{ server: { commit: string } }>('src/content/info/source.json').server.commit.startsWith(SK_PIN)).toBe(true)
  })
  it('R4b the 44 keys that carried it at 5bffdf1 changed by the apostrophe only (but the named Server rewrites)', () => {
    const base = curlyAtBase()
    expect(base).toHaveLength(44)
    expect(base.reduce((n, [, v]) => n + v.split('’').length - 1, 0)).toBe(51)
    const now = trInfo()
    for (const [k, v] of base) {
      if (REWRITTEN.includes(k)) expect(now[k], k).not.toBe(v.replaceAll('’', "'"))
      else expect(now[k], k).toBe(v.replaceAll('’', "'"))
    }
  })
  it.skipIf(!PRESENT)('R4c the 44 = Server info-tr byte for byte: Server 3db04970 all; 02904ccb all but the named rewrites', () => {
    const now = trInfo()
    const sk = serverTr(SK_PIN)
    const s322 = serverTr(PIN_322)
    const keys = curlyAtBase().map(([k]) => k)
    for (const k of keys) expect(now[k], `${k} @ ${SK_PIN}`).toBe(sk[k])
    for (const k of keys.filter((x) => !REWRITTEN.includes(x))) expect(now[k], `${k} @ ${PIN_322}`).toBe(s322[k])
    for (const k of REWRITTEN) expect(keys, k).toContain(k)
  })
})

// ---- R5 · the web's own ⓘ overrides (KARAR 91) ------------------------------------------------------------------

const OVERRIDES = 'src/content/info/web-overrides.json'
const BASE_OV = '27873ab'
function strings(o: unknown, path = ''): Array<[string, string]> {
  if (typeof o === 'string') return [[path, o]]
  if (Array.isArray(o)) return o.flatMap((v, i) => strings(v, `${path}/${i}`))
  if (o && typeof o === 'object') return Object.entries(o).flatMap(([k, v]) => strings(v, `${path}/${k}`))
  return []
}

describe('R5 · web-overrides.json says the straight apostrophe (KARAR 91)', () => {
  const now = () => new Map(strings(json<unknown>(OVERRIDES)))
  const atBase = () => strings(JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${BASE_OV}:${OVERRIDES}`], { encoding: 'utf8' })) as unknown)
  it('R5a no curly ’ in any override string, EN or TR', () => {
    expect([...now()].filter(([, v]) => v.includes('’')).map(([p]) => p)).toEqual([])
  })
  it('R5b the 35 strings that carried it at 27873ab (50 marks, EN only) changed by the apostrophe only; nothing else moved', () => {
    const base = atBase()
    const curly = base.filter(([, v]) => v.includes('’'))
    expect(curly).toHaveLength(35)
    expect(curly.reduce((n, [, v]) => n + v.split('’').length - 1, 0)).toBe(50)
    expect(curly.filter(([p]) => p.includes('/tr/'))).toEqual([])
    // Named later change: Web Blok 325 adds the narrowed page `ch.item.offers` (w-crowd-325 B2) and one sentence at the end of
    // `note` and `source`; every string that was here stays, the apostrophe aside, and nothing else is added.
    const later = (p: string) => p.startsWith('/pages/ch.item.offers/')
    const appended = new Set(['/note', '/source'])
    // Web Blok 388 (w-soz-388 S2 pins it; TR read 84 ONAY): events.page TR says «şanstır» (KARAR 59 e).
    // Web Blok 391 (KARAR 121 wave 1; TR read 87; tools/ek391/ek391_capa.json pins the bytes): four override TR lines.
    const changed391 = (JSON.parse(readFileSync(join(ROOT, 'tools/ek391/ek391_capa.json'), 'utf8')) as Array<{ dosya: string; anahtar: string }>)
      .filter((c) => c.dosya === 'src/content/info/web-overrides.json')
      .map((c) => `/pages/${c.anahtar.replace(/^pages\./, '').replace(/\.tr\.connects\.here$/, '')}/tr/connects.here`)
    const changed388 = new Set(['/pages/events.page/tr/connects.here', ...changed391])
    // Web Blok 464 (KARAR 135 a; TR read 112 ONAY): the Perps flow panel reads GET /sk/flow, so its sentence is pinned new.
    const changed464 = new Map([
      ['/pages/perps.flow/connects.here', "Live from the game server's flow. Closed while the server keeps it off; OFFLINE when there is no connection."],
      ['/pages/perps.flow/tr/connects.here', 'Oyun sunucusunun akışından canlı. Sunucu kapalı tuttuğunda kapalı; bağlantı yoksa ÇEVRİMDIŞI.'],
    ])
    // Web X78b (X76-W A3): pages whose override went stale in every build leave, and the Server's approved bytes show;
    // landing.prototype loses its false `connects.here`; TR read 262 adds three «browser» lines to BTC Fall.
    const goneX78 = new Set(['arcade.page', 'arcade.feed', 'arcade.board', 'craft.team', 'craft.ghost', 'manip.page', 'manip.copies', 'manip.market', 'manip.book', 'manip.whale', 'manip.records', 'manip.board'])
    const gone = (p: string) => goneX78.has(p.split('/')[2] ?? '') || /^\/pages\/landing\.prototype\/(tr\/)?connects\.here$/.test(p)
    const addedX78 = (p: string) => /^\/pages\/(btcfall\.page\/(tr\/)?tradeoffs|btcfall\.score\/(tr\/)?(what|how))(\/|$)/.test(p)
    // Web X92 (TR reads 264, 264b): the «browser» lines of five pages.
    const addedX92 = (p: string) => /^\/pages\/(forge\.dice|forge\.trial|profile\.card|train\.page|train\.lesson)\//.test(p)
    const cur = now()
    expect([...cur.keys()].filter((p) => !later(p) && !addedX78(p) && !addedX92(p))).toEqual(base.map(([p]) => p).filter((p) => !gone(p)))
    for (const [p, v] of base) {
      if (gone(p)) continue
      if (appended.has(p)) expect(cur.get(p)!.startsWith(v.replaceAll('’', "'")), p).toBe(true)
      else if (changed388.has(p)) expect(cur.get(p), p).not.toBe(v)
      else if (changed464.has(p)) expect(cur.get(p), p).toBe(changed464.get(p))
      else expect(cur.get(p), p).toBe(v.replaceAll('’', "'"))
    }
  })
})

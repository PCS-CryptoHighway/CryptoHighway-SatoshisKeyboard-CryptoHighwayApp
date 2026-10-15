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
//   R3 the three new TR lines are listed unapproved (KARAR 81: the writer does not approve) and nothing else is.
//   R4 §F (c) (KARAR 91): the ⓘ mirror is re-run (scripts/info-tr-al.ts, never hand-edited) at Server origin/sk
//      02904ccb ⊇ 220571a1, the Server commit that made the apostrophe straight in EN and TR (220fabf4): info.json
//      carries no curly ’ in TR (the audit's 44 keys / 51 marks) nor in its Server EN (363 keys, the same rule; the 35
//      EN keys the web overrides itself keep the web's own apostrophe, a later slice). The 44 TR keys
//      changed by the apostrophe only and equal the Server's info-tr byte for byte: 02904ccb all 44; sk-server-241
//      71bac92e 43, and `strike.trial.how.3` is the named one: 241 rewrote that whole page (EN too, ceee0b82), so it
//      lands with the mirror of 241, not one line of it here. Self-closing: the day the web holds 241's line, R4c
//      fails until the exception is removed. The same move brings two Server lines, EN + TR (arcade.pool.how.4,
//      vote.markets.how.0), and re-pins the mirror tests (w-ayna-146/180, w-boards-104, web6-tr, w-tr-klavye-128,
//      w-kaynak-2).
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
const SK_PIN = '02904ccb'
const PIN_241 = '71bac92e'
const BASE = '5bffdf1'
const REWRITTEN_241 = 'strike.trial.how.3'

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

describe('R3 · the three new TR lines are listed unapproved (KARAR 81)', () => {
  it('the ledger is exactly these three rows', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    const rows = Object.entries(ledger).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`))
    expect(rows.sort()).toEqual(Object.keys(NEW_TR).sort())
  })
  it('none is pending', () => {
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    for (const id of Object.keys(NEW_TR)) {
      const [ns, k] = id.split(':') as [string, string]
      expect(pending[ns] ?? [], id).not.toContain(k)
    }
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
  // EN keys the web writes itself (src/content/info/web-overrides.json: the web's own English wins over the Server's)
  // are not the Server's mirror; their apostrophe is the web's (35 keys at this block, named in DURUM, a later slice).
  const webOwned = (k: string) =>
    Object.entries(json<{ pages: Record<string, Record<string, unknown>> }>('src/content/info/web-overrides.json').pages).some(([id, fields]) =>
      Object.keys(fields).some((f) => f !== 'tr' && (k === `${id}.${f}` || k.startsWith(`${id}.${f}.`))),
    )
  it('R4a no curly ’ in info.json TR; none in EN outside the web\'s own override lines', () => {
    expect(Object.entries(cat('tr', 'info')).filter(([, v]) => v.includes('’')).map(([k]) => k)).toEqual([])
    expect(Object.entries(cat('en', 'info')).filter(([k, v]) => v.includes('’') && !webOwned(k)).map(([k]) => k)).toEqual([])
  })
  it('R4d source.json names Server 02904ccb (the mirror is generated, not edited)', () => {
    expect(json<{ server: { commit: string } }>('src/content/info/source.json').server.commit.startsWith(SK_PIN)).toBe(true)
  })
  it('R4b the 44 keys that carried it at 5bffdf1 changed by the apostrophe only', () => {
    const base = curlyAtBase()
    expect(base).toHaveLength(44)
    expect(base.reduce((n, [, v]) => n + v.split('’').length - 1, 0)).toBe(51)
    const now = trInfo()
    for (const [k, v] of base) expect(now[k], k).toBe(v.replaceAll('’', "'"))
  })
  it.skipIf(!PRESENT)('R4c the 44 = Server info-tr byte for byte: origin/sk 02904ccb all; sk-server-241 71bac92e all but its rewritten page', () => {
    const now = trInfo()
    const sk = serverTr(SK_PIN)
    const s241 = serverTr(PIN_241)
    const keys = curlyAtBase().map(([k]) => k)
    for (const k of keys) expect(now[k], `${k} @ ${SK_PIN}`).toBe(sk[k])
    for (const k of keys.filter((x) => x !== REWRITTEN_241)) expect(now[k], `${k} @ ${PIN_241}`).toBe(s241[k])
    // The named exception: 241's line is a new sentence on a rewritten page (EN too). When the web mirrors it, remove this.
    expect(keys).toContain(REWRITTEN_241)
    expect(s241[REWRITTEN_241]).toBeTruthy()
    expect(now[REWRITTEN_241], 'web holds 241 now: remove the REWRITTEN_241 exception').not.toBe(s241[REWRITTEN_241])
  })
})

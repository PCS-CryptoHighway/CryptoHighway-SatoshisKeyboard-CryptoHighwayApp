// Web Blok 386 (w-ayna-386; orkestra 571a6c0f 10-22): the web mirrors Server origin/sk a79230ba (⊇ 372 · 374 · 377).
// Every Turkish line it brings is approved on the Server (TR readings 72 … 79); the web writes no Turkish of its own.
//   A1 the pin: src/content/info/source.json names a79230ba (since Web Blok 393 a later commit that holds it), and
//      info-tr-al --check against the mirrored commit is clean.
//   A2 the lines the orkestra named arrive as the Server writes them: `wallet.activity.how.0` «Quantum Reforge
//      vuruşları» (KARAR 58 b), «teçhizat» (KARAR 118 a), doctrine «hat» (onay 73 D-1), drop «oran» and packs «Açık
//      oranlar» (KARAR 59 e); the UI copies `ors:defter.bos` (oran) and `terminal:sonGorulenOnce` / `grafik.sonGorulen`.
//   G1 the agent glossary: `glossary.leverage` TR is Server `ajan:sozluk.leverage` + the web's own `{{now}}` slot
//      (EN is the same shape: Server EN + `{{now}}`); `glossary.packs` TR is Server `ajan:sozluk.packs` byte for byte
//      (its EN is the Server's); no glossary line still holds a Server ajan line that a79230ba rewrote.
//   L1 no new local Turkish: the web TR ledger (src/i18n/tr-onaysiz.json) stays empty.
//
// The Server is read from git (SK_SERVER_DIR, default ../Server; the pins are commit ids); no Server = the Server
// checks are skipped (a SK_SERVER_DIR that is not a checkout throws, helpers/server.ts).
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ledgerButX151 } from './helpers/tr-onay'
import { serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const SHA = 'a79230ba' // Server origin/sk, ⊇ 372 · 374 · 377
const OLD = '16c91987' // the previous mirror (Web Blok 376)
const PRESENT = serverPresent(SERVER)
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const show = (ref: string, path: string) => execFileSync('git', ['-C', SERVER, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
const serverUi = (ref: string, lang: 'en' | 'tr', group: string) => JSON.parse(show(ref, `src/content/sk/i18n/${lang}/${group}.json`)) as Record<string, string>

describe(`A · the web mirrors Server origin/sk ${SHA}`, () => {
  // Web Blok 393 moved the mirror on (b0455aec ⊇ a79230ba): the pin is the mirrored commit or a Server commit after it.
  const pin = () => json<{ server: { commit: string; ref: string } }>('src/content/info/source.json').server
  it(`A1 source.json names ${SHA} or a later Server commit`, () => {
    if (!PRESENT) return void expect(pin().commit.startsWith(SHA)).toBe(true)
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', SHA, pin().commit])).not.toThrow()
  })
  it.skipIf(!PRESENT)('A1 info-tr-al --check against the mirrored commit is clean', () => {
    const run = () =>
      execFileSync('node', ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: pin().ref }, encoding: 'utf8', stdio: 'pipe' })
    expect(run).not.toThrow()
  }, 60_000)
  it('A2 the named ⓘ lines say what the Server says', () => {
    const tr = cat('tr', 'info')
    expect(tr['wallet.activity.how.0']).toMatch(/^Başlangıç paketi, Quantum Reforge vuruşları, /)
    expect(tr['terminal.leverage.title']).toBe('Kaldıraç teçhizattır')
    expect(tr['inventory.slots.title']).toBe('Teçhizat yuvaları')
    expect(tr['ch.activity.lfa.how.4']).toBe('Doktrin hattından relic düşmez; kazanılır.')
    expect(tr['lfa.page.how.2']).toBe('Kombo iyileştikçe düşüş oranı artar: gold ve LFK eşyaları düşer.')
    expect(tr['packs.odds.title']).toBe('Açık oranlar')
    for (const [k, v] of Object.entries(tr)) expect(v.toLocaleLowerCase('tr'), k).not.toMatch(/ekipman/u)
  })
  it('A2 the UI copies: ors defter.bos says «oranı»; the terminal last-seen lines are there, EN + TR', () => {
    expect(cat('tr', 'ors')['defter.bos']).toBe('Her vuruş buraya oranı, atışı ve bedeliyle düşer.')
    expect(cat('en', 'terminal')['sonGorulenOnce']).toBe('last seen {{p1}} · {{p2}} ago')
    expect(cat('tr', 'terminal')['grafik.sonGorulen']).toBe('ÇEVRİMDIŞI · son görülen {{p1}} · {{p2}} önce')
  })
})

describe('G · the agent glossary', () => {
  it.skipIf(!PRESENT)('G1 glossary.leverage = Server sozluk.leverage + {{now}}, EN and TR; glossary.packs = Server sozluk.packs', () => {
    for (const lang of ['en', 'tr'] as const) {
      const s = serverUi(SHA, lang, 'ajan')
      expect(cat(lang, 'agent')['glossary.leverage'], lang).toBe(`${s['sozluk.leverage']}{{now}}`)
      expect(cat(lang, 'agent')['glossary.packs'], lang).toBe(s['sozluk.packs'])
    }
    expect(cat('tr', 'agent')['glossary.leverage']).toContain('teçhizattır')
  })
  it.skipIf(!PRESENT)(`G1 no web line holds a Server ajan line that ${SHA} rewrote`, () => {
    for (const lang of ['en', 'tr'] as const) {
      const before = serverUi(OLD, lang, 'ajan')
      const now = serverUi(SHA, lang, 'ajan')
      const stale = Object.keys(before).filter((k) => now[k] !== before[k]).map((k) => before[k]!)
      for (const [k, v] of Object.entries(cat(lang, 'agent'))) for (const old of stale) expect(v === old || v === `${old}{{now}}`, `${lang} agent:${k}`).toBe(false)
    }
  })
})

describe('L · no new local Turkish', () => {
  it('L1 the web TR ledger is empty', () => {
    expect(ledgerButX151()).toEqual({}) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
  })
})

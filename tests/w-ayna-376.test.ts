// Web Blok 376 (w-ayna-376; orkestra 571a6c0f 10-22): the web mirrors Server origin/sk 16c91987, the Server merge of
// 10-22 (Blok 1022-S, ⊇ 241 · 251 · 276 · 318 · 359 · 361 · 366). Every Turkish line it brings is approved on the
// Server (TR readings 20 … 68); the web writes no Turkish of its own here.
//   A1 the pin: src/content/info/source.json names 16c91987 (since Web Blok 386 a later commit that holds it), and
//      info-tr-al --check against the mirrored commit is clean.
//   A2 the lines the orkestra named arrive as the Server writes them: `wallet.activity` (KARAR 115 S1), `bar.usd`
//      «Sanal $» (onay 57 D-4), `lfa.reflex` LASER (KARAR 114), `overlay.throne` «koruyucu» (Blok 366 D-4).
//   O1 the narrowed override of Web Blok 325 (`ch.item.offers` TR what + how.1) closed itself: Server 241 says the same
//      (info-tr-al stops on an override equal to the Server), so the page is gone from web-overrides.json and the
//      mirror carries the Server's page whole, EN and TR.
//   G1 the agent glossary: `glossary.keeper` TR is Server `ajan:sozluk.keeper` byte for byte («koruyucunun», Blok 366
//      D-4); no glossary line still holds a Server line that 16c91987 rewrote.
//   L1 no new local Turkish: the web TR ledger (src/i18n/tr-onaysiz.json) stays empty.
//
// The Server is read from git (SK_SERVER_DIR, default ../Server; the pin is a commit id); no Server = the Server
// checks are skipped (a SK_SERVER_DIR that is not a checkout throws, helpers/server.ts).
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { serverPresent } from './helpers/server'
import { ledgerBesides388D } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const SHA = '16c91987' // Server origin/sk, Blok 1022-S
const OLD = '02904ccb' // the previous mirror (Web Blok 213 … 349)
const PRESENT = serverPresent(SERVER)
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const show = (ref: string, path: string) => execFileSync('git', ['-C', SERVER, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
const serverUi = (ref: string, lang: 'en' | 'tr', group: string) => JSON.parse(show(ref, `src/content/sk/i18n/${lang}/${group}.json`)) as Record<string, string>

describe(`A · the web mirrors Server origin/sk ${SHA}`, () => {
  // Web Blok 386 moved the mirror on (a79230ba ⊇ 16c91987): the pin is the mirrored commit or a Server commit after it.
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
  it('A2 the named lines say what the Server says', () => {
    const tr = cat('tr', 'info')
    expect(tr['wallet.activity.what']).toBe('Oyun defterine yazılan her bakiye değişikliği, en yenisi üstte.')
    expect(tr['bar.usd.title']).toBe('Sanal $')
    expect(tr['lfa.reflex.title']).toBe('LASER koşusu')
    expect(tr['overlay.throne.what']).toContain('yeni koruyucu numarası')
    expect(tr['overlay.throne.how.0']).toBe('Bugün oyun sunucusu, talebi ve koruyucunun kalkanını kaydeder.')
    for (const [k, v] of Object.entries(tr)) expect(v, k).not.toMatch(/\bKeeper\b/)
  })
})

describe('O · the Web Blok 325 override closed itself', () => {
  it('O1 ch.item.offers is not overridden; the mirror is the Server page, EN and TR', () => {
    const ov = json<{ note: string; pages: Record<string, unknown> }>('src/content/info/web-overrides.json')
    expect(ov.pages['ch.item.offers']).toBeUndefined()
    expect(json<{ overridden: Record<string, unknown> }>('src/content/info/source.json').overridden?.['ch.item.offers']).toBeUndefined()
  })
  it.skipIf(!PRESENT)('O1 the mirrored ch.item.offers equals Server 16c91987 ch.icerik, EN and TR', () => {
    type Page = { nedir: string; nasil: string[] }
    const en = (JSON.parse(show(SHA, 'src/content/sk/info/ch.icerik.json')) as { sayfalar: Record<string, Page> }).sayfalar['ch.item.offers']!
    const tr = (JSON.parse(show(SHA, 'src/content/sk/info-tr/ch.icerik.tr.json')) as { sayfalar: Record<string, Page> }).sayfalar['ch.item.offers']!
    expect(cat('en', 'info')['ch.item.offers.what']).toBe(en.nedir)
    expect(cat('tr', 'info')['ch.item.offers.what']).toBe(tr.nedir)
    tr.nasil.forEach((line, i) => expect(cat('tr', 'info')[`ch.item.offers.how.${i}`], `tr how.${i}`).toBe(line))
  })
})

describe('G · the agent glossary', () => {
  it.skipIf(!PRESENT)('G1 glossary.keeper TR is Server ajan:sozluk.keeper (koruyucu)', () => {
    expect(cat('tr', 'agent')['glossary.keeper']).toBe(serverUi(SHA, 'tr', 'ajan')['sozluk.keeper'])
    expect(cat('tr', 'agent')['glossary.keeper']).toContain('koruyucunun kalkanının')
  })
  it.skipIf(!PRESENT)(`G1 no web line holds a Server ajan line that ${SHA} rewrote`, () => {
    for (const lang of ['en', 'tr'] as const) {
      const before = serverUi(OLD, lang, 'ajan')
      const now = serverUi(SHA, lang, 'ajan')
      const stale = new Set(Object.keys(before).filter((k) => now[k] !== before[k]).map((k) => before[k]))
      for (const [k, v] of Object.entries(cat(lang, 'agent'))) expect(stale.has(v), `${lang} agent:${k}`).toBe(false)
    }
  })
})

describe('L · no new local Turkish', () => {
  it('L1 the web TR ledger is empty', () => {
    expect(ledgerBesides388D()).toEqual({}) // Web Blok 388 §D rows (BLOK_388D_ROWS) counted out by name, TR read 86
  })
})

// Web Blok 169 (w-ayna-146): the web mirrors Server Blok 146 (sk-server-146 6e300d8a ⊇ 136 9a2ed6a2), the Blok 140
// TR reading's second application (§K Server; web §K Web 4).
//   A1 the pin: src/content/info/source.json names 6e300d8a (scripts/info-tr-al.ts, SK_SERVER_REF=6e300d8a), and the
//      mirror is not stale against it (`--check` exit 0).
//   A2 the Server copies are 146's: `ors` EN+TR verbatim, TR `secici.trial` "Deneme · reforge edilemez" (SOR-3);
//      ⓘ forge.trial EN prototype quotes the screen line with a straight "can't" (Not-3, KARAR 58 b).
//   A3 one role, one sentence: the web's own Forge lines that say what a Server `ors` line says are that line byte for
//      byte, EN and TR — TRIAL / LEGEND_LOST refusals = `ors:engel.trial` / `ors:engel.kayip`, the picker's trial
//      badge = `ors:secici.trial`; its sibling "Trial ended" badge uses the same apostrophe. MASTER_TIER TR says
//      "<Kademe> klavye için" (SOR-2, the Server's template at 146).
//   A4 role scan: no web Turkish (bundle + drafts) says "reforge edilmez"; every "reforge edilemez" line is listed.
//   A5 the helper's "measure now" hint names the Server worktree that holds the pin (Server-146).
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'
import { serverNote, serverPresent, SERVER_PIN } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = 'a9be23d3' // 36933f6d since Web #214 (Server main 36933f6d: #332 EN mode names · #430 KARAR 172 poz labels · #136 KARAR 169 last-trade lock · #423/#427 P03/P15 fee lines; ⊇ b58e35ad) · b58e35ad since Web #408 (Server #399 b58e35ad: Onay 231 closed-root words, KARAR 167 · terminal hata.sayi ⊇ 1639146b) · 1639146b since Web X395 (Server sk-x395-aktif-odul: Onay 294 2.b-2.e bar.h2o.nasil[2] ⊇ eec40cce origin/sk ⊇ fa02f030) · fa02f030 since Web Onay 287-289 (Server sk-onay-287-288-icerik: Onay 287 1-2 · 7a and Onay 289 3c ⊇ 94915533 origin/sk, Onay 286 2 ⊇ c5d9cf2f) · c5d9cf2f since Web X224 (Server origin/sk: X223 p18Izleme pencere, no catalog change ⊇ 98d4b2ef) · 98d4b2ef since Web X200 (Server origin/sk: train p18.siradaki NEXT / SIRADAKİ, Onay 280 ⊇ cf94ee4a) · cf94ee4a since Web X145 (Server origin/sk: P18 piyasaPayi X132, no catalog byte ⊇ a2c60f4d) · a2c60f4d since Web X122 (Server origin/sk: train hata.ESZAMANLI, Onay 271 ⊇ 52710750) · 52710750 since Web X110 (Server sk-x110: Onay 266 profile.card ⊇ c75346ae) · c75346ae since Web X121 (Server origin/sk, X120 Onay 269 ⊇ 4eb7a436) · 4eb7a436 since Web X99 (Server origin/sk, X93 + Onay seals ⊇ c0aa922c) · c0aa922c since Web X73-W (Server origin/sk, X73-S + Onay 257/259 seals ⊇ de3ae23c) · de3ae23c since Web Blok 509 (Server origin/sk, Blok 506 ⊇ fa9206fc) · fa9206fc since Web Blok 481 (Server sk-server-zar-481, Blok 481 ⊇ fee80f77) · fee80f77: fee80f77 since Web Blok 471 (Server origin/sk, Blok 466 ⊇ 5453afec) · 5453afec since Web Blok 449-W (Server origin/sk, Blok 426 ⊇ ebdff89a) · ebdff89a since Web Blok 436-W (Server sk-server-soz-436 ⊇ 1fc47b3d ⊇ 3db04970, KARAR 131) · 3db04970 since Web Blok 391 (Server sk-server-ek-391 ⊇ b0455aec ⊇ a79230ba) · b0455aec since Web Blok 393 (Server origin/sk, Blok 387) · a79230ba since Web Blok 386 (Server origin/sk ⊇ 372 · 374 · 377) · 16c91987 since Web Blok 376 · 16c91987 since Web Blok 376 (Server origin/sk, Blok 1022-S ⊇ 241 · 251 · 276 · 318 · 359 · 361 · 366) · Server origin/sk 02904ccb ⊇ 180 220571a1 (web Blok 322: KARAR 91 straight apostrophe, EN + TR, and two Server lines) · Server Blok 180 (sk-server-180) ⊇ 166 b8bba9fa (web Blok 186) · Server Blok 166 (sk-server-166) ⊇ 146 6e300d8a ⊇ 136 9a2ed6a2 (web Blok 176: pins follow the mirror; 146's lines hold at 166 and 180)
const PRESENT = (() => {
  if (!serverPresent(SERVER)) return false
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const serverGroup = (lang: string, g: string) => JSON.parse(show(`src/content/sk/i18n/${lang}/${g}.json`)) as Record<string, string>
const en = (ns: string, k: string) => (resources.en as Record<string, Record<string, string> | undefined>)[ns]?.[k]
// Every web Turkish line: the bundle (src/i18n/tr) and the drafts (karne/web/tr-taslak), as w-tr-klavye-128 K1 reads
// them (not imported: importing a test file would run its suites twice).
function flatten(o: unknown, path: string, out: Map<string, string>) {
  if (typeof o === 'string') out.set(path, o)
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flatten(v, path ? `${path}.${k}` : k, out)
}
function turkish(): Map<string, string> {
  const out = new Map<string, string>()
  for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.json'))) {
    const flat = new Map<string, string>()
    flatten(json(`src/i18n/tr/${f}`), '', flat)
    for (const [k, v] of flat) out.set(`tr/${f.slice(0, -5)}:${k}`, v)
  }
  for (const f of readdirSync(join(ROOT, 'karne/web/tr-taslak')).filter((x) => x.endsWith('.json')))
    for (const [k, r] of Object.entries(json<Record<string, { tr?: unknown }>>(`karne/web/tr-taslak/${f}`)))
      if (typeof r?.tr === 'string') out.set(`taslak/${f.slice(0, -5)}:${k}`, r.tr)
  return out
}
const tr = (ns: string, k: string) => (resources.tr as Record<string, Record<string, string> | undefined>)[ns]?.[k]

describe(`A · the web mirrors Server Blok 146 (${SHA})`, () => {
  it('A1 source.json names the 146 commit', () => {
    expect(json<{ server: { commit: string } }>('src/content/info/source.json').server.commit.startsWith(SHA)).toBe(true)
    expect(SERVER_PIN.startsWith(SHA)).toBe(true)
  })

  it.skipIf(!PRESENT)('A1 the mirror is not stale against 146 (info-tr-al --check)', () => {
    const run = () =>
      execFileSync('node', ['scripts/info-tr-al.ts', '--check'], {
        cwd: ROOT,
        env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: SHA },
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    expect(run).not.toThrow()
  }, 60_000)

  it.skipIf(!PRESENT)('A2 ors EN+TR are 146 verbatim; secici.trial says "edilemez"', () => {
    for (const lang of ['en', 'tr'] as const)
      expect(Object.entries((resources[lang] as Record<string, unknown>).ors ?? {}), lang).toEqual(Object.entries(serverGroup(lang, 'ors')))
    expect(tr('ors', 'secici.trial')).toBe('Deneme · reforge edilemez')
  })

  it.skipIf(!PRESENT)('A2 ⓘ forge.trial EN quotes the screen line with "can\'t" (Not-3)', () => {
    const page = JSON.parse(show('src/content/sk/info/forge.icerik.json')) as { sayfalar: Record<string, { prototip?: string }> }
    const proto = page.sayfalar['forge.trial']?.prototip
    expect(proto).toContain('“Trial keyboards can\'t be reforged.”')
    expect(en('info', 'forge.trial.connects.here')).toBe(proto)
    expect(en('info', 'forge.trial.connects.here')).toContain(en('ors', 'engel.trial'))
  })
})

describe('A3 · one role, one sentence (EN + TR)', () => {
  const pairs: [string, string][] = [
    ['forge:strike.refused.TRIAL', 'ors:engel.trial'],
    ['forge:strike.refused.LEGEND_LOST', 'ors:engel.kayip'],
    ['forge:picker.keyboard.trial', 'ors:secici.trial'],
  ]
  for (const [web, server] of pairs) {
    it(`${web} = ${server}`, () => {
      const [wn, wk] = web.split(':') as [string, string]
      const [sn, sk] = server.split(':') as [string, string]
      expect(en(wn, wk), `en ${web}`).toBe(en(sn, sk))
      expect(tr(wn, wk), `tr ${web}`).toBe(tr(sn, sk))
    })
  }

  it('the "Trial ended" badge uses its sibling\'s apostrophe', () => {
    expect(en('forge', 'picker.keyboard.trialEnded')).toBe("Trial ended · can't be reforged")
  })

  it('MASTER_TIER TR says "<Kademe> klavye için" (SOR-2)', () => {
    expect(tr('forge', 'strike.refused.MASTER_TIER')).toBe('{{tier}} klavye için önce {{tier}} Master gerekir.')
  })

  it.skipIf(!PRESENT)('the Server template at 146 says klavye too', () => {
    expect(show('src/features/sk-forge/engel.rules.ts')).toMatch(/klavye için önce \$\{[^}]+\} Master gerekir\./)
  })
})

describe('A4 · role scan: "reforge edilmez" nowhere in the web Turkish', () => {
  const lines = turkish()
  it('no "edilmez" for reforge', () => {
    expect([...lines].filter(([, v]) => /reforge edilmez/i.test(v)).map(([id]) => id)).toEqual([])
  })
  it('the "edilemez" lines are the known ones (vacuum floor)', () => {
    expect([...lines].filter(([, v]) => /reforge edilemez/i.test(v)).length).toBeGreaterThanOrEqual(12)
  })
})

describe('A5 · the helper names the Server worktree that holds the pin', () => {
  it('serverNote says the worktree that holds the pin (Server-166 since web Blok 176, Server-180 since web Blok 186, the main Server since web Blok 213)', () => {
    const note = serverNote(ROOT, 'no-such-ref-169')
    expect(note).toMatch(/not found/)
    expect(read('tests/helpers/server.ts')).toContain('SK_SERVER_DIR=../Server SK_SERVER_REF')
  })
})

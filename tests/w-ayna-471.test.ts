// Web Blok 471 (orkestra local_a86fa814): the web copies approved twin bytes, it never rewrites them.
//   A1 every row in karne/web/w-ayna-471/okuma.json holds its TR sha256 (the twin's read: 116 Server 466, 113/106, 118 iOS 469).
//   A2 the four lfk/m4 roll lines and the two EN Quantum Reforge lines = iOS SKLfk.strings at the twin commit, placeholders mapped.
//   A3 the + roll number is «atış», the dice object stays «zar» (TR read 118 §B); EN names Quantum Reforge, not the bare forge.
//   A4 no row waits in the unapproved ledger or in tr-pending.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { listedOrRead } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const json = <T>(rel: string) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'c75b3d3d' // iOS origin/sk (Blok 469, TR read 118)
const strings = (lang: 'en' | 'tr'): Record<string, string> | null => {
  try {
    const t = execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:CryptoHighway/Localization/${lang}.lproj/SKLfk.strings`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return Object.fromEntries([...t.matchAll(/^"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gmu)].map((m) => [m[1], m[2]]))
  } catch {
    return null
  }
}

type Row = { id: string; hukum: string; tr: string | null; sha256: string }
const READ = json<{ satirlar: Row[] }>('karne/web/w-ayna-471/okuma.json')
// Web X73-W: three rows moved after read 116 by a later approved read. Onay 259 (Server c0aa922c, X73-S ek): «sybil
// savunması Reforge bedelidir» (the name, Onay 254 #7). Onay 254 #5 (iOS SKLfk lfk.forge.dice): «+ ve Reforge, …» — the
// web twin takes the iOS byte. The read's sha stays as history; today's byte is pinned.
const SONRA_259: Readonly<Record<string, string>> = {
  'info:bar.trial.how.2': 'bf82a7176d73',
  'info:craft.trial.how.0': 'aca6f51c8168',
  'lfk:detail.dice': '946fd43c2847',
}

/** web ns:key ← iOS key, with the iOS → web placeholder map (TR read 118 #3 #4 #11 #12 #17 #25). */
const TWINS: ReadonlyArray<{ lang: 'en' | 'tr'; web: string; ios: string; map: Record<string, string> }> = [
  { lang: 'tr', web: 'lfk:toast.plusOkBody', ios: 'lfk.forge.result.plusOk', map: { '%1$@': '{{roll}}', '%2$@': '{{chance}}', '%%': '%' } },
  { lang: 'tr', web: 'lfk:toast.plusFailBody', ios: 'lfk.forge.result.plusFailBody', map: { '%1$@': '{{roll}}', '%2$@': '{{chance}}', '%3$d': '{{plus}}' } },
  { lang: 'tr', web: 'm4:items.log.plusOk', ios: 'lfk.log.plusOk', map: { '%1$d': '{{plus}}', '%2$@': '{{roll}}', '%3$@': '{{chance}}', '%4$@': '{{gold}}' } },
  { lang: 'tr', web: 'm4:items.log.plusFail', ios: 'lfk.log.plusFail', map: { '%1$@': '{{roll}}', '%2$@': '{{chance}}', '%3$@': '{{gold}}' } },
  { lang: 'en', web: 'lfk:detail.dice', ios: 'lfk.forge.dice', map: {} },
  { lang: 'en', web: 'm4:items.log.title', ios: 'lfk.log.title', map: {} },
]
const value = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return cat(lang, ns)[k]
}

describe('A · Web Blok 471 mirror rows', () => {
  it('A1 each read row holds its TR sha256, all ONAY', () => {
    expect(READ.satirlar.length).toBeGreaterThanOrEqual(30)
    for (const r of READ.satirlar) {
      expect(r.hukum, r.id).toBe('ONAY')
      expect(sha12(value('tr', r.id) ?? ''), r.id).toBe(SONRA_259[r.id] ?? r.sha256)
    }
    for (const id of Object.keys(SONRA_259)) expect(READ.satirlar.find((r) => r.id === id)?.sha256, id).not.toBe(SONRA_259[id])
  })
  it.skipIf(strings('tr') == null)(`A2 the lfk/m4 twins = iOS SKLfk.strings at ${IOS_REF}, placeholders mapped`, () => {
    const ios = { en: strings('en')!, tr: strings('tr')! }
    for (const t of TWINS) {
      let v = ios[t.lang][t.ios]!
      for (const [a, b] of Object.entries(t.map)) v = v.replaceAll(a, b)
      expect(value(t.lang, t.web), `${t.lang} ${t.web}`).toBe(v)
    }
  })
  it('A3 the roll is «atış», the dice stays «zar»; EN says Quantum Reforge', () => {
    for (const t of TWINS.filter((x) => x.lang === 'tr')) {
      expect(value('tr', t.web), t.web).toMatch(/atış|Atış/u)
      expect(value('tr', t.web), t.web).not.toMatch(/(?<!\p{L})zar(?!ar)/iu)
    }
    expect(value('tr', 'lfk:detail.dice')).toMatch(/zarını/u)
    for (const t of TWINS.filter((x) => x.lang === 'en')) expect(value('en', t.web), t.web).toMatch(/QUANTUM REFORGE|Quantum Reforge/)
    expect(value('en', 'lfk:detail.dice')).not.toMatch(/the forge/)
  })
  it('A4 none waits in the unapproved ledger or tr-pending', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    for (const r of READ.satirlar) {
      const [ns, k] = r.id.split(':') as [string, string]
      expect(listedOrRead(ns, k), r.id).toBe(true)
      expect(ledger[ns] ?? [], r.id).not.toContain(k)
      expect(pending[ns] ?? [], r.id).not.toContain(k)
    }
  })
})

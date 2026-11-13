// Web Blok 169 EK (w-ayna-146): the web applies the third independent TR reading (Denetim Blok 168,
// DENETIM-TR-ONAY-3-2026-10-09.md §L WEB (1)–(5), (7); §D, §E; DERSLER KARAR 89).
//   O1 the reading is on record (karne/web/tr-onay-168/okuma.json): the 82 rows of the ledger at 6e84d2d, each with its
//      verdict — 79 ONAY, 3 DÜZELT (W33, W42, W56).
//   O2 the ledger after the reading: every ONAY row is out; the 3 DÜZELT rows stay with their new text, and the two
//      result lines KARAR 89 rewrote join them (KARAR 81: the writer does not approve) → exactly 5; the fourth reading
//      (DENETIM-TR-ONAY-4 §D, web Blok 213) approved all five, so none of them is in the ledger any more.
//   O3 the five texts: noField "diğer oyuncuların strike'ları" · closed.build "bu sürümde" · identity.ai = iOS
//      `uyanis.kimlik.ai` · result.flat = iOS `uyanis.sonuc.duz` · result.lost = iOS `uyanis.sonuc.sanal` (EN + TR).
//   O4 KARAR 89: "Nothing burned" / "yanmadı" on no result line; the TR "price held still" role says "Düz"; "Başa baş"
//      only where the English says break-even (one word, one role, KARAR 57).
//   O5 the iOS canon at its pin (IOS-i18n-163 851cba42), byte for byte, when the iOS repo is here.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BLOK_X151_ROWS } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: string, ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
type Row = { w: string; id: string; hukum: 'ONAY' | 'DÜZELT' }
const RECORD = 'karne/web/tr-onay-168/okuma.json'
const record = () => json<{ anlik: string; kaynak: string; satirlar: Row[] }>(RECORD)
const ledger = () => Object.entries(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`))

const TEXT: Record<string, { en: string; tr: string }> = {
  'strike:result.noField': {
    en: 'No ranking for the last {{h}} h yet: other strikers come from the game server.',
    tr: "Son {{h}} saatin sıralaması henüz yok: diğer oyuncuların strike'ları oyun sunucusundan gelir.",
  },
  'wallet:closed.build': { en: "Sign-in isn't set up on this build.", tr: 'Giriş bu sürümde kurulu değil.' },
  'wallet:identity.ai': {
    en: 'The Paragon was on loan for the strike. Reforge your own to keep it.',
    tr: 'Paragon strike için ödünçtü. Kalıcı olsun istiyorsan kendininkini reforge et.',
  },
  'strike:result.flat': { en: 'Flat: the price held still.', tr: 'Düz: fiyat yerinde durdu.' },
  'strike:result.lost': { en: 'Virtual money — no real money moved.', tr: 'Sanal para — gerçek para hareket etmedi.' },
}
const text = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return cat(lang, ns)[k]
}

describe('O1 · the Blok 168 reading is on record', () => {
  it('82 rows = the ledger at 6e84d2d, in its order; 79 ONAY · 3 DÜZELT', () => {
    const r = record()
    expect(r.anlik).toBe('6e84d2d')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-3-2026-10-09\.md/)
    const snap = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${r.anlik}:src/i18n/tr-onaysiz.json`], { encoding: 'utf8' })) as Record<string, string[]>
    expect(r.satirlar.map((x) => x.id)).toEqual(Object.entries(snap).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)))
    expect(r.satirlar.filter((x) => x.hukum === 'ONAY')).toHaveLength(79)
    expect(r.satirlar.filter((x) => x.hukum === 'DÜZELT').map((x) => `${x.w} ${x.id}`)).toEqual([
      'W33 strike:result.noField',
      'W42 wallet:closed.build',
      'W56 wallet:identity.ai',
    ])
  })
})

describe('O2 · the ledger after the reading (KARAR 81)', () => {
  it('every ONAY row is out of the ledger', () => {
    const now = new Set(ledger())
    expect(record().satirlar.filter((x) => x.hukum === 'ONAY' && now.has(x.id)).map((x) => x.id)).toEqual([])
  })
  // TR read 29 (DENETIM-TR-ONAY-29-WEB-2026-10-15.md, karne/web/tr-onay-29/okuma.json) approved the five rows that
  // remained; TR read 28 the two fx rows Blok 293 had listed → the ledger is empty. The five texts stay pinned (O3/O5).
  it('the 3 DÜZELT rows + the 2 KARAR 89 result lines were read again (TR read 29): none remains, the ledger is empty', () => {
    const read29 = json<{ satirlar: Row[] }>('karne/web/tr-onay-29/okuma.json').satirlar
    for (const id of Object.keys(TEXT)) expect(read29.find((x) => x.id === id)?.hukum, id).toBe('ONAY')
    expect(ledger().filter((id) => id in TEXT)).toEqual([])
    // TR read 41 (karne/web/tr-onay-41/okuma.json) approved Blok 322's three rows: the ledger is empty, no exception.
    expect(ledger().filter((id) => !BLOK_X151_ROWS.includes(id))).toEqual([]) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
  })
  it('none of them is pending; each has EN and TR', () => {
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    for (const id of ledger()) {
      const [ns, k] = id.split(':') as [string, string]
      expect(pending[ns] ?? [], id).not.toContain(k)
      expect(text('en', id), id).toBeTruthy()
      expect(text('tr', id), id).toBeTruthy()
    }
  })
})

describe('O3 · the five texts', () => {
  for (const [id, want] of Object.entries(TEXT)) {
    it(id, () => {
      expect(text('en', id)).toBe(want.en)
      expect(text('tr', id)).toBe(want.tr)
    })
  }
})

describe('O4 · KARAR 89: the loss is not softened; one word per role', () => {
  const trLines = () =>
    readdirSync(join(ROOT, 'src/i18n/tr'))
      .filter((f) => f.endsWith('.json'))
      .flatMap((f) => Object.entries(cat('tr', f.slice(0, -5))).map(([k, v]) => [`${f.slice(0, -5)}:${k}`, v] as const))
      .filter(([, v]) => typeof v === 'string')
  it('no strike result line says "Nothing burned" / "yanmadı"', () => {
    for (const lang of ['en', 'tr'] as const)
      for (const [k, v] of Object.entries(cat(lang, 'strike')))
        if (k.startsWith('result.')) expect(v, `${lang} ${k}`).not.toMatch(/nothing burned|yanmadı/i)
  })
  it('"Başa baş" only where the English says break-even', () => {
    const bad = trLines()
      .filter(([, v]) => /başa baş/i.test(v))
      .filter(([id]) => !/break[- ]?even/i.test(text('en', id) ?? ''))
      .map(([id, v]) => `${id} "${v}"`)
    expect(bad).toEqual([])
    expect(trLines().filter(([, v]) => /başa baş/i.test(v)).length).toBeGreaterThanOrEqual(2) // vacuum floor
  })
  it('the "price held still" role says Düz in TR', () => {
    expect(text('tr', 'strike:result.flat')).toMatch(/^Düz: /)
  })
})

const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_REF = '851cba42' // IOS-i18n-163 (139 + 155 + 163), the canon the audit read
const IOS_PRESENT = (() => {
  if (!existsSync(join(IOS, '.git'))) return false
  try {
    execFileSync('git', ['-C', IOS, 'cat-file', '-e', `${IOS_REF}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const iosStrings = (lang: string) => {
  const src = execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:CryptoHighway/Localization/${lang}.lproj/SKUyanis.strings`], { encoding: 'utf8' })
  return Object.fromEntries([...src.matchAll(/^"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1], m[2]!.replace(/\\"/g, '"')]))
}

describe.skipIf(!IOS_PRESENT)(`O5 · the iOS canon at ${IOS_REF}`, () => {
  const pairs: [string, string][] = [
    ['wallet:identity.ai', 'uyanis.kimlik.ai'],
    ['strike:result.flat', 'uyanis.sonuc.duz'],
    ['strike:result.lost', 'uyanis.sonuc.sanal'],
  ]
  for (const [web, ios] of pairs) {
    it(`${web} = iOS ${ios}`, () => {
      for (const lang of ['en', 'tr'] as const) expect(text(lang, web), lang).toBe(iosStrings(lang)[ios])
    })
  }
})

// Web Blok 213 EK: the sixth independent TR reading (DENETIM-TR-ONAY-6-2026-10-15.md §C, KARAR 81 c) approved the three
// forge ladder lines Blok 213 listed unapproved. The reading is on record (karne/web/tr-onay-6/okuma.json); every ONAY
// row leaves src/i18n/tr-onaysiz.json (iOS Blok 229 D1 emsali: an approved row still in the ledger is red).
//   R1 the record: 3 rows at 0048665, all ONAY, each EN/TR = the live catalog byte for byte (what was read is what ships).
//   R2 no ONAY row is still in the ledger.
//   R3 the ledger is empty after this reading; a new unapproved TR line must be added by the slice that writes it.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BLOK_X151_ROWS } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const json = <T>(rel: string) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) as T
type Row = { w: string; id: string; en: string; tr: string; hukum: 'ONAY' | 'DÜZELT' }
const record = json<{ kaynak: string; anlik: string; satirlar: Row[] }>('karne/web/tr-onay-6/okuma.json')
const ledger = () => Object.entries(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`))
const line = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)[k]
}

describe('R · the sixth TR reading (DENETIM-TR-ONAY-6 §C)', () => {
  it('R1 3 rows at 0048665, all ONAY, read = shipped', () => {
    expect(record.kaynak).toMatch(/DENETIM-TR-ONAY-6-2026-10-15\.md §C/)
    expect(record.anlik).toBe('0048665')
    expect(record.satirlar.map((r) => `${r.w} ${r.id} ${r.hukum}`)).toEqual([
      'W1 forge:ladder.real.ancientLegendary ONAY',
      'W2 forge:ladder.real.primal ONAY',
      'W3 forge:ladder.real.pal ONAY',
    ])
    for (const r of record.satirlar) {
      expect(line('en', r.id), r.id).toBe(r.en)
      expect(line('tr', r.id), r.id).toBe(r.tr)
    }
  })
  it('R2 no approved row is still in the ledger', () => {
    const now = new Set(ledger())
    expect(record.satirlar.filter((r) => r.hukum === 'ONAY' && now.has(r.id)).map((r) => r.id)).toEqual([])
  })
  it('R3 the ledger is empty after the reading', () => {
    expect(ledger().filter((id) => !BLOK_X151_ROWS.includes(id))).toEqual([]) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
  })
})

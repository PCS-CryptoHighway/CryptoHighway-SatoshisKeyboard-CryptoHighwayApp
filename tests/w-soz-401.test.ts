// Web Blok 401 (w-soz-401; orkestra 571a6c0f 10-22/23): the web slice of KARAR 120 (b), KARAR-NOTU-120 §2 row A1.
// The equipment / gear / loadout role says «teçhizat» in TR; «DONANIM», «kuşam», «Kuşanım», «kurulum» and a fixed EN
// «LOADOUT»/«EQUIPMENT» on a TR screen are 0 in that role.
//   A1 `lfk:items.loadout` «DONANIM · GÜÇLER YALNIZ LFK'DA ÇALIŞIR» → «TEÇHİZAT · GÜÇLER YALNIZ LFK'DA ÇALIŞIR» (the
//      orkestra's bytes, NFC): one word, the rest byte for byte; EN unchanged.
//   D1 no TR read 91: the same bytes are iOS `SKLfk.strings:134` `lfk.loadout`, read ONAY by an independent reader in
//      TR read 88 (DENETIM-TR-ONAY-88-IOS-2026-10-23.md T09; iOS origin/sk f3821ffa, sha256 bbf992245896, equal), so
//      the row leaves the ledger (KARAR 81 c, orkestra rule 10-22): karne/web/w-soz-401/okuma.json records it, the
//      ledger is {} and the named exception (BLOK_401_ROWS, ledgerBut401) is gone.
//   A3 the web mirror of ⓘ `ch.activity.loadout.title` already says «Teçhizat» (no «Kuşanım»): pinned, not rewritten.
//   R  role sweep, Turkish-aware: no web TR line says «donanım», «kuşam», «kuşanım» or «kurulum»; every TR line whose EN
//      says equipment/gear/loadout says «teçhizat»; no TS/TSX source outside i18n prints a bare LOADOUT/EQUIPMENT string.
//      «parça» stays in its piece/part role (doctrine pieces, «-in parçası», split buys): KARAR 120 (b) C.
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { listedOrRead, ledgerButX151 } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const namespaces = () => readdirSync(join(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.json')).map((x) => x.slice(0, -5))
const low = (s: string) => s.toLocaleLowerCase('tr')

const A1 = {
  old: "DONANIM · GÜÇLER YALNIZ LFK'DA ÇALIŞIR",
  tr: "TEÇHİZAT · GÜÇLER YALNIZ LFK'DA ÇALIŞIR",
  en: 'LOADOUT · POWERS WORK ONLY IN LFK',
}

describe('A · the LFK loadout card says TEÇHİZAT', () => {
  it('A1 lfk:items.loadout: «DONANIM» → «TEÇHİZAT», the rest byte for byte, NFC; EN unchanged', () => {
    const v = cat('tr', 'lfk')['items.loadout']!
    expect(v).toBe(A1.tr)
    expect(v.normalize('NFC')).toBe(v)
    expect(v.slice('TEÇHİZAT'.length)).toBe(A1.old.slice('DONANIM'.length))
    expect(cat('en', 'lfk')['items.loadout']).toBe(A1.en)
  })
  it('A3 ⓘ ch.activity.loadout.title already says «Teçhizat»', () => {
    expect(cat('tr', 'info')['ch.activity.loadout.title']).toBe('Teçhizat')
  })
  it('D1 approved through its iOS twin (TR read 88 T09, byte-equal): the record is what ships, the ledger is empty', () => {
    const r = json<{ kaynak: string; satirlar: Array<{ id: string; hukum: string; en: string; tr: string; sha256: string }> }>('karne/web/w-soz-401/okuma.json')
    expect(r.kaynak).toMatch(/onay 88 T09 iOS ikizi, bayt-eşit/)
    expect(r.satirlar).toEqual([{ id: 'lfk:items.loadout', hukum: 'ONAY', en: A1.en, tr: A1.tr, sha256: 'bbf992245896' }])
    expect(createHash('sha256').update(A1.tr).digest('hex').slice(0, 12)).toBe('bbf992245896')
    expect(listedOrRead('lfk', 'items.loadout')).toBe(true)
    expect(ledgerButX151()).toEqual({}) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
    expect(read('tests/helpers/tr-onay.ts')).not.toMatch(/BLOK_401_ROWS|ledgerBut401|ledgerOf401/)
  })
})

describe('R · the role has one TR word', () => {
  it('R1 no web TR line says «donanım», «kuşam», «kuşanım» or «kurulum» (Turkish-aware)', () => {
    const OLD = /donanım|kuşam|kuşanım|kurulum/u
    const hits: string[] = []
    for (const ns of namespaces())
      for (const [k, v] of Object.entries(cat('tr', ns))) if (typeof v === 'string' && OLD.test(low(v))) hits.push(`${ns}:${k}`)
    expect(hits).toEqual([])
  })
  it('R2 every TR line whose EN says equipment/gear/loadout says «teçhizat»', () => {
    const ROLE = /\b(equipment|gear|loadout)\b/i
    const miss: string[] = []
    for (const ns of namespaces()) {
      let en: Record<string, string>
      try { en = cat('en', ns) } catch { continue }
      const tr = cat('tr', ns)
      for (const [k, v] of Object.entries(en))
        if (typeof v === 'string' && ROLE.test(v) && !low(tr[k] ?? '').includes('teçhizat')) miss.push(`${ns}:${k}`)
    }
    expect(miss).toEqual([])
  })
  it('R3 no TS/TSX source outside i18n prints a bare LOADOUT/EQUIPMENT string', () => {
    const hits: string[] = []
    const walk = (dir: string) => {
      for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`
        if (e.isDirectory()) { if (e.name !== 'i18n') walk(rel) }
        else if (/\.tsx?$/.test(e.name) && /['"`>]\s*(LOADOUT|EQUIPMENT)\b/.test(read(rel))) hits.push(rel)
      }
    }
    walk('src')
    expect(hits).toEqual([])
  })
})

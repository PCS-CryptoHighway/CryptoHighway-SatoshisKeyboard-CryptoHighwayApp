import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import overrides from '../src/content/info/web-overrides.json'
import source from '../src/content/info/source.json'
import pendingFile from '../src/i18n/tr-pending.json'
import { INFO, infoEntry, type InfoId } from '../src/content/info'
import { INFO_LIVE } from '../src/content/info/live'
import { resources, setLang } from '../src/i18n'

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    // Turkish catalogs are the one place Turkish text belongs.
    if (path === join('src', 'i18n', 'tr')) return []
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(tsx?|css)$/.test(name) ? [path] : []
  })
}

// @ch/sk-core ships inside the same product (the web bundles its source), so its source is read too.
const SOURCES = ['src', 'packages/sk-core/src'].flatMap(sourceFiles).map((file) => ({ file, text: readFileSync(file, 'utf8') }))

describe('info sheets', () => {
  it('every entry has every section filled, in both languages', () => {
    for (const lang of ['en', 'tr'] as const) {
      setLang(lang)
      for (const id of Object.keys(INFO) as InfoId[]) {
        const entry = infoEntry(id)
        expect(entry.title.trim(), id).not.toBe('')
        expect(entry.what.trim(), id).not.toBe('')
        expect(entry.how.length, id).toBeGreaterThan(0)
        for (const line of entry.how) expect(line.trim(), id).not.toBe('')
        expect(entry.inGame.trim(), id).not.toBe('')
        // Builder notes are not part of the sheet (plan §0.3, iOS SKBilgiKatalog): no product line, no decision line.
        expect(Object.keys(entry).sort(), id).toEqual(['how', 'inGame', 'title', ...(entry.tradeoffs ? ['tradeoffs'] : []), 'what'])
      }
    }
    setLang('en')
  })

  it('no entry carries a builder note: no on-chain badge, no decision reference (plan §0.3, W-izi)', () => {
    for (const [id, entry] of Object.entries(INFO)) expect(Object.keys(entry), id).toEqual(['group'])
  })

  it('live values belong to real sheets', () => {
    expect(Object.keys(INFO_LIVE).length).toBeGreaterThan(100)
    for (const id of Object.keys(INFO_LIVE)) expect(Object.keys(INFO), id).toContain(id)
  })

  it('every i on screen opens a sheet', () => {
    const used = new Set<string>()
    for (const { text } of SOURCES) {
      for (const m of text.matchAll(/<Info\s+id="([^"]+)"/g)) used.add(m[1]!)
      for (const m of text.matchAll(/useLongPressInfo\(\s*'([^']+)'/g)) used.add(m[1]!)
    }
    expect(used.size).toBeGreaterThan(0)
    for (const id of used) expect(Object.keys(INFO), id).toContain(id)
  })
})

// The sheets' text comes from the server catalog (scripts/info-tr-al.ts, WEB-MIMARI-NOTU §5.3, §9 D1).
describe('info sheets: server catalog parity', () => {
  const en = resources.en.info!
  const tr = resources.tr.info!
  const pending = new Set((pendingFile as Record<string, string[]>).info ?? [])
  const ids = Object.keys(INFO)
  const pageKeys = (catalog: Record<string, string>) => Object.keys(catalog).filter((k) => !k.startsWith('sheet.'))

  // Server f7b4404f: 252 pages (Server-3 added the 36 overlay sheets and 12 CH screen sheets, both hand-written).
  // Server fd29bfd7 (`sk` 935f55a2 + `sk-canli-dil`, web canli-dil): 267 — the 15 hand-written Train sheets.
  // Web X73-W: 274 — the mirror moved de3ae23c → c0aa922c: the Server's 7 new Train lesson sheets train.ders.p09–p15.
  // Web X99: 277 — the mirror moved c0aa922c → 4eb7a436: the Server's 3 Train lesson sheets train.ders.p16–p18 (Onay 261).
  it('has all 277 server pages, each in one group (hand-written ch + overlay + train · btcfall outside the index count)', () => {
    expect(ids.length).toBe(source.pages)
    expect(source.pages).toBe(277)
    expect(new Set(ids.map((id) => INFO[id as InfoId].group)).size).toBe(source.groups)
    expect(source.handWrittenGroups).toEqual(['ch', 'overlay', 'train'])
    expect(ids.filter((id) => INFO[id as InfoId].group === 'overlay')).toHaveLength(36)
    expect(Object.keys(source.outsideIndex)).toEqual(['btcfall'])
  })

  it('every EN key belongs to a page (or the sheet labels), and every page has its required keys', () => {
    const idSet = new Set(ids)
    for (const key of pageKeys(en)) expect(idSet.has(key.replace(/\.(title|what|how\.\d+|connects\.here|tradeoffs\.\d+)$/, '')), key).toBe(true)
    for (const id of ids) {
      for (const field of ['title', 'what', 'how.0', 'connects.here']) expect(en, `${id}.${field}`).toHaveProperty([`${id}.${field}`])
      // The server's product line is a builder note: not mirrored, for extracted and hand-written pages alike.
      expect(en, id).not.toHaveProperty([`${id}.connects.product`])
    }
  })

  it('numbered lines have no gaps', () => {
    for (const key of Object.keys(en)) {
      const m = /^(.*)\.(\d+)$/.exec(key)
      if (m && m[2] !== '0') expect(en, key).toHaveProperty([`${m[1]}.${Number(m[2]) - 1}`])
    }
  })

  it('Turkish never stands in for a pending key, and the counts match the source record', () => {
    for (const key of pending) expect(tr, key).not.toHaveProperty([key])
    expect(Object.keys(en).length).toBe(source.keys.en)
    expect(Object.keys(tr).length).toBe(source.keys.tr)
    expect(pending.size).toBe(source.keys.pending)
    expect(Object.values(source.pendingByReason as Record<string, number>).reduce((a, b) => a + b, 0)).toBe(pending.size)
  })

  it('a group the server has not approved in Turkish falls back to English, counted', () => {
    for (const id of ids.filter((i) => (source.trWaitingGroups as string[]).includes(INFO[i as InfoId].group))) {
      expect(pending.has(`${id}.title`), id).toBe(true)
      setLang('tr')
      expect(infoEntry(id as InfoId).title, id).toBe(en[`${id}.title`])
      setLang('en')
    }
  })

  // Web Blok 325: `onaysiz` (KARAR 81) is shown too, and listed unapproved; a draft stays pending. A null is the server's
  // own line (a narrowed override, w-crowd-325 B4): it is mirrored like any server line, so only written lines are pinned.
  it('the web overrides (W3-fiyat price path) win in English; their Turkish counts once reviewed (onayli) or written and listed (onaysiz)', () => {
    for (const [id, fields] of Object.entries(overrides.pages)) {
      const trOv = (fields as { tr?: Record<string, unknown> & { durum?: string } }).tr
      for (const [field, value] of Object.entries(fields)) {
        if (field === 'tr') continue
        const lines = Array.isArray(value) ? value.map((v, i) => [`${id}.${field}.${i}`, v, i] as const) : [[`${id}.${field}`, value, -1] as const]
        for (const [key, text, i] of lines) {
          if (text === null) expect(en[key], key).toBeTypeOf('string')
          else expect(en[key], key).toBe(text)
          const trv = trOv?.durum === 'onayli' || trOv?.durum === 'onaysiz' ? trOv[field] : undefined
          const trLine = trv === undefined ? undefined : i >= 0 ? (trv as (string | null)[])[i] : trv
          if (trv === undefined) expect(pending.has(key), key).toBe(true)
          else if (trLine === null) expect(tr[key], key).toBeTypeOf('string')
          else expect(tr[key], key).toBe(trLine)
        }
      }
    }
  })

  it('opens a sheet in Turkish where the server approved it', () => {
    setLang('tr')
    expect(infoEntry('wallet.connect').title).toBe(tr['wallet.connect.title'])
    expect(infoEntry('wallet.connect').title).not.toBe(en['wallet.connect.title'])
    setLang('en')
    expect(infoEntry('wallet.connect').title).toBe(en['wallet.connect.title'])
  })
})

describe('interface language', () => {
  it('has no Turkish characters in the source', () => {
    for (const { file, text } of SOURCES) {
      if (file.replace(/\\/g, '/').endsWith('src/i18n/sayiEki.ts')) continue // language data, checked just below
      expect(text, file).not.toMatch(/[çğıöşüÇĞİÖŞÜ]/)
    }
  })

  // The TR number-suffix helper (Blok 112) is Turkish language data: number words and letters, never a sentence a
  // player reads. Outside its comments, a literal with a Turkish letter is one word or a letter class, no space.
  it('the number-suffix helper holds only Turkish words and letters, no interface sentence', () => {
    const text = SOURCES.find((s) => s.file.replace(/\\/g, '/').endsWith('src/i18n/sayiEki.ts'))!.text
    const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '')
    const literals = [...code.matchAll(/'([^'\n]*)'|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? '').filter((l) => /[çğıöşüÇĞİÖŞÜ]/.test(l))
    expect(literals.length).toBeGreaterThan(20)
    expect(literals.filter((l) => !/^[A-Za-zçğıöşüÇĞİÖŞÜ-]{1,32}$/.test(l))).toEqual([])
  })
})

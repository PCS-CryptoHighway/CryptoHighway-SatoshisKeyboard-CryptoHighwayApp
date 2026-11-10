import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SERVER_LINES, applyServerLines } from '../src/i18n/sunucuSatirlari'

// X100 · TR read 265. The profile.card sheet says one thing in each build: a browser record closed, the signed record open.
const read = (p: string) => readFileSync(p, 'utf8')
const json = <T>(p: string) => JSON.parse(read(p)) as T
const cat = (lang: 'en' | 'tr') => json<Record<string, string>>(`src/i18n/${lang}/info.json`)
const OPEN = ' (bayrak açık)'
// X110: TR read 266 replaced four open-build rows (K4 unsigned record); tests/w-tr-266.test.ts holds them now.
const LATER_266 = new Set(json<{ satirlar: Array<{ id: string }> }>('karne/web/tr-onay-266/okuma.json').satirlar.map((r) => r.id))
const rows = () => json<{ satirlar: Array<{ id: string; tr: string; en: string; sha12: string }> }>('karne/web/tr-onay-265/okuma.json').satirlar.filter((r) => !LATER_266.has(r.id))

describe('X100', () => {
  it('the record is what ships in each build, EN and TR, and its hashes hold', () => {
    expect(rows()).toHaveLength(6) // 10 rows at TR read 265; four open-build rows moved to 266 (X110)
    for (const r of rows()) {
      expect(createHash('sha256').update(r.tr, 'utf8').digest('hex').slice(0, 12), r.id).toBe(r.sha12)
      if (r.id.endsWith(OPEN)) {
        expect(SERVER_LINES[r.id.replace(OPEN, '')], r.id).toEqual({ bayrak: 'terminal', kaynak: 'server', en: r.en, tr: r.tr })
        continue
      }
      const key = r.id.replace('info:', '')
      expect(cat('tr')[key], r.id).toBe(r.tr)
      expect(cat('en')[key], r.id).toBe(r.en)
    }
  })

  it('the closed sheet no longer calls the browser record signed; the open one reads the Server bytes', () => {
    const res = { en: { info: { ...cat('en') } }, tr: { info: { ...cat('tr') } } }
    expect(res.tr.info['profile.card.title']).toBe('Kapanmış işlemler')
    expect(res.en.info['profile.card.what']).toMatch(/this browser's record/)
    applyServerLines(res, { crowd: true, terminal: false })
    expect(res.tr.info['profile.card.title']).toBe('Kapanmış işlemler')
    applyServerLines(res, { crowd: false, terminal: true })
    expect(res.tr.info['profile.card.title']).toBe('İmzalı işlemler')
    expect(res.en.info['profile.card.what']).toMatch(/can be checked/)
  })
})

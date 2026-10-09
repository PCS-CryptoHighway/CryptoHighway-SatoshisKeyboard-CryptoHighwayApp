// W-info-tr: the info sheets' live rows (src/content/info/live) are written in the interface language: words from the
// catalog, numbers in the language's format (TR %45, 1.234,5). Before this slice every row was English on a Turkish page.
import { readFileSync, readdirSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { INFO_LIVE, type LiveCtx } from '../src/content/info/live'
import { useGame } from '../src/store/store'

const DIR = 'src/content/info/live/'
const KEPT = new Set(['gold', 'long', 'short'])
const FILES = readdirSync(DIR).filter((f) => !['index.ts', 'types.ts', 'lt.ts'].includes(f))

afterEach(() => setLang('en'))

describe('live rows: no English written into code', () => {
  it('no number is formatted in English, no row label is a literal', () => {
    const bad: string[] = []
    for (const f of FILES) {
      readFileSync(DIR + f, 'utf8').split('\n').forEach((l, i) => {
        const text = l.replace(/\$\{[^}]*\}/g, '')
        if (/,\s*'en'\s*[,)]|\[\s*'[^']*[a-z]{3,}[^']*',|\[\s*`[^`]*[a-z]{3,}/.test(text) && !l.trim().startsWith('//')) bad.push(`${f}:${i + 1}: ${l.trim().slice(0, 90)}`)
      })
    }
    expect(bad).toEqual([])
  })
})

describe('live rows: a Turkish page reads Turkish', () => {
  const ctx = (): LiveCtx => ({ game: useGame.getState(), now: Date.UTC(2026, 9, 8, 12), quote: () => undefined, server: { streak: null, guide: null, quests: null, cutoffs: null, positions: null, keyboards: null, keysAccountOpen: null, trades: null, balances: null, lfk: null, lfkBoard: false, manipPositions: null, firstStrike: null } })
  const rows = (lang: 'en' | 'tr') => {
    setLang(lang)
    return Object.entries(INFO_LIVE).flatMap(([id, fn]) => (fn!(ctx()) ?? []).map(([k, v]) => ({ id, k, v })))
  }

  it('every row with an English word changes on a Turkish page', () => {
    const en = rows('en')
    const tr = rows('tr')
    expect(tr.length).toBe(en.length)
    expect(en.length).toBeGreaterThan(100)
    const same = en.flatMap((r, i) => {
      const out: string[] = []
      for (const part of ['k', 'v'] as const) {
        // Words the Turkish catalogs keep in English (the gold currency, the long/short side) and stream ids
        // (btcusdt@aggTrade) are not a miss.
        const words = (r[part].replace(/\S+@\S+/g, '').match(/\b[a-z]{3,}\b/g) ?? []).filter((w) => !KEPT.has(w))
        if (words.length > 0 && r[part] === tr[i]![part]) out.push(`${r.id} ${part}: ${r[part]}`)
      }
      return out
    })
    expect(same).toEqual([])
  })

  it('a Turkish percent puts the sign first', () => {
    const glued = rows('tr').filter((r) => /\d%/.test(r.v)).map((r) => `${r.id}: ${r.k} = ${r.v}`)
    expect(glued).toEqual([])
  })
})

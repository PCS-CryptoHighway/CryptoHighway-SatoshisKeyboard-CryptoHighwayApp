// Web Blok 404 (w-baslik-404; orkestra 571a6c0f 10-23): the web slice of KARAR 122 (c), KARAR-NOTU-122 §4 row B-4.
// A chart line label that a TR player sees takes the iOS twin's bytes; no new byte (122 d).
//   B1 Manipulation's liquidation line said a fixed 'LIQ' in both languages. It now reads the web's own key
//      `terminalScreen:chart.line.LIQ` («LİK»), the label the Terminal chart already draws (PriceChart): byte-equal to
//      iOS origin/sk f3821ffa `sk.m3.piyasa.grafik.liq` and Server `m3:piyasa.grafik.liq` (4 bytes, sha256 35e7e83e2b40).
//      No new TR line: the key ships approved (independent TR audit 2026-10-02, karne/web/tr-taslak), the ledger stays {}.
//   B2 `${SIDE} ENTRY` stays as it is: iOS has no twin for the side-prefixed form (its Manipulation card, Arena, LSA and
//      Terminal draw a bare `sk.m3.piyasa.grafik.giris` «GİRİŞ» with no side), and a new byte is not made here. Pinned,
//      so changing it is a decision, not a drift.
//   R  no TS/TSX source passes a fixed upper-case EN string as a chart line title.
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ledgerButX151 } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const MANIP = 'src/screens/Manipulation.tsx'

describe('B · Manipulation chart lines', () => {
  it('B1 the LIQ line reads terminalScreen:chart.line.LIQ (iOS twin bytes «LİK»), not a fixed string', () => {
    const src = read(MANIP)
    expect(src).not.toMatch(/title: 'LIQ'/)
    expect(src).toMatch(/title: t\('terminalScreen:chart\.line\.LIQ'\)/)
    expect(cat('tr', 'terminalScreen')['chart.line.LIQ']).toBe('LİK') // = iOS sk.m3.piyasa.grafik.liq, NFC, 4c c4 b0 4b
    expect(cat('en', 'terminalScreen')['chart.line.LIQ']).toBe('LIQ')
  })
  it('B2 the side-prefixed ENTRY line is unchanged: iOS has no twin for it', () => {
    expect(read(MANIP)).toContain("title: `${p.side.toUpperCase()} ENTRY`")
  })
  it('L no new TR line: the ledger is empty', () => {
    expect(ledgerButX151()).toEqual({}) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
  })
})

describe('R · no fixed EN chart line title', () => {
  it('R1 no source passes a quoted upper-case title to a chart line', () => {
    const hits: string[] = []
    const walk = (dir: string) => {
      for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`
        if (e.isDirectory()) walk(rel)
        else if (/\.tsx?$/.test(e.name)) read(rel).split('\n').forEach((l, i) => { if (/title: '[A-Z]{2,}'/.test(l)) hits.push(`${rel}:${i + 1}`) })
      }
    }
    walk('src')
    expect(hits).toEqual([])
  })
})

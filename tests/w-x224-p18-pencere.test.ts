// X224-web (KARAR 158 · KARAR-NOTU-X225 §5–6; Server X223 c5d9cf2f `p18Izleme[].pencere`): P18 frame 2 is the pilot P18-T095
// itself, its numbers in the product's rules.
//   P1 `fmtCount` (sk-core, «kisaAdet»): a count without "$" — ≥ 1000 the short step with 1 digit (EN K M B T joined · TR
//      " B Mn Mr Tn" after a no-break space) · 100–999 0 digits · < 100 2 digits · floored; a PAIR takes its digits from its
//      larger number (KARAR 154 b precedent), so BOUGHT / SOLD never mixes digits (X196 kept).
//   P2 above the chart three cells (pilot :118-124): RANGE UNIT = the server's `atr` (the P16 way, `gapText`) · PRICE = the
//      live price (the P16 word `p15.fiyat`) · WINDOW VOL. = `pencere.hacim` (`fmtCount`); no window → «—».
//   P3 the chip's second line: the coin's forming `dX` at 0 digits (X211); the coin whose call is open: CALL / ÇAĞRI.
//   P4 «This window» card, pilot order: PRICE · UNITS · DELTA · SHARE · BOUGHT / SOLD (+ the pilot's note); `pencere` null →
//      «—» each. The forming cumulative value (X216) stays on the card's title line (eksiltme yok).
//   P5 the locked card's BOUGHT / SOLD takes the same pair rule (one role, one look).
// iOS's X224 content is being written (sk-x224-p18 = 39a00438, the mirror only): accepted against the pilot frame
// (X216-kare/pilot-{en,tr}-k2-canli.png); the iOS pin waits.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { fmtCount, fmtCountPair } from '@ch/sk-core/core/format'
import { setLang } from '../src/i18n'
import { FlowView, lessonSetup, windowCells, type FlowViewProps } from '../src/screens/train/patterns/Flow'
import { appWords, chipLine, measureRows, readVisible, readWatch, windowRows } from '../src/screens/train/patterns/flow/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const REAL = JSON.parse(readFileSync(join(ROOT, 'karne/web/w-18/fikstur.json'), 'utf8'))
const SETUP = lessonSetup(Object.fromEntries(Object.entries(REAL.constants as Record<string, { deger: number | string | boolean }>).map(([k, v]) => [k, { value: v.deger, trace: '' }])))
const scene = (ad: string) => REAL.scenes.find((x: { ad: string }) => x.ad === ad)
const P = { W: 1_763_000_100_000, dX: 0.1497, pX: 0.1612, alinan: 25.61, satilan: 19.07, hacim: 44.68 }
const withWindow = (izleme: Array<Record<string, unknown>>, p: unknown) => izleme.map((r) => ({ ...r, pencere: p }))
const text = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const draw = (lng: 'en' | 'tr', over: Partial<FlowViewProps>) => {
  setLang(lng)
  const p: FlowViewProps = { setup: SETUP, campaignOpen: true, g: null, watch: null, selected: null, onSelect: () => {}, readFailed: false, openFailure: null, busy: false, onPick: () => {}, pickFailure: null, closedW: null, preview: null, nowMs: REAL.kaynak.cekildiMs, chart: false, ...over }
  return renderToStaticMarkup(createElement(FlowView, p))
}

describe('P1 · fmtCount (kisaAdet) and the pair rule', () => {
  it('one count: ≥ 1000 short 1 digit · 100–999 0 · < 100 2 · floored', () => {
    expect([44.68, 99.999, 283.9, 999.99, 1234.56, 51_299, 1_000_000, 2_345_678_901, 0].map((n) => fmtCount(n, 'en'))).toEqual(['44.68', '99.99', '283', '999', '1.2K', '51.2K', '1.0M', '2.3B', '0.00'])
    expect([44.68, 283.9, 1234.56, 51_299, 1_000_000, 2_345_678_901, 1.5e12].map((n) => fmtCount(n, 'tr'))).toEqual(['44,68', '283', '1,2 B', '51,2 B', '1,0 Mn', '2,3 Mr', '1,5 Tn'])
    expect([fmtCount(Number.NaN, 'en'), fmtCount(-0.001, 'en')]).toEqual(['—', '0.00'])
  })
  it('a pair: the digits of its larger number (the note’s vectors) — never two looks in one pair', () => {
    expect([fmtCountPair(25.61, 19.07, 'tr'), fmtCountPair(412.7, 99.1, 'tr'), fmtCountPair(51_234, 48_012, 'tr')]).toEqual(['25,61 / 19,07', '412 / 99', '51,2 B / 48,0 B'])
    expect([fmtCountPair(25.61, 19.07, 'en'), fmtCountPair(412.7, 99.1, 'en'), fmtCountPair(51_234, 480, 'en'), fmtCountPair(80.06, 99.1, 'en')]).toEqual(['25.61 / 19.07', '412 / 99', '51.2K / 0.4K', '80.06 / 99.10'])
    // the larger number on the right decides too (SOL's real window: 2,168 / 3,436)
    expect([fmtCountPair(99.1, 412.7, 'en'), fmtCountPair(480, 51_234, 'en'), fmtCountPair(2168.5, 3436, 'tr')]).toEqual(['99 / 412', '0.4K / 51.2K', '2,1\u00a0B / 3,4\u00a0B'])
  })
})

describe('P2–P4 · the window measure on the screen', () => {
  it('the watch row carries `pencere` (absent → null)', () => {
    const rows = readWatch(withWindow(scene('bos').izleme, P))!
    expect(rows[0]!.pencere).toEqual(P)
    expect(readWatch(scene('bos').izleme)![0]!.pencere).toBeNull()
  })
  it('three cells: RANGE UNIT (the P16 way) · PRICE · WINDOW VOL.; nothing → «—»', () => {
    const row = readWatch(withWindow(scene('bos').izleme, P))![0]!
    const c = windowCells(row, 69_052.86, 'en')
    expect(c.price).toBe('$69,052.86')
    expect(c.volume).toBe('44.68')
    expect(c.unit).not.toBeNull()
    expect(windowCells({ ...row, pencere: null }, 69_052.86, 'en').volume).toBeNull()
    expect(windowCells(null, null, 'en')).toEqual({ unit: null, price: null, volume: null })
  })
  it('the card’s three rows in pilot order; no window → «—»', () => {
    expect(windowRows(P, 'en')).toEqual({ fiyat: '+0.16', fark: '+15%', alinanSatilan: '25.61 / 19.07' })
    expect(windowRows(P, 'tr')).toEqual({ fiyat: '+0,16', fark: '+%15', alinanSatilan: '25,61 / 19,07' })
    expect(windowRows({ ...P, pX: null }, 'en').fiyat).toBe('—')
    expect(windowRows(null, 'en')).toEqual({ fiyat: '—', fark: '—', alinanSatilan: '—' })
  })
  it('the chip’s second line: the forming dX at 0 digits; the coin whose call is open says CALL', () => {
    const en = appWords('en')
    const row = { ...readWatch(scene('bos').izleme)![0]!, pencere: P }
    expect(chipLine(row.sembol, row, null, en)).toBe('+15%')
    expect(chipLine(row.sembol, row, { sym: row.sembol, durum: 'CAGRI' }, en)).toBe('CALL')
    expect(chipLine(row.sembol, row, { sym: 'OTHER', durum: 'CAGRI' }, en)).toBe('+15%')
    expect(chipLine(row.sembol, { ...row, pencere: null }, null, en)).toBeNull()
    expect(chipLine(row.sembol, row, { sym: row.sembol, durum: 'CAGRI' }, appWords('tr'))).toBe('ÇAĞRI')
  })
  it('drawn (the Server’s WATCH scene + a window): cells above, chip lines, the card in pilot order, EN and TR', () => {
    const s = scene('bos')
    const watch = readWatch(withWindow(s.izleme, P))
    for (const lng of ['en', 'tr'] as const) {
      const w = appWords(lng)
      const h = draw(lng, { g: s.gorunur ? readVisible(s.gorunur) : null, watch })
      const t = text(h)
      expect(h).toContain('data-p18-cells')
      for (const k of ['p16.aralikBirim', 'p15.fiyat', 'p18.pencereHacmi', 'p18.olcu.fiyat', 'p18.olcu.fark', 'p18.olcu.alinanSatilan', 'p18.olcuNotu', 'p18.buPencere']) expect(t, `${lng} ${k}`).toContain(w.t(k))
      const order = ['p18.olcu.fiyat', 'p18.olcu.fark', 'p18.olcu.alinanSatilan'].map((k) => t.indexOf(w.t(k)))
      expect(order, lng).toEqual([...order].sort((a, b) => a - b))
      expect(t).toContain(lng === 'en' ? '25.61 / 19.07' : '25,61 / 19,07')
      expect(h.match(/data-chip-line/g)?.length).toBe(SETUP.symbols.length)
      const idx = [h.indexOf('data-p18-cells'), h.indexOf('data-p18-window-card')]
      expect(idx[0]).toBeGreaterThan(-1)
      expect(idx[0]).toBeLessThan(idx[1]!)
    }
    // no window yet → the card's rows say «—», the cells keep RANGE UNIT and PRICE
    const t0 = text(draw('en', { g: s.gorunur ? readVisible(s.gorunur) : null, watch: readWatch(withWindow(s.izleme, null)) }))
    expect(t0).toContain(`${appWords('en').t('p18.olcu.fiyat')} —`)
  })
})

describe('P5 · the locked card’s BOUGHT / SOLD: the same pair rule', () => {
  it('< 100 two digits (X196 unchanged) · 100–999 none · ≥ 1000 short', () => {
    const o = { pX: 1.5, dX: 0.01, atr: 12 }
    expect(measureRows({ ...o, alinan: 80.06, satilan: 99.1 } as Parameters<typeof measureRows>[0], 'en').alinanSatilan).toBe('80.06 / 99.10')
    expect(measureRows({ ...o, alinan: 812.5, satilan: 331.25 } as Parameters<typeof measureRows>[0], 'tr').alinanSatilan).toBe('812 / 331')
    expect(measureRows({ ...o, alinan: 1812.5, satilan: 331.25 } as Parameters<typeof measureRows>[0], 'en').alinanSatilan).toBe('1.8K / 0.3K')
  })
})

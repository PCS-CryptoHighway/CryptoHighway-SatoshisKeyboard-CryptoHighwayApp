// X224-web (KARAR 158 · KARAR-NOTU-X225 §5–6; Server X223 c5d9cf2f `p18Izleme[].pencere`) = the iOS X224 content (branch
// sk-x224-p18, pinned at its tip d2cb76cb until it lands; then `SK_IOS_X224_REF` names the landed sk sha). P18 frame 2 is the
// pilot P18-T095 itself, its numbers in the product's rules:
//   P1 `fmtCount` / `fmtCountPair` (sk-core, iOS `SKSayi.kisaAdet` / `kisaAdetCifti`, pilot `kisaAdet(n,{dM:2, alt})`): the
//      thousand step 1 digit · million / billion / trillion 2 · 100–999 0 · < 100 2 · floored; a pair takes its larger
//      number's look (X196 kept); not finite → «—».
//   P2 the measure only while it is the CURRENT window's (iOS `pencereGecerli`); the three cells above the chart (RANGE UNIT
//      the P16 way · PRICE the live tick, «—» before one · WINDOW VOL. `hacim`); the chip's second line (CALL on the open
//      call's coin · the window's dX at 0 digits · «—»); «This window» + three rows in pilot order (X216's raw cumulative
//      value left with its single row, as iOS: the forming minute stays on the strip).
//   P3 the locked card's BOUGHT / SOLD: the same pair rule.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { fmtCount, fmtCountPair } from '@ch/sk-core/core/format'
import { setLang } from '../src/i18n'
import { FlowView, lessonSetup, windowCells, type FlowViewProps } from '../src/screens/train/patterns/Flow'
import { appWords, chipLine, currentWindow, measureRows, readVisible, readWatch, windowRows, windowStart, windowValid } from '../src/screens/train/patterns/flow/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_X224_REF ?? 'd2cb76cb'
const show = (path: string) => execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
const REAL = JSON.parse(readFileSync(join(ROOT, 'karne/web/x224/fikstur.json'), 'utf8'))
const SETUP = lessonSetup(Object.fromEntries(Object.entries(REAL.constants as Record<string, { deger: number | string | boolean }>).map(([k, v]) => [k, { value: v.deger, trace: '' }])))
const scene = (ad: string) => REAL.scenes.find((x: { ad: string }) => x.ad === ad)
const NOW: number = REAL.kaynak.cekildiMs
const WIN = SETUP.winMs!
const nb = ' '
const text = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const draw = (lng: 'en' | 'tr', over: Partial<FlowViewProps>) => {
  setLang(lng)
  const p: FlowViewProps = { setup: SETUP, campaignOpen: true, g: null, watch: null, selected: null, onSelect: () => {}, readFailed: false, openFailure: null, busy: false, onPick: () => {}, pickFailure: null, closedW: null, preview: null, nowMs: NOW, chart: false, ...over }
  return renderToStaticMarkup(createElement(FlowView, p))
}

describe('P0 · iOS X224 (the source)', () => {
  it('the count table, the pair, the current-window gate, the chip line, the card, the three cells', () => {
    const sayi = show('CryptoHighway/SK/Cekirdek/SKSayi.swift')
    for (const l of ['case 1e12...: return (1e12, 2, 4)', 'case 1e9...: return (1e9, 2, 3)', 'case 1e6...: return (1e6, 2, 2)', 'case 1e3...: return (1e3, 1, 1)', 'case 100...: return (1, 0, 0)', 'default: return (1, 2, 0)', 'let v = ((n.magnitude / d.bolen) * olcek + 1e-9).rounded(.down) / olcek', 'let d = kisaAdetDilimi(max(a.magnitude, b.magnitude))']) expect(sayi, l).toContain(l)
    const parts = show('CryptoHighway/SK/Train/SKP18Parcalari.swift')
    expect(parts).toContain('static func pencereGecerli(_ W: Int?, simdiW: Int) -> Bool { W != nil && simdiW > 0 && W == simdiW }')
    expect(parts).toContain('if let c = cagriSym, c == sembol { return .cagri }')
    expect(parts).toMatch(/kolon\(AppLocale\.t\("sk\.train\.p16\.aralikBirim"[\s\S]*kolon\(AppLocale\.t\("sk\.train\.p15\.fiyat"/)
    const akis = show('CryptoHighway/SK/Train/Kalip/SKKalipAkis.swift')
    expect(akis).toContain('case .yok: return "—"')
    const card = akis.slice(akis.indexOf('private func buPencereBolumu'), akis.indexOf('private func canliFiyatGuncelle'))
    const order = ['sk.train.p18.buPencere', 'sk.train.p18.olcu.fiyat', 'sk.train.p18.olcu.fark', 'sk.train.p18.olcu.alinanSatilan'].map((k) => card.indexOf(k))
    expect(order.every((x) => x > 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(card).not.toMatch(/olusan/)
    expect(show('tools/numbers/sk_p18_akis_probe.swift')).toContain('(3_456_789.0, "3.45M", "3,45\\(nb)Mn"), (1.2e9, "1.20B", "1,20\\(nb)Mr"), (0.0, "0.00", "0,00")] {')
  })
})

describe('P1 · fmtCount (kisaAdet) and the pair = the iOS probe vectors', () => {
  it('one count', () => {
    const V: Array<[number, string, string]> = [[44.68, '44.68', '44,68'], [99.999, '99.99', '99,99'], [412.9, '412', '412'], [999.99, '999', '999'], [51_234.56, '51.2K', `51,2${nb}B`], [1_250, '1.2K', `1,2${nb}B`], [999_999, '999.9K', `999,9${nb}B`], [3_456_789, '3.45M', `3,45${nb}Mn`], [1.2e9, '1.20B', `1,20${nb}Mr`], [0, '0.00', '0,00']]
    for (const [n, en, tr] of V) expect([fmtCount(n, 'en'), fmtCount(n, 'tr')], String(n)).toEqual([en, tr])
    expect([fmtCount(1.5e12, 'tr'), fmtCount(Number.NaN, 'en'), fmtCount(-0.001, 'en')]).toEqual([`1,50${nb}Tn`, '—', '0.00'])
  })
  it('a pair: the larger number’s look, left or right; not finite → «—»', () => {
    const V: Array<[number, number, string, string]> = [[25.61, 19.07, '25.61 / 19.07', '25,61 / 19,07'], [412.9, 99.1, '412 / 99', '412 / 99'], [51_234.56, 48_000.12, '51.2K / 48.0K', `51,2${nb}B / 48,0${nb}B`], [1_500, 800, '1.5K / 0.8K', `1,5${nb}B / 0,8${nb}B`], [0, 0, '0.00 / 0.00', '0,00 / 0,00']]
    for (const [a, b, en, tr] of V) expect([fmtCountPair(a, b, 'en'), fmtCountPair(a, b, 'tr')], `${a} ${b}`).toEqual([en, tr])
    expect([fmtCountPair(99.1, 412.7, 'en'), fmtCountPair(480, 51_234, 'en'), fmtCountPair(80.06, 99.1, 'en'), fmtCountPair(1, Number.POSITIVE_INFINITY, 'en')]).toEqual(['99 / 412', '0.4K / 51.2K', '80.06 / 99.10', '— / —'])
  })
})

describe('P2 · the window measure on the screen', () => {
  const W0 = windowStart(NOW, WIN)
  const rows = readWatch(scene('bos').izleme)!
  const btc = rows.find((r) => r.sembol === 'BTCUSDT')!
  it('the real fixture (Server c5d9cf2f, today’s trades) is the current window’s; a turned window is not', () => {
    expect(btc.pencere!.W).toBe(W0)
    expect([windowValid(W0, W0), windowValid(W0 - WIN, W0), windowValid(null, W0), windowValid(W0, 0)]).toEqual([true, false, false, false])
    expect(currentWindow(btc, W0)).toBe(btc.pencere)
    expect(currentWindow(btc, W0 + WIN)).toBeNull()
    expect(readWatch(scene('bos').izleme.map(({ pencere: _p, ...r }: Record<string, unknown>) => r))![0]!.pencere).toBeNull()
  })
  it('three cells: RANGE UNIT (P16 way, also before a tick) · PRICE only from the live tick · WINDOW VOL.', () => {
    const c = windowCells(btc.atr, btc.pencere, 68_252.97, 'en')
    expect([c.price, c.volume]).toEqual(['$68,252.97', '28.67'])
    expect(c.unit).not.toBeNull()
    const noTick = windowCells(btc.atr, btc.pencere, null, 'en')
    expect([noTick.unit != null, noTick.price, noTick.volume]).toEqual([true, null, '28.67'])
    expect(windowCells(null, null, null, 'en')).toEqual({ unit: null, price: null, volume: null })
  })
  it('the card’s rows (pilot order) and the chip line (CALL · dX · «—»)', () => {
    expect(windowRows(btc.pencere, 'en')).toEqual({ fiyat: '+0.24', fark: '+23%', alinanSatilan: '17.56 / 11.10' })
    expect(windowRows({ ...btc.pencere!, pX: null }, 'tr').fiyat).toBe('—')
    expect(windowRows(null, 'tr')).toEqual({ fiyat: '—', fark: '—', alinanSatilan: '—' })
    const en = appWords('en')
    expect([chipLine('BTCUSDT', btc.pencere, null, en), chipLine('BTCUSDT', btc.pencere, { sym: 'BTCUSDT', durum: 'CAGRI' }, en), chipLine('BTCUSDT', btc.pencere, { sym: 'ETHUSDT', durum: 'CAGRI' }, en), chipLine('SOLUSDT', null, null, en), chipLine('BTCUSDT', btc.pencere, { sym: 'BTCUSDT', durum: 'CAGRI' }, appWords('tr'))]).toEqual(['+23%', 'CALL', '+23%', '—', 'ÇAĞRI'])
  })
  it('drawn (the Server’s WATCH scene): cells above the card, every chip a second line, the card in pilot order — EN and TR', () => {
    const s = scene('bos')
    for (const lng of ['en', 'tr'] as const) {
      const w = appWords(lng)
      const h = draw(lng, { g: s.gorunur ? readVisible(s.gorunur) : null, watch: readWatch(s.izleme) })
      const t = text(h)
      for (const k of ['p16.aralikBirim', 'p15.fiyat', 'p18.pencereHacmi', 'p18.buPencere', 'p18.olcu.fiyat', 'p18.olcu.fark', 'p18.olcu.alinanSatilan']) expect(t, `${lng} ${k}`).toContain(w.t(k))
      const card = text(h.slice(h.indexOf('data-p18-window-card')))
      const order = ['p18.buPencere', 'p18.olcu.fiyat', 'p18.olcu.fark', 'p18.olcu.alinanSatilan'].map((k) => card.indexOf(w.t(k)))
      expect(order.every((x) => x >= 0), lng).toBe(true)
      expect(order, lng).toEqual([...order].sort((a, b) => a - b))
      expect(card).toContain(lng === 'en' ? '17.56 / 11.10' : '17,56 / 11,10')
      expect(h.match(/data-chip-line/g)?.length).toBe(SETUP.symbols.length)
      expect(h).toContain('data-p18-window-card="on"')
      expect(h.indexOf('data-p18-cells')).toBeLessThan(h.indexOf('data-p18-window-card'))
    }
    // the window turned (a later clock): every measure says «—», the chips too
    const late = draw('en', { g: s.gorunur ? readVisible(s.gorunur) : null, watch: readWatch(s.izleme), nowMs: NOW + WIN })
    expect(late).toContain('data-p18-window-card="empty"')
    expect(text(late)).toContain(`${appWords('en').t('p18.olcu.alinanSatilan')} —`)
    expect((late.match(/data-chip-line="[^"]*">—</g) ?? []).length).toBe(SETUP.symbols.length)
  })
})

describe('P3 · the locked card’s BOUGHT / SOLD: the same pair rule', () => {
  it('< 100 two digits (X196 unchanged) · 100–999 none · ≥ 1000 short', () => {
    const o = { pX: 1.5, dX: 0.01, atr: 12 }
    expect(measureRows({ ...o, alinan: 80.06, satilan: 99.1 } as Parameters<typeof measureRows>[0], 'en').alinanSatilan).toBe('80.06 / 99.10')
    expect(measureRows({ ...o, alinan: 812.5, satilan: 331.25 } as Parameters<typeof measureRows>[0], 'tr').alinanSatilan).toBe('812 / 331')
    expect(measureRows({ ...o, alinan: 1812.5, satilan: 331.25 } as Parameters<typeof measureRows>[0], 'en').alinanSatilan).toBe('1.8K / 0.3K')
  })
})

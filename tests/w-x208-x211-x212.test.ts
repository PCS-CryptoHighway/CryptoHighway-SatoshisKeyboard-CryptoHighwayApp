// X208-web + X211-web + X212-web (web Train / Terminal chart and the P18 measure card) — the web twins of iOS, pinned with
// `git show`: X211 at the landed sk sha (dd9a09f9 = 8d6f8541 on origin/sk); X208 / X212 at the iOS branch sk-x208 3fae1915
// (not landed yet; once it is, the env names the landed sk sha):
//   G1 X208 (iOS sk-x208 TradingChart `SKEksenJS`, X102's rule widened): the axis formatter hides a ROUND axis number
//      (≤ 4 significant digits) that falls behind a label — a labelled price line's AND the live price's (LWC last-value
//      label) — within `etiketPayi` 18 px; the centre itself and non-round values print as before; with nothing to hide the
//      formatter is the plain one. The ratio is measured on the chart's own scale; on a live tick it is rewritten only when
//      the hidden round set changes (no rewrite per tick; the live label is never blank). Train and Terminal alike.
//   G2 X211 (iOS sk-x211 SKP18Kapi.farkHanesi / farkPayi; pilot P18-T095 `pcS(dX*100,0)`): DELTA · SHARE at a fixed 0 digits.
//   G3 X212 (iOS sk-x208 TradingChart, X212 commit): when the chart's key (symbol · interval) changes, the old series is
//      cleared at once — no other coin's candles or price under «Loading the chart…»; the line says loading, not an error.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LABEL_PAD, NO_HIDE, blankAxis, hideFormatter, hideOf, hiddenRounds, isRound, liveRewrite, sameHide } from '../src/components/charts/axis'
import { clearsOnKey } from '../src/screens/train/chart/sunum'
import { DELTA_DIGITS, deltaShare, measureRows } from '../src/screens/train/patterns/flow/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const show = (ref: string, path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${IOS} ${ref}:${path} cannot be read - the pin cannot be measured`)
  }
}
const X208 = process.env.SK_IOS_X208_REF ?? '3fae1915'
const X211 = process.env.SK_IOS_X211_REF ?? 'dd9a09f9'
const TRADING = show(X208, 'CryptoHighway/NewComponents/Crypto/TradingChart.swift')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const TRAIN = read('src/screens/train/chart/TrainChart.tsx')
const TERMINAL = read('src/screens/terminal/PriceChart.tsx')

// An independent count of the round numbers the formatter hides: every value on a finer grid (5 significant digits) that
// is round and lies in the band — not the same loop as `hiddenRounds`.
const brute = (L: number, r: number) => {
  const out: number[] = []
  const step = 10 ** (Math.floor(Math.log10(L)) - 4)
  for (let n = Math.ceil((L * (1 - r)) / step); n * step <= L * (1 + r); n++) {
    const p = Number((n * step).toPrecision(12))
    if (p !== L && Math.abs(p - L) < L * r && isRound(p) && !out.includes(p)) out.push(p)
  }
  return out
}

describe('G1 · X208 the axis hides what falls behind a label (the live price label too)', () => {
  it('iOS: the formatter, the label pad, the live close as a centre, the rewrite gate', () => {
    expect(TRADING).toContain('static let etiketPayi: Double = 18')
    expect(TRADING).toContain('"(function(E,h,b,o,G,r){return function(p){if(Number(p.toPrecision(4))===p){for(var i=0;i<G.length;i++){"')
    expect(TRADING).toContain(`+ "if(p!==G[i]&&Math.abs(p-G[i])<G[i]*r)return '';}}return E(p,h,b,o);};})"`)
    expect(TRADING).toContain('let merkezler = cizgiler.values.filter { $0.spec.eksenEtiketi }.map(\\.spec.fiyat) + (canli.map { [$0] } ?? [])')
    expect(TRADING).toContain('seri.coordinateToPrice(coordinate: y - SKEksenJS.etiketPayi)')
    expect(TRADING).toContain('SKEksenJS.canliYenidenYazilir(yazili: yazilanCanli, yeni: candle.close, oran: eksenGizle.oran)')
    expect(TRADING).toContain('return Gizle(merkezler: merkezler.sorted(), oran: (r / k).rounded(.up) * k)')
  })
  it('the formatter: a round number behind a centre is blank; the centre, a non-round value and a far one print', () => {
    expect(LABEL_PAD).toBe(18)
    const base = (p: number) => `<${p}>`
    expect(hideFormatter(base, NO_HIDE)).toBe(base)
    const f = hideFormatter(base, { centres: [68203.17], ratio: 0.0005 })
    expect(['68200', '68210', '68170', '68240', '68203.17', '68201.5', '68100'].map((s) => f(Number(s)))).toEqual(['', '', '', '<68240>', '<68203.17>', '<68201.5>', '<68100>'])
    // the live price itself round: it is the centre, never blank (iOS «canlı etiket asla boş kalmaz»)
    expect(hideFormatter(base, { centres: [68200], ratio: 0.0005 })(68200)).toBe('<68200>')
    expect([68100, 1000, 0.5, 68203.17, 99.95, Number.NaN].map(isRound)).toEqual([true, true, true, false, true, false])
  })
  it('the ratio: measured on the lowest centre, rounded UP to 4 significant digits, centres sorted (iOS `gizle`)', () => {
    const h = hideOf([68300, 68203.17], 68203.17, 68203.17 - 30)
    expect(h.centres).toEqual([68203.17, 68300])
    expect(h.ratio).toBeCloseTo(0.0004399, 15)
    expect(h.ratio).toBeGreaterThanOrEqual(30 / 68203.17)
    expect(hideOf([], 1, 0.9)).toEqual(NO_HIDE)
    expect(hideOf([100], 100, Number.NaN)).toEqual(NO_HIDE)
    expect(sameHide({ centres: [1, 2], ratio: 0.1 }, { centres: [1, 2], ratio: 0.1 })).toBe(true)
    expect(sameHide({ centres: [1, 2], ratio: 0.1 }, { centres: [1, 3], ratio: 0.1 })).toBe(false)
  })
  it('the hidden round set = an independent finer grid; the live rewrite only when that set changes', () => {
    for (const [L, r] of [[68203.17, 0.0005], [3112.84, 0.001], [0.5123, 0.004], [142.37, 0.0007], [99.951, 0.002], [68200, 0.0005], [7.1, 0.01], [1.9999, 0.0002]] as const) {
      expect(hiddenRounds(L, r), `${L} ${r}`).toEqual(brute(L, r))
    }
    expect(hiddenRounds(68203.17, 0.0005)).toEqual([68170, 68180, 68190, 68200, 68210, 68220, 68230])
    expect(hiddenRounds(-1, 0.1)).toBeNull()
    expect(hiddenRounds(100, 0)).toBeNull()
    expect(liveRewrite(null, 68203.17, 0.0005)).toBe(true)
    expect(liveRewrite(68203.17, 68203.17, 0.0005)).toBe(false)
    // the same price is never rewritten, even where the set cannot be counted (iOS `if y == yeni { return false }` first)
    expect(hiddenRounds(68203.17, 0.5)).toBeNull()
    expect(liveRewrite(68203.17, 68203.17, 0.5)).toBe(false)
    expect(liveRewrite(68203.17, 68203.5, 0.5)).toBe(true)
    // same size, different members (68170 leaves, 68240 joins) → rewrite
    expect([hiddenRounds(68203.17, 0.0005)!.length, hiddenRounds(68213.17, 0.0005)!.length]).toEqual([7, 7])
    expect(liveRewrite(68203.17, 68213.17, 0.0005)).toBe(true)
    expect(liveRewrite(68203.17, 68203.5, 0.0005)).toBe(false)
    // a move that shifts the band's edge past a round number changes the set (68170 leaves) → rewrite
    expect(liveRewrite(68203.17, 68204.5, 0.0005)).toBe(true)
    // iOS guard vector: the new price round inside the old band — the old set had it, the new one (itself excluded) does not.
    expect(liveRewrite(68203.17, 68200, 0.0005)).toBe(true)
    expect(liveRewrite(68203.17, 68260, 0.0005)).toBe(true)
  })
  it('Train and Terminal feed it: price lines + the live close as centres, measured on their scale, the tick behind the gate', () => {
    for (const [name, src] of [['TrainChart', TRAIN], ['PriceChart', TERMINAL]] as const) {
      expect({ name, measure: /measureHide\(/.test(src) }).toEqual({ name, measure: true })
      expect({ name, gate: /liveRewrite\(/.test(src) }).toEqual({ name, gate: true })
    }
    // the centres: every axis-labelled price line + the live close (iOS `eksenEtiketi` lines + `canli`)
    expect(TRAIN).toContain('measureHide(main, [...linesRef.current.map((l) => l.options().price), last.close])')
    expect(TERMINAL).toContain('measureHide(series, [...linesRef.current.map((l) => l.options().price), live])')
    // measured after the data (setData) and after the lines change, one frame later
    expect(TRAIN).toMatch(/chart\.timeScale\(\)\.fitContent\(\)\n\s+measureAxis\(\)/)
    expect(TRAIN).toMatch(/axisLabelVisible: true, title: l\.title \}\)\)\n\s+layersRef\.current\?\.set\(layers\)\n\s+measureAxis\(\)/)
    expect(TERMINAL).toMatch(/series\.setData\(candles\.map\(toBar\)\)\n\s+if \(candles\.length\) measureAxis\(\)/)
    expect(TERMINAL).toMatch(/'TRAIL', LineStyle\.Dotted\)\n\s+measureAxis\(\)/)
    for (const src of [TRAIN, TERMINAL]) expect(src).toContain('hideFrameRef.current = requestAnimationFrame(')
    const axis = read('src/components/charts/axis.ts')
    expect(axis).toContain('series.coordinateToPrice(y - LABEL_PAD)')
    expect(axis).toContain("priceFormatter: recorded(series, hideFormatter(axisPriceFormatter(digits, lang), hide))")
  })
})

describe('G2 · X211 DELTA · SHARE at a fixed 0 digits', () => {
  it('iOS: farkHanesi 0 and the measure row through farkPayi; the probe vectors', () => {
    const parts = show(X211, 'CryptoHighway/SK/Train/SKP18Parcalari.swift')
    expect(parts).toContain('static let farkHanesi = 0')
    expect(parts).toContain('fark: SKP18Kapi.farkPayi(o.dX, dil: dil),')
    expect(show(X211, 'tools/numbers/sk_p18_akis_probe.swift')).toContain(
      'for (dX, en, tr) in [(-0.13, "-13%", "-%13"), (-0.106, "-11%", "-%11"), (0.1049, "+10%", "+%10"), (0.142, "+14%", "+%14"),',
    )
  })
  it('the web prints the same vectors; no value carries a decimal; the measure row uses it', () => {
    expect(DELTA_DIGITS).toBe(0)
    const V = [[-0.13, '-13%', '-%13'], [-0.106, '-11%', '-%11'], [0.1049, '+10%', '+%10'], [0.142, '+14%', '+%14'], [0.5189, '+52%', '+%52'], [1.0, '+100%', '+%100'], [0.004, '0%', '%0'], [-0.004, '0%', '%0']] as const
    for (const [dX, en, tr] of V) expect([deltaShare(dX, 'en'), deltaShare(dX, 'tr')], String(dX)).toEqual([en, tr])
    for (let x = -1; x <= 1; x += 0.0037) for (const l of ['en', 'tr'] as const) expect(deltaShare(x, l)).not.toMatch(/[.,]/)
    expect(measureRows({ pX: 1.5, dX: -0.106, alinan: 1, satilan: 2, atr: 3 } as Parameters<typeof measureRows>[0], 'en').fark).toBe('-11%')
  })
})

describe('G3 · X212 a new key clears the old series at once', () => {
  it('iOS: the empty branch clears the series once', () => {
    expect(TRADING).toMatch(/guard !candles\.isEmpty else \{\n\s+if coordinator\.yaziliSonMum != nil \{\n\s+coordinator\.setData\(candles: \[\]\)/)
  })
  it('the rule: something drawn for another key → clear', () => {
    expect([blankAxis(68100), blankAxis(1.5)]).toEqual(['', ''])
    expect([clearsOnKey('BTC|1m', 'ETH|1m', 40), clearsOnKey('ETH|1m', 'ETH|1m', 40), clearsOnKey('BTC|1m', 'ETH|1m', 0), clearsOnKey('', 'ETH|1m', 0)]).toEqual([true, false, false, false])
  })
  it('TrainChart clears on a key change: empty series, no candle count, the loading line (not an error)', () => {
    const effect = TRAIN.slice(TRAIN.indexOf('// X212'), TRAIN.indexOf('// History, with the retry schedule'))
    expect(effect).toContain('if (!clearsOnKey(loadedKeyRef.current, key, candleCountState)) return')
    expect(effect).toContain('setLoaded(false)')
    expect(effect).toContain('setNote(null)')
    expect(effect).toContain('draw(true)')
    // the old coin's axis numbers go too (measured: a cleared LWC series keeps the old range on the axis)
    expect(effect).toContain('chartRef.current?.applyOptions({ localization: { priceFormatter: blankAxis } })')
    expect(effect).toContain('axisRef.current = null')
    expect(effect).toContain('}, [key])')
    // the Terminal chart already clears on a market switch (eksiltme yok: unchanged)
    expect(TERMINAL).toMatch(/series\.setData\(\[\]\)\n\s+const axis =/)
  })
})

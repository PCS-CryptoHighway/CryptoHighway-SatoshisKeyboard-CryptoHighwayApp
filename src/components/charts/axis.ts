import { TickMarkType, type IChartApi, type ISeriesApi, type SeriesType, type Time } from 'lightweight-charts'
import { axisPriceFormatter, priceDigits, type MoneyLang } from '@ch/sk-core/core/format'

// The price axis in the app's language (K6-TR-BICIM-MIMARI-NOTU §3.2): one formatter per chart, its digits fixed from the
// last close (K6-b: one axis, one form; the 999.5 ↔ 1,000 edge never mixes 3- and 2-digit labels), no "$" (K6-a). It
// formats the axis labels, the last-value label, the crosshair label and every price line's axis label (TP · SL · liq).
// The time axis takes the app language too, not the device's.
const LOCALE: Record<MoneyLang, string> = { en: 'en-US', tr: 'tr-TR' }

export type AxisState = { digits: number; lang: MoneyLang; hide: Hide } | null

// X208 (iOS sk-x208 TradingChart `SKEksenJS`, X102's rule widened to the live price): a ROUND axis number (≤ 4 significant
// digits, the library's tick step) that falls behind a label is printed blank — behind a labelled price line's label
// (TP · SL · ENTRY · LIQ …) AND behind the last-value label (the live price), which drew «68,200.00» over «68,100.00».
// The centre itself (`p === centre`) and every non-round value (live price, crosshair) print as before; with nothing to
// hide the formatter is the plain one. `ratio` = the label's height in price over the price (log scale: price-free).
export type Hide = { centres: readonly number[]; ratio: number }
export const NO_HIDE: Hide = { centres: [], ratio: 0 }
// The label's reach (px): a price line label + half an axis number (iOS `etiketPayi`, the same library and size).
export const LABEL_PAD = 18
// The formatter's own test (iOS `yuvarlakMi`): at most 4 significant digits.
export const isRound = (p: number) => Number.isFinite(p) && Number(p.toPrecision(4)) === p
export const sameHide = (a: Hide, b: Hide) => a.ratio === b.ratio && a.centres.length === b.centres.length && a.centres.every((c, i) => c === b.centres[i])

export function hideFormatter(base: (p: number) => string, hide: Hide): (p: number) => string {
  const { centres: G, ratio: r } = hide
  if (!G.length || !(r > 0) || !Number.isFinite(r)) return base
  return (p) => (isRound(p) && G.some((c) => p !== c && Math.abs(p - c) < c * r) ? '' : base(p))
}

// X212: a chart whose series was just cleared for a new key prints no axis number — the old coin's prices must not stand
// under «Loading the chart…»; the new key's first answer re-forms the axis (`applyAxis` from a null state).
export const blankAxis = (_p: number) => ''

// iOS `gizle`: the ratio measured at the lowest centre `c` (its y, then the price LABEL_PAD px above it, `p2`), rounded UP
// to 4 significant digits so a trembling scale does not rewrite the formatter; centres sorted.
export function hideOf(centres: readonly number[], c: number, p2: number): Hide {
  if (!(c > 0) || !Number.isFinite(p2) || !centres.length) return NO_HIDE
  const r = Math.abs(p2 - c) / c
  if (!(r > 0) || !Number.isFinite(r)) return NO_HIDE
  const k = 10 ** (Math.floor(Math.log10(r)) - 3)
  return { centres: [...centres].sort((a, b) => a - b), ratio: Math.ceil(r / k) * k }
}

// Measured on the chart's own scale (synchronous in the browser; iOS asks the bridge twice).
export function measureHide(series: ISeriesApi<SeriesType>, centres: readonly number[]): Hide {
  const ok = centres.filter((c) => c > 0 && Number.isFinite(c))
  if (!ok.length) return NO_HIDE
  const c = Math.min(...ok)
  const y = series.priceToCoordinate(c)
  if (y == null) return NO_HIDE
  const p2 = series.coordinateToPrice(y - LABEL_PAD)
  return p2 == null ? NO_HIDE : hideOf(ok, c, p2)
}

// iOS `gizliYuvarlaklar`: the round numbers the formatter hides around `L` (itself excluded), ascending; null = cannot be
// counted (a bad centre / ratio, or too many candidates) → the caller rewrites on every change.
export function hiddenRounds(L: number, r: number): number[] | null {
  if (!(L > 0) || !Number.isFinite(L) || !(r > 0) || !Number.isFinite(r) || r >= 1) return null
  const lo = L * (1 - r)
  const hi = L * (1 + r)
  const us = Math.floor(Math.log10(lo)) - 3
  const step = 10 ** us
  const n0 = Math.ceil(lo / step)
  const n1 = Math.floor(hi / step)
  if (n1 < n0) return []
  if (n1 - n0 > 4000) return null
  const out: number[] = []
  for (let n = n0; n <= n1; n++) {
    const p = us >= 0 ? n * step : n / 10 ** -us
    if (p !== L && Math.abs(p - L) < L * r && isRound(p)) out.push(p)
  }
  return out
}

// iOS `canliYenidenYazilir`: on a live tick the live centre is rewritten only when the hidden round set changes — never
// per tick; the live label is never blank (a new round price inside the old band leaves the new set → rewrite).
export function liveRewrite(written: number | null, next: number, ratio: number): boolean {
  if (written == null) return true
  if (written === next) return false
  const a = hiddenRounds(written, ratio)
  const b = hiddenRounds(next, ratio)
  if (!a || !b) return true
  return a.length !== b.length || a.some((x, i) => x !== b[i])
}

// The time axis in the player's own clock (the iOS and RN chart rule: `toLocaleTimeString`, 24 h, HH:mm). The chart
// library draws UTC unless told otherwise, so a player at UTC+3 read 10:15 at 13:15. Every chart takes its time labels
// (axis ticks and the crosshair label) from here; there is no second time formatter.
export function axisTime(seconds: number, lang: MoneyLang): string {
  return new Date(seconds * 1000).toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit', hour12: false })
}

// A day, month or year boundary on the axis: the local date in the app language.
export function axisDate(seconds: number, lang: MoneyLang, mark: TickMarkType): string {
  const d = new Date(seconds * 1000)
  if (mark === TickMarkType.Year) return String(d.getFullYear())
  if (mark === TickMarkType.Month) return d.toLocaleDateString(LOCALE[lang], { month: 'short' })
  return d.toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'short' })
}

// Charts here carry UTC timestamps (seconds); anything else keeps the library's own label.
const seconds = (t: Time): number | null => (typeof t === 'number' ? t : null)

export function applyTimeAxis(chart: IChartApi, lang: MoneyLang): void {
  chart.applyOptions({
    localization: { locale: LOCALE[lang], timeFormatter: (t: Time) => { const s = seconds(t); return s == null ? '' : axisTime(s, lang) } },
    timeScale: {
      tickMarkFormatter: (t: Time, mark: TickMarkType) => {
        const s = seconds(t)
        if (s == null) return null
        return mark === TickMarkType.Time || mark === TickMarkType.TimeWithSeconds ? axisTime(s, lang) : axisDate(s, lang, mark)
      },
    },
  })
}

// Measurement only (the dev server; `import.meta.env.DEV` is false in a build, so this is dead code there): each chart's
// axis is registered with the numbers its formatter printed, so the karne probe can read which axis numbers were painted
// and where the labels sit (X208 "measure first" — iOS measured with its DEBUG-only bridge counter).
type AxisProbe = { chart: IChartApi; series: ISeriesApi<SeriesType>; painted: Map<number, string> }
const probes = (): AxisProbe[] | null => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null
  const w = window as unknown as { __skAxis?: AxisProbe[] }
  return (w.__skAxis ??= [])
}
export function probeAxis(chart: IChartApi, series: ISeriesApi<SeriesType>): () => void {
  const all = probes()
  if (!all) return () => {}
  const entry: AxisProbe = { chart, series, painted: new Map() }
  all.push(entry)
  return () => void all.splice(all.indexOf(entry), 1)
}
const recorded = (series: ISeriesApi<SeriesType>, f: (p: number) => string) => {
  const entry = probes()?.find((e) => e.series === series)
  return entry ? (p: number) => { const s = f(p); entry.painted.set(p, s); return s } : f
}

// `hide` defaults to what is drawn (a digits / language change keeps the measured hide).
export function applyAxis(chart: IChartApi, series: ISeriesApi<'Candlestick'>, lastClose: number, lang: MoneyLang, drawn: AxisState, hide: Hide = drawn?.hide ?? NO_HIDE): AxisState {
  const digits = priceDigits(lastClose)
  if (drawn?.digits === digits && drawn.lang === lang && sameHide(drawn.hide, hide)) return drawn
  if (drawn?.digits !== digits) series.applyOptions({ priceFormat: { type: 'price', precision: digits, minMove: 10 ** -digits } })
  chart.applyOptions({ localization: { locale: LOCALE[lang], priceFormatter: recorded(series, hideFormatter(axisPriceFormatter(digits, lang), hide)) } })
  if (drawn?.lang !== lang) applyTimeAxis(chart, lang)
  return { digits, lang, hide }
}

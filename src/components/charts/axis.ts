import { TickMarkType, type IChartApi, type ISeriesApi, type SeriesType, type Time } from 'lightweight-charts'
import { axisPriceFormatter, priceDigits, type MoneyLang } from '@ch/sk-core/core/format'

// The price axis in the app's language (K6-TR-BICIM-MIMARI-NOTU §3.2): one formatter per chart, its digits fixed from the
// last close (K6-b: one axis, one form; the 999.5 ↔ 1,000 edge never mixes 3- and 2-digit labels), no "$" (K6-a). It
// formats the axis labels, the last-value label, the crosshair label and every price line's axis label (TP · SL · liq).
// The time axis takes the app language too, not the device's.
const LOCALE: Record<MoneyLang, string> = { en: 'en-US', tr: 'tr-TR' }

export type AxisState = { digits: number; lang: MoneyLang } | null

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
// and where the labels sit (X208 «önce ölç» — iOS measured with its DEBUG-only bridge counter).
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

export function applyAxis(chart: IChartApi, series: ISeriesApi<'Candlestick'>, lastClose: number, lang: MoneyLang, drawn: AxisState): AxisState {
  const digits = priceDigits(lastClose)
  if (drawn?.digits === digits && drawn.lang === lang) return drawn
  series.applyOptions({ priceFormat: { type: 'price', precision: digits, minMove: 10 ** -digits } })
  chart.applyOptions({ localization: { locale: LOCALE[lang], priceFormatter: recorded(series, axisPriceFormatter(digits, lang)) } })
  if (drawn?.lang !== lang) applyTimeAxis(chart, lang)
  return { digits, lang }
}

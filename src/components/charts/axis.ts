import type { IChartApi, ISeriesApi } from 'lightweight-charts'
import { axisPriceFormatter, priceDigits, type MoneyLang } from '@ch/sk-core/core/format'

// The price axis in the app's language (K6-TR-BICIM-MIMARI-NOTU §3.2): one formatter per chart, its digits fixed from the
// last close (K6-b: one axis, one form; the 999.5 ↔ 1,000 edge never mixes 3- and 2-digit labels), no "$" (K6-a). It
// formats the axis labels, the last-value label, the crosshair label and every price line's axis label (TP · SL · liq).
// The time axis takes the app language too, not the device's.
const LOCALE: Record<MoneyLang, string> = { en: 'en-US', tr: 'tr-TR' }

export type AxisState = { digits: number; lang: MoneyLang } | null

export function applyAxis(chart: IChartApi, series: ISeriesApi<'Candlestick'>, lastClose: number, lang: MoneyLang, drawn: AxisState): AxisState {
  const digits = priceDigits(lastClose)
  if (drawn?.digits === digits && drawn.lang === lang) return drawn
  series.applyOptions({ priceFormat: { type: 'price', precision: digits, minMove: 10 ** -digits } })
  chart.applyOptions({ localization: { locale: LOCALE[lang], priceFormatter: axisPriceFormatter(digits, lang) } })
  return { digits, lang }
}

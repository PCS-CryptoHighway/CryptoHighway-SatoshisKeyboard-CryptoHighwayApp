import { CandlestickSeries, ColorType, LineStyle, createChart, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import { useTranslation } from '../../i18n'
import { currentLang, normalizeLang } from '../../i18n/lang'
import { applyAxis, applyTimeAxis, type AxisState } from './axis'
import type { Candle } from '@ch/sk-core/rules/candles'
import { palette } from '../../theme/palette'

export type ChartLine = { price: number; color: string; title: string; dashed?: boolean }

const toBar = (c: Candle) => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })

// Candles from a simulation: redrawn when the series changes, patched in place while it runs.
export function CandleChart({ candles, seriesKey, lines = [], className = '' }: { candles: readonly Candle[]; seriesKey: string; lines?: readonly ChartLine[]; className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const drawnRef = useRef<{ key: string; first: number; last: number } | null>(null)
  const axisRef = useRef<AxisState>(null)
  const lang = normalizeLang(useTranslation().i18n.language)
  const linesRef = useRef<IPriceLine[]>([])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: palette.chart.text,
        fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'monospace',
        fontSize: 11,
        attributionLogo: true,
      },
      grid: { vertLines: { color: palette.chart.grid }, horzLines: { color: palette.chart.grid } },
      rightPriceScale: { borderColor: palette.chart.border },
      timeScale: { borderColor: palette.chart.border, timeVisible: true, secondsVisible: false },
      crosshair: { vertLine: { color: palette.chart.crosshair }, horzLine: { color: palette.chart.crosshair } },
    })
    const series = chart.addSeries(CandlestickSeries, {
      upColor: palette.chart.up,
      downColor: palette.chart.down,
      borderUpColor: palette.chart.up,
      borderDownColor: palette.chart.down,
      wickUpColor: palette.chart.wickUp,
      wickDownColor: palette.chart.wickDown,
      priceLineColor: palette.chart.priceLine,
    })
    applyTimeAxis(chart, currentLang())
    chartRef.current = chart
    seriesRef.current = series
    return () => {
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
      drawnRef.current = null
      axisRef.current = null
      linesRef.current = []
    }
  }, [])

  useEffect(() => {
    const series = seriesRef.current
    const last = candles[candles.length - 1]
    if (!series || !last) return
    const drawn = drawnRef.current
    if (chartRef.current) axisRef.current = applyAxis(chartRef.current, series, last.close, lang, axisRef.current)
    if (!drawn || drawn.key !== seriesKey || drawn.first !== candles[0]!.time || last.time < drawn.last) {
      series.setData(candles.map(toBar))
      if (drawn?.key !== seriesKey) chartRef.current?.timeScale().scrollToRealTime()
    } else {
      for (const c of candles) if (c.time >= drawn.last) series.update(toBar(c))
    }
    drawnRef.current = { key: seriesKey, first: candles[0]!.time, last: last.time }
  }, [candles, seriesKey, lang])

  const linesKey = lines.map((l) => `${l.title}:${l.price.toPrecision(8)}`).join('|')

  // linesKey covers every field the lines use.
  useEffect(() => {
    const series = seriesRef.current
    if (!series) return
    for (const line of linesRef.current) series.removePriceLine(line)
    linesRef.current = lines
      .filter((l) => l.price > 0)
      .map((l) => series.createPriceLine({ price: l.price, color: l.color, lineWidth: 1, lineStyle: l.dashed ? LineStyle.Dashed : LineStyle.Solid, axisLabelVisible: true, title: l.title }))
  }, [linesKey])

  return <div ref={hostRef} className={`h-full w-full ${className}`} />
}

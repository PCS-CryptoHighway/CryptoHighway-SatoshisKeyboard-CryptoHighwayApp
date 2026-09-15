import { CandlestickSeries, ColorType, LineStyle, createChart, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import { priceDigits } from '../../core/format'
import type { Candle } from '../../sim/candles'

export type ChartLine = { price: number; color: string; title: string; dashed?: boolean }

const toBar = (c: Candle) => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })

// Candles from a simulation: redrawn when the series changes, patched in place while it runs.
export function CandleChart({ candles, seriesKey, lines = [], className = '' }: { candles: readonly Candle[]; seriesKey: string; lines?: readonly ChartLine[]; className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const drawnRef = useRef<{ key: string; first: number; last: number; digits: number } | null>(null)
  const linesRef = useRef<IPriceLine[]>([])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#b57a00',
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        fontSize: 11,
        attributionLogo: true,
      },
      grid: { vertLines: { color: 'rgba(255,176,0,0.05)' }, horzLines: { color: 'rgba(255,176,0,0.05)' } },
      rightPriceScale: { borderColor: 'rgba(255,176,0,0.14)' },
      timeScale: { borderColor: 'rgba(255,176,0,0.14)', timeVisible: true, secondsVisible: false },
      crosshair: { vertLine: { color: 'rgba(255,176,0,0.35)' }, horzLine: { color: 'rgba(255,176,0,0.35)' } },
    })
    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#8cc6d9',
      downColor: '#ff5a1f',
      borderUpColor: '#8cc6d9',
      borderDownColor: '#ff5a1f',
      wickUpColor: '#4f7f8f',
      wickDownColor: '#b8461a',
      priceLineColor: '#ffb000',
    })
    chartRef.current = chart
    seriesRef.current = series
    return () => {
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
      drawnRef.current = null
      linesRef.current = []
    }
  }, [])

  useEffect(() => {
    const series = seriesRef.current
    const last = candles[candles.length - 1]
    if (!series || !last) return
    const digits = priceDigits(last.close)
    const drawn = drawnRef.current
    if (drawn?.digits !== digits) series.applyOptions({ priceFormat: { type: 'price', precision: digits, minMove: 10 ** -digits } })
    if (!drawn || drawn.key !== seriesKey || drawn.first !== candles[0]!.time || last.time < drawn.last) {
      series.setData(candles.map(toBar))
      if (drawn?.key !== seriesKey) chartRef.current?.timeScale().scrollToRealTime()
    } else {
      for (const c of candles) if (c.time >= drawn.last) series.update(toBar(c))
    }
    drawnRef.current = { key: seriesKey, first: candles[0]!.time, last: last.time, digits }
  }, [candles, seriesKey])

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

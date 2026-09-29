import { CandlestickSeries, ColorType, LineStyle, createChart, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import { MARKET_BY_ID, type MarketId } from '../../config/markets'
import { clock } from '../../core/clock'
import { applyTick, fetchCandles, simCandles, type Candle } from '../../sim/candles'
import { markPosition, trailStopPrice, type Position } from '../../sim/perps'
import { subscribePrice } from '../../sim/prices'
import { useTranslation } from '../../i18n'
import { useGame } from '../../store/store'
import { palette } from '../../theme/palette'

const toBar = (c: Candle) => ({ ...c, time: c.time as UTCTimestamp })

export function PriceChart({ marketId, position: override }: { marketId: MarketId; position?: Position | null }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const lastRef = useRef<Candle | undefined>(undefined)
  const linesRef = useRef<IPriceLine[]>([])
  const stored = useGame((s) => s.positions.find((p) => p.marketId === marketId))
  // A focus session passes its own position; the terminal's lives in the store.
  const position = override !== undefined ? override : stored

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: palette.chart.text,
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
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
    chartRef.current = chart
    seriesRef.current = series
    return () => {
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
      linesRef.current = []
    }
  }, [])

  useEffect(() => {
    const series = seriesRef.current
    if (!series) return
    const market = MARKET_BY_ID[marketId]
    const controller = new AbortController()
    const buffered: Array<{ price: number; ts: number }> = []
    let ready = false
    lastRef.current = undefined
    series.setData([])

    const apply = (price: number, ts: number) => {
      const next = applyTick(lastRef.current, price, ts)
      if (!next) return
      lastRef.current = next.candle
      series.update(toBar(next.candle))
    }

    const unsubscribe = subscribePrice(market.symbol, (tick) => {
      if (ready) apply(tick.price, tick.ts)
      else buffered.push({ price: tick.price, ts: tick.ts })
    })

    void (async () => {
      let candles = await fetchCandles(market.symbol, 300, controller.signal)
      if (controller.signal.aborted) return
      if ((!candles || candles.length === 0) && buffered.length > 0) {
        candles = simCandles(buffered[buffered.length - 1].price, 300, Date.now(), `${useGame.getState().worldSeed}:${market.id}`)
      }
      if (candles && candles.length > 0) {
        series.setData(candles.map(toBar))
        lastRef.current = candles[candles.length - 1]
      }
      ready = true
      for (const b of buffered) apply(b.price, b.ts)
      chartRef.current?.timeScale().scrollToRealTime()
    })()

    return () => {
      controller.abort()
      unsubscribe()
    }
  }, [marketId])

  const { t, i18n } = useTranslation('terminal')
  const lineKey = position ? `${position.id}:${position.tp}:${position.sl}:${position.trailPct}:${position.trailAnchor.toPrecision(6)}:${i18n.language}` : 'none'

  // lineKey covers every field the lines use (and the language of their labels); the position object changes on unrelated updates.
  useEffect(() => {
    const series = seriesRef.current
    if (!series) return
    for (const line of linesRef.current) series.removePriceLine(line)
    linesRef.current = []
    if (!position) return
    const add = (price: number | null, color: string, title: string, lineStyle: LineStyle) => {
      if (price == null || !(price > 0)) return
      // The title passed in is the line's id; its label is `terminal:chart.line.<id>`.
      linesRef.current.push(series.createPriceLine({ price, color, lineWidth: 1, lineStyle, axisLabelVisible: true, title: t(`chart.line.${title}`) }))
    }
    add(position.entryPrice, palette.chart.priceLine, 'ENTRY', LineStyle.Solid)
    add(markPosition(position, position.entryPrice, clock.now()).liqPrice, palette.chart.down, 'LIQ', LineStyle.Dashed)
    add(position.tp, palette.chart.up, 'TP', LineStyle.Dashed)
    add(position.sl, palette.chart.down, 'SL', LineStyle.Dotted)
    add(trailStopPrice(position), palette.chart.trail, 'TRAIL', LineStyle.Dotted)
  }, [lineKey])

  return <div ref={hostRef} className="h-full min-h-[260px] w-full" />
}

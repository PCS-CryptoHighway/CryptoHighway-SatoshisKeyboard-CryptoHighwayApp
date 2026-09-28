import { CandlestickSeries, ColorType, LineStyle, createChart, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import { MARKET_BY_ID, type MarketId } from '../../config/markets'
import { clock } from '../../core/clock'
import { applyTick, fetchCandles, simCandles, type Candle } from '../../sim/candles'
import { markPosition, trailStopPrice, type Position } from '../../sim/perps'
import { subscribePrice } from '../../sim/prices'
import { useTranslation } from '../../i18n'
import { useGame } from '../../store/store'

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
    add(position.entryPrice, '#ffb000', 'ENTRY', LineStyle.Solid)
    add(markPosition(position, position.entryPrice, clock.now()).liqPrice, '#ff5a1f', 'LIQ', LineStyle.Dashed)
    add(position.tp, '#8cc6d9', 'TP', LineStyle.Dashed)
    add(position.sl, '#ff5a1f', 'SL', LineStyle.Dotted)
    add(trailStopPrice(position), '#b57a00', 'TRAIL', LineStyle.Dotted)
  }, [lineKey])

  return <div ref={hostRef} className="h-full min-h-[260px] w-full" />
}

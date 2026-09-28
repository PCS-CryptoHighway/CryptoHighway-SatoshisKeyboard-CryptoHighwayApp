import { CandlestickSeries, ColorType, LineStyle, createChart, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef, useState } from 'react'
import { MARKET_BY_ID, type MarketId } from '../../config/markets'
import { clock } from '../../core/clock'
import { fmtAgo, fmtPrice } from '../../core/format'
import { applyTick, fetchCandles, type Candle } from '../../sim/candles'
import { markPosition, trailStopPrice, type Position } from '../../sim/perps'
import { subscribePrice } from '../../sim/prices'
import { useFeedStatus, useQuote, useWatchSymbols } from '../../store/prices'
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
      // History from the server; without it the chart starts from the live ticks alone.
      const candles = await fetchCandles(market.symbol, 300, controller.signal)
      if (controller.signal.aborted) return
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

  const lineKey = position ? `${position.id}:${position.tp}:${position.sl}:${position.trailPct}:${position.trailAnchor.toPrecision(6)}` : 'none'

  // lineKey covers every field the lines use; the position object changes on unrelated updates.
  useEffect(() => {
    const series = seriesRef.current
    if (!series) return
    for (const line of linesRef.current) series.removePriceLine(line)
    linesRef.current = []
    if (!position) return
    const add = (price: number | null, color: string, title: string, lineStyle: LineStyle) => {
      if (price == null || !(price > 0)) return
      linesRef.current.push(series.createPriceLine({ price, color, lineWidth: 1, lineStyle, axisLabelVisible: true, title }))
    }
    add(position.entryPrice, '#ffb000', 'ENTRY', LineStyle.Solid)
    add(markPosition(position, position.entryPrice, clock.now()).liqPrice, '#ff5a1f', 'LIQ', LineStyle.Dashed)
    add(position.tp, '#8cc6d9', 'TP', LineStyle.Dashed)
    add(position.sl, '#ff5a1f', 'SL', LineStyle.Dotted)
    add(trailStopPrice(position), '#b57a00', 'TRAIL', LineStyle.Dotted)
  }, [lineKey])

  return (
    <div className="relative h-full min-h-[260px] w-full">
      <div ref={hostRef} className="absolute inset-0" />
      <OfflineLine symbol={MARKET_BY_ID[marketId].symbol} />
    </div>
  )
}

// OFFLINE over the chart: the last real price and how old it is. Nothing is drawn in its place.
function OfflineLine({ symbol }: { symbol: string }) {
  useWatchSymbols([symbol])
  const status = useFeedStatus(symbol)
  const quote = useQuote(symbol)
  const offline = status === 'offline'
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!offline) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(id)
  }, [offline])
  if (!offline) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-3">
      <p className="rounded-sm border border-line bg-panel px-2.5 py-1.5 text-center text-[11px] tabular-nums text-amber-dim">
        <span className="tracking-[0.2em] text-ember">OFFLINE</span>
        {quote ? ` · last price $${fmtPrice(quote.price)} · ${fmtAgo(now - quote.ts)} ago` : ' · no price from the game server yet'}
      </p>
    </div>
  )
}

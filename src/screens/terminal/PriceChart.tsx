import { CandlestickSeries, ColorType, LineStyle, createChart, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef, useState } from 'react'
import { MARKET_BY_ID, type MarketId } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtPrice } from '@ch/sk-core/core/format'
import { followCandles } from '../../sim/candles'
import type { Candle } from '@ch/sk-core/rules/candles'
import { markPosition, trailStopPrice, type Position } from '@ch/sk-core/rules/perps'
import { useTranslation } from '../../i18n'
import { useFeedStatus, useQuote, useWatchSymbols } from '../../store/prices'
import { closedMinuteSeen, newerSeen, useChartSeen, writeChartSeen } from '../../store/chartSeen'
import { useGame } from '../../store/store'
import { palette } from '../../theme/palette'
import { currentLang, normalizeLang } from '../../i18n/lang'
import { applyAxis, applyTimeAxis, liveRewrite, measureHide, probeAxis, type AxisState } from '../../components/charts/axis'
import { fmtAgoT } from '../../i18n/ago'

const toBar = (c: Candle) => ({ ...c, time: c.time as UTCTimestamp })

export function PriceChart({ marketId, position: override }: { marketId: MarketId; position?: Position | null }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const linesRef = useRef<IPriceLine[]>([])
  const axisRef = useRef<AxisState>(null)
  const lastCloseRef = useRef<number | null>(null)
  // X208: the live close last written as a centre, and the pending measurement frame.
  const writtenLiveRef = useRef<number | null>(null)
  const hideFrameRef = useRef<number | null>(null)
  // X208 (iOS sk-x208 `eksenGizlemeyiOlc`, the shared TradingChart): the position's line labels and the live price label are
  // the centres the axis hides its round numbers behind; measured one frame after the data / lines settle.
  const measureAxis = () => {
    if (hideFrameRef.current != null) return
    hideFrameRef.current = requestAnimationFrame(() => {
      hideFrameRef.current = null
      const series = seriesRef.current
      const chart = chartRef.current
      const live = lastCloseRef.current
      if (!series || !chart || live == null) return
      writtenLiveRef.current = live
      const hide = measureHide(series, [...linesRef.current.map((l) => l.options().price), live])
      axisRef.current = applyAxis(chart, series, live, currentLang(), axisRef.current, hide)
    })
  }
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
    const unprobe = probeAxis(chart, series)
    chartRef.current = chart
    seriesRef.current = series
    return () => {
      unprobe()
      if (hideFrameRef.current != null) cancelAnimationFrame(hideFrameRef.current)
      hideFrameRef.current = null
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
      axisRef.current = null
      linesRef.current = []
    }
  }, [])

  useEffect(() => {
    const series = seriesRef.current
    if (!series) return
    series.setData([])
    const axis = (close: number) => {
      lastCloseRef.current = close
      if (chartRef.current) axisRef.current = applyAxis(chartRef.current, series, close, currentLang(), axisRef.current)
    }
    // History from the server, read again when the feed comes back LIVE; without it the chart starts from the live ticks alone.
    const symbol = MARKET_BY_ID[marketId].symbol
    return followCandles(symbol, {
      set: (candles) => {
        // X144: the history's last closed minute is the chart's last real point (iOS SKGrafikSonNokta).
        writeChartSeen(symbol, closedMinuteSeen(candles, Date.now()))
        if (candles.length) axis(candles[candles.length - 1]!.close)
        series.setData(candles.map(toBar))
        if (candles.length) measureAxis()
      },
      update: (candle) => {
        axis(candle.close)
        series.update(toBar(candle))
        // X208: a live tick re-measures only when the hidden round set changes (never per tick).
        const ratio = axisRef.current?.hide.ratio ?? 0
        if (ratio > 0 && liveRewrite(writtenLiveRef.current, candle.close, ratio)) measureAxis()
      },
      loaded: (first) => {
        if (first) chartRef.current?.timeScale().scrollToRealTime()
      },
    })
  }, [marketId])

  const { t, i18n } = useTranslation('terminalScreen')
  // A language switch re-forms the axis and the line labels without redrawing the chart.
  const lang = normalizeLang(i18n.language)
  useEffect(() => {
    const series = seriesRef.current
    if (series && chartRef.current && lastCloseRef.current != null) axisRef.current = applyAxis(chartRef.current, series, lastCloseRef.current, lang, axisRef.current)
  }, [lang])
  const lineKey = position ? `${position.id}:${position.tp}:${position.sl}:${position.trailPct}:${position.trailAnchor.toPrecision(6)}:${i18n.language}` : 'none'

  // lineKey covers every field the lines use (and the language of their labels); the position object changes on unrelated updates.
  useEffect(() => {
    const series = seriesRef.current
    if (!series) return
    for (const line of linesRef.current) series.removePriceLine(line)
    linesRef.current = []
    if (!position) return measureAxis()
    const add = (price: number | null, color: string, title: string, lineStyle: LineStyle) => {
      if (price == null || !(price > 0)) return
      // The title passed in is the line's id; its label is `terminalScreen:chart.line.<id>`.
      linesRef.current.push(series.createPriceLine({ price, color, lineWidth: 1, lineStyle, axisLabelVisible: true, title: t(`chart.line.${title}`) }))
    }
    add(position.entryPrice, palette.chart.priceLine, 'ENTRY', LineStyle.Solid)
    add(markPosition(position, position.entryPrice, clock.now()).liqPrice, palette.chart.down, 'LIQ', LineStyle.Dashed)
    add(position.tp, palette.chart.up, 'TP', LineStyle.Dashed)
    add(position.sl, palette.chart.down, 'SL', LineStyle.Dotted)
    add(trailStopPrice(position), palette.chart.trail, 'TRAIL', LineStyle.Dotted)
    measureAxis()
  }, [lineKey])

  return (
    <div className="relative h-full min-h-[260px] w-full">
      <div ref={hostRef} className="absolute inset-0" />
      <OfflineLine symbol={MARKET_BY_ID[marketId].symbol} />
    </div>
  )
}

// OFFLINE over the chart: the last real price and how old it is. Nothing is drawn in its place.
// LAST TRADE (X135): the same last price and age in the corner, without the OFFLINE word; the chart stays as it is.
function OfflineLine({ symbol }: { symbol: string }) {
  const { t } = useTranslation('terminalScreen')
  useWatchSymbols([symbol])
  const status = useFeedStatus(symbol)
  const tick = useQuote(symbol)
  // X144: no tick yet (a page opened while the coin is quiet) → the chart's own last real point and its age.
  const point = useChartSeen((s) => s[symbol])
  const quote = newerSeen(point, tick)
  const offline = status === 'offline'
  const quiet = status === 'lastTrade'
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!offline && !quiet) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(id)
  }, [offline, quiet])
  if (quiet) {
    if (!quote) return null
    return (
      <p className="pointer-events-none absolute left-2 top-2 z-10 rounded-sm border border-line bg-panel/90 px-2 py-1 text-[10px] tabular-nums text-amber-dim">
        <span className="tracking-[0.2em]">{t('feed.lastTrade')}</span> {t('chart.offline.lastPrice', { price: fmtPrice(quote.price, currentLang()), age: fmtAgoT(now - quote.ts) })}
      </p>
    )
  }
  if (!offline) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-3">
      <p className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-center text-[11px] tabular-nums text-amber-dim">
        <span className="tracking-[0.2em] text-ember">{t('feed.offline')}</span>{' '}
        {quote ? t('chart.offline.lastPrice', { price: fmtPrice(quote.price, currentLang()), age: fmtAgoT(now - quote.ts) }) : t('chart.offline.noPrice')}
      </p>
    </div>
  )
}

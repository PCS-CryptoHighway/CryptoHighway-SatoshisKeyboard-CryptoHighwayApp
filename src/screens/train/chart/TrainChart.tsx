// The Train chart (iOS SKTrainGrafigi, R3 Blok 544 · KARAR 142; web Blok 572 W-B): candles in the LESSON'S interval.
//   · History `GET /market/klines?symbol&interval=IV&limit=40` (39 closed + the forming one, volume included), re-asked when
//     the forming candle closes so the closed candle settles on the server's exact values. A re-read of the same chart
//     MERGES (X166 = iOS 578 `gecmisBirlestir`): the server's cache can still end at the closed candle; the candle the
//     tick opened stays, so one close = one read (no re-read loop, no dropped candle).
//   · The live tick (the terminal's feed, ≤ 4 Hz) widens the forming candle; a tick in the next interval opens a new candle.
//     The forming candle's volume is never made up from ticks: it stays the server's last reading.
//   · Layers (bands · points · verticals · ▲/▼ markers) are chart primitives drawn in the chart's own pass (layers.ts);
//     the optional volume strip (P03) is a histogram on its own scale with the server's average as its only line.
//   · OFFLINE (KARAR 97): the last seen candles stay, faded, under one line «OFFLINE · last seen $x · age» — the newest real
//     observation with a known moment (X166 = iOS 578 `sonGorulen`: the tick, or a surely closed candle of the answer),
//     kept one-way; no history →
//     one honest line. No `IV` → no request («no live source yet»). Nothing is drawn in a price's place.
//   · The chart computes nothing (§3.11, KARAR 61): every price, time, band and colour role is the caller's, from the server.
//   · The price axis is logarithmic with iOS's margins, its drag-scaling is off in Train, vertical touch drag belongs to the page.
// The terminal's PriceChart and the simulation's CandleChart are untouched (eksiltme yok); this is a third wrapper.
import { CandlestickSeries, ColorType, HistogramSeries, LineSeries, LineStyle, createChart, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { fmtPrice } from '@ch/sk-core/core/format'
import { applyAxis, applyTimeAxis, blankAxis, liveRewrite, measureHide, probeAxis, type AxisState } from '../../../components/charts/axis'
import { fmtAgoT } from '../../../i18n/ago'
import { useTranslation } from '../../../i18n'
import { currentLang, normalizeLang } from '../../../i18n/lang'
import { coinOf } from '../../../api/priceFeed'
import { subscribePrice } from '../../../sim/prices'
import { getQuote, useFeedStatus, useQuote, useWatchSymbols, type Quote } from '../../../store/prices'
import { writeChartSeen } from '../../../store/chartSeen'
import { palette } from '../../../theme/palette'
import { EMPTY_LAYERS, TrainLayers, type LayerData } from './layers'
import { loadCandles, retryAfterMs, type LoadNote, type Source } from './klines'
import { CANDLE_COUNT, FADED_OPACITY, PRICE_SCALE_MARGINS, TICK_MS, VOLUME_SCALE_MARGINS, candleColors, candlesForKey, clearsOnKey, intervalOf, intervalSeconds, lastSeen, liveTickOpen, mergeHistory, mix, recordSeen, tick, type Candle, type Seen } from './sunum'

export type { Band, LayerData, Marker, Point, Vertical } from './layers'

// A horizontal price line (TP · SL · ENTRY · channel edge); the colour is a theme role the caller picked.
export type TrainLine = { id: string; price: number; color: string; title: string; style?: 'solid' | 'dashed' | 'dotted' }

// What a pattern view may ask the chart (iOS SKGrafikCevirici): y ↔ price and candle open → x, on the chart's own scale.
export type TrainChartApi = { priceAt: (y: number) => number | null; y: (price: number) => number | null; x: (openSec: number) => number | null }

export type DragEvent = { phase: 'start' | 'move' | 'end'; y: number; price: number | null }

export type TrainChartProps = {
  // The feed symbol ('BTCUSDT'); the klines coin is read from it.
  symbol: string
  // The lesson's `IV` constant; null = no source, no request.
  interval: string | null
  lines?: readonly TrainLine[]
  layers?: LayerData
  // The volume strip (P03) and the server's average volume for its one line.
  volume?: boolean
  avgVolume?: number | null
  // Main series: candles (default) or a close line (P06 run, KARAR 142's written exception).
  series?: 'candles' | 'line'
  // Candles read and kept; the P06 setup chart passes the server's `KUR_MUM_N`.
  candleCount?: number
  // The run chart from the server's start moment (P06); null = the last `candleCount`.
  startMs?: number | null
  // 'spot' (default): /market/klines + the spot feed tick. perpMark (P08): /market/mark-klines, the tick is the server's mark
  // the caller passes (`gorunurDurum.markFiyat`); the spot feed never touches a perp chart.
  source?: { kind: 'spot' } | { kind: 'perpMark'; live: number | null }
  onApi?: (api: TrainChartApi | null) => void
  // P04 / P17 drag-to-draw: the drawing layer takes the pointer, the chart underneath is not scrolled.
  onDrag?: (e: DragEvent) => void
  className?: string
}

// iOS TradingChart `.mum` + SKTrainGrafigi options, pinned by tests/w-train-chart-572.test.ts against the iOS source.
export const IOS_TWIN = {
  logScale: true,
  priceMargins: PRICE_SCALE_MARGINS,
  volumeMargins: VOLUME_SCALE_MARGINS,
  fixEdges: true,
  vertTouchDrag: false,
  axisPriceDrag: false,
  candleCount: CANDLE_COUNT,
  tickMs: TICK_MS,
  fadedOpacity: FADED_OPACITY,
  height: 240,
} as const

// The feed's last tick as an observation (its own moment), or nothing.
const tickOf = (q: Quote | undefined): Seen | null => (q && q.price > 0 && Number.isFinite(q.ts) ? { price: q.price, ts: q.ts } : null)
const toBar = (c: Candle) => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })
const lineStyle = (s: TrainLine['style']) => (s === 'dashed' ? LineStyle.Dashed : s === 'dotted' ? LineStyle.Dotted : LineStyle.Solid)

type Main = ISeriesApi<'Candlestick'> | ISeriesApi<'Line'>

export function TrainChart({ symbol, interval: rawInterval, lines = [], layers = EMPTY_LAYERS, volume = false, avgVolume = null, series = 'candles', candleCount = CANDLE_COUNT, startMs = null, source = { kind: 'spot' }, onApi, onDrag, className = '' }: TrainChartProps) {
  const { t, i18n } = useTranslation()
  const lang = normalizeLang(i18n.language)
  const hostRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const mainRef = useRef<Main | null>(null)
  const volumeRef = useRef<ISeriesApi<'Histogram'> | null>(null)
  const avgLineRef = useRef<IPriceLine | null>(null)
  const layersRef = useRef<TrainLayers | null>(null)
  const linesRef = useRef<IPriceLine[]>([])
  const axisRef = useRef<AxisState>(null)
  const candlesRef = useRef<Candle[]>([])
  const loadedKeyRef = useRef('')
  // «Last seen» for this key, one-way (iOS SKGrafikSonNokta): written from each history answer, read with the live tick.
  const seenRef = useRef<{ key: string; seen: Seen | null }>({ key: '', seen: null })
  const [candleCountState, setCandleCountState] = useState(0)
  const [note, setNote] = useState<LoadNote>(null)
  const [loaded, setLoaded] = useState(false)
  const [visible, setVisible] = useState(false)
  const [inFront, setInFront] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  const reloadRef = useRef(0)
  const [reloadTick, setReloadTick] = useState(0)
  // X208: the live close last written as a centre, and the pending measurement frame.
  const writtenLiveRef = useRef<number | null>(null)
  const hideFrameRef = useRef<number | null>(null)

  const interval = intervalOf(rawInterval)
  const intervalSec = interval ? intervalSeconds(interval) : null
  const coin = coinOf(symbol) ?? symbol
  const perp = source.kind === 'perpMark'
  const key = `${symbol}|${interval ?? ''}|${startMs ?? ''}|${perp ? 'perp' : 'spot'}`
  const active = visible && inFront

  useWatchSymbols(perp ? [] : [symbol])
  const feed = useFeedStatus(symbol)
  const quote = useQuote(symbol)
  const offline = !perp && feed === 'offline'
  // X144 (= terminal PriceChart · iOS SKGrafikCanlilikKatmani `.sonIslem`): the feed lives, this coin is quiet → not
  // OFFLINE, the chart does not fade; the corner says LAST TRADE with the last real price and its age.
  const quiet = !perp && feed === 'lastTrade'

  const fadedColor = mix(palette.ink, palette.chart.up, FADED_OPACITY)
  const colors = candleColors(offline, palette.chart.up, palette.chart.down, fadedColor)

  // On screen + in front (iOS `gorunur && onde`): history and ticks only then.
  useEffect(() => {
    const host = hostRef.current
    if (!host || typeof IntersectionObserver === 'undefined') return void setVisible(true)
    const io = new IntersectionObserver((es) => setVisible(es.some((e) => e.isIntersecting)), { threshold: 0.05 })
    io.observe(host)
    const onVis = () => setInFront(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // The chart, once.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'monospace'
    const chart = createChart(host, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: palette.chart.text, fontFamily: font, fontSize: 11, attributionLogo: true },
      grid: { vertLines: { color: palette.chart.grid }, horzLines: { color: palette.chart.grid } },
      rightPriceScale: { borderVisible: false, mode: 1, autoScale: true, scaleMargins: { ...PRICE_SCALE_MARGINS } },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, fixLeftEdge: true, fixRightEdge: true },
      handleScale: { axisPressedMouseMove: { time: true, price: false } },
      handleScroll: { vertTouchDrag: false },
      crosshair: { vertLine: { color: palette.chart.crosshair }, horzLine: { color: palette.chart.crosshair } },
    })
    const main: Main =
      series === 'line'
        ? chart.addSeries(LineSeries, { color: colors.up, lineWidth: 2, priceLineColor: palette.chart.priceLine })
        : chart.addSeries(CandlestickSeries, { upColor: colors.up, downColor: colors.down, borderUpColor: colors.up, borderDownColor: colors.down, wickUpColor: palette.chart.wickUp, wickDownColor: palette.chart.wickDown, priceLineColor: palette.chart.priceLine })
    const trainLayers = new TrainLayers({
      candles: () => candlesForKey(candlesRef.current, loadedKeyRef.current, key),
      intervalSec: () => intervalSec ?? 0,
      linePrices: () => [...linesRef.current.map((l) => l.options().price), ...(avgLineRef.current ? [] : [])],
      font: () => `11px ${font}`,
    })
    main.attachPrimitive(trainLayers)
    if (volume) {
      const v = chart.addSeries(HistogramSeries, { priceScaleId: 'volume', priceFormat: { type: 'volume' }, color: colors.up, lastValueVisible: false, priceLineVisible: false })
      chart.priceScale('volume').applyOptions({ scaleMargins: { ...VOLUME_SCALE_MARGINS } })
      volumeRef.current = v
    }
    applyTimeAxis(chart, currentLang())
    const unprobe = probeAxis(chart, main)
    chartRef.current = chart
    mainRef.current = main
    layersRef.current = trainLayers
    onApi?.({ priceAt: (y) => trainLayers.priceAt(y), y: (p) => trainLayers.y(p), x: (o) => trainLayers.x(o) })
    return () => {
      onApi?.(null)
      unprobe()
      if (hideFrameRef.current != null) cancelAnimationFrame(hideFrameRef.current)
      hideFrameRef.current = null
      chart.remove()
      chartRef.current = null
      mainRef.current = null
      volumeRef.current = null
      layersRef.current = null
      avgLineRef.current = null
      linesRef.current = []
      axisRef.current = null
    }
    // The chart is built once per series kind / volume strip; everything else is applied below.
  }, [series, volume])

  // X208 (iOS sk-x208 `eksenGizlemeyiOlc`): the price line labels and the live price label (last value) are the centres
  // the axis hides its round numbers behind; measured on the chart's own scale one frame after the data / lines settle.
  const measureAxis = () => {
    if (hideFrameRef.current != null) return
    hideFrameRef.current = requestAnimationFrame(() => {
      hideFrameRef.current = null
      const main = mainRef.current
      const chart = chartRef.current
      const last = candlesForKey(candlesRef.current, loadedKeyRef.current, key).at(-1)
      if (!main || !chart || !last) return
      writtenLiveRef.current = last.close
      const hide = measureHide(main, [...linesRef.current.map((l) => l.options().price), last.close])
      axisRef.current = applyAxis(chart, main as ISeriesApi<'Candlestick'>, last.close, lang, axisRef.current, hide)
    })
  }

  // Draws what is loaded for the current key (an old symbol's candles never show under the new one).
  const draw = (all: boolean) => {
    const main = mainRef.current
    const chart = chartRef.current
    if (!main || !chart) return
    const shown = candlesForKey(candlesRef.current, loadedKeyRef.current, key)
    const last = shown[shown.length - 1]
    if (last) axisRef.current = applyAxis(chart, main as ISeriesApi<'Candlestick'>, last.close, lang, axisRef.current)
    if (all || !last) {
      if (series === 'line') (main as ISeriesApi<'Line'>).setData(shown.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })))
      else (main as ISeriesApi<'Candlestick'>).setData(shown.map(toBar))
      volumeRef.current?.setData(shown.map((c) => ({ time: c.time as UTCTimestamp, value: c.volume, color: c.close >= c.open ? colors.up : palette.chart.text })))
      chart.timeScale().fitContent()
      measureAxis()
    } else {
      if (series === 'line') (main as ISeriesApi<'Line'>).update({ time: last.time as UTCTimestamp, value: last.close })
      else (main as ISeriesApi<'Candlestick'>).update(toBar(last))
      volumeRef.current?.update({ time: last.time as UTCTimestamp, value: last.volume, color: last.close >= last.open ? colors.up : palette.chart.text })
      // X208: a live tick re-measures only when the hidden round set changes (never per tick).
      const ratio = axisRef.current?.hide.ratio ?? 0
      if (ratio > 0 && liveRewrite(writtenLiveRef.current, last.close, ratio)) measureAxis()
    }
    setCandleCountState(shown.length)
  }

  // X212 (iOS sk-x208 TradingChart, X212): a new key (symbol · interval) clears the old series at once — no other coin's
  // candles, last price or axis numbers under «Loading the chart…»; the line says loading (not an error) until the new answer.
  // (The axis blank is the web's measured addition: the cleared LWC series keeps its old price range on the axis.)
  useEffect(() => {
    if (!clearsOnKey(loadedKeyRef.current, key, candleCountState)) return
    setLoaded(false)
    setNote(null)
    // the old coin's axis numbers go too; the new key's first answer re-forms the axis
    chartRef.current?.applyOptions({ localization: { priceFormatter: blankAxis } })
    axisRef.current = null
    draw(true)
  }, [key])

  // History, with the retry schedule, only while active; again when the key changes or a candle closes.
  useEffect(() => {
    if (!active) return
    if (!interval) {
      candlesRef.current = []
      loadedKeyRef.current = key
      setNote('no-source')
      setLoaded(true)
      draw(true)
      return
    }
    const c = new AbortController()
    let timer: number | null = null
    let failures = 0
    const run = async () => {
      const r = await loadCandles(coin, interval, candleCount, startMs, perp ? { kind: 'perpMark' } : { kind: 'spot' }, c.signal)
      if (c.signal.aborted) return
      // A new key takes the answer; the same key merges a non-empty one (a stale cache never drops the tick's candle),
      // and an empty answer does not erase the same market's last seen candles (they stay faded).
      if (loadedKeyRef.current !== key) candlesRef.current = r.candles
      else if (r.candles.length) candlesRef.current = mergeHistory(candlesRef.current, r.candles, candleCount)
      // Device clock on purpose (issue 507): iOS SKTrainGrafigi `Date()` (:420) for the last-seen tick; no game decision.
      if (!perp && r.candles.length) {
        const prev = seenRef.current.key === key ? seenRef.current.seen : null
        seenRef.current = { key, seen: recordSeen(prev, lastSeen(tickOf(getQuote(symbol)), r.candles, Date.now())) }
        // X144: shared with the terminal header (iOS SKGrafikSonNokta.ortak), spot only (a perp chart is the mark).
        writeChartSeen(symbol, seenRef.current.seen)
      }
      loadedKeyRef.current = key
      setNote(r.note)
      setLoaded(true)
      draw(true)
      failures = r.outcome === 'error' ? failures + 1 : 0
      const wait = retryAfterMs(r.outcome, failures)
      if (wait != null) timer = window.setTimeout(() => void run(), wait)
    }
    void run()
    return () => {
      c.abort()
      if (timer != null) window.clearTimeout(timer)
    }
    // `reloadTick` re-runs the read when the forming candle closed.
  }, [active, key, coin, interval, candleCount, startMs, perp, reloadTick])

  // The live tick: the spot feed throttled to the terminal's rhythm; a perp chart takes the caller's mark instead.
  useEffect(() => {
    if (!active || !intervalSec || perp) return
    let pending: number | null = null
    let timer: number | null = null
    const apply = (price: number) => {
      if (loadedKeyRef.current !== key) return
      // Device clock on purpose (issue 507): iOS SKTrainGrafigi:440 `Date()`; the forming candle's edge, no game decision.
      const nowSec = Date.now() / 1000
      if (!liveTickOpen(nowSec, startMs, candleCount, intervalSec)) return
      const last = candlesRef.current[candlesRef.current.length - 1] ?? null
      const r = tick(last, price, nowSec, intervalSec)
      if (r.kind === 'none') return
      if (r.kind === 'update') candlesRef.current[candlesRef.current.length - 1] = r.candle
      else {
        candlesRef.current = [...candlesRef.current, r.candle].slice(-candleCount)
        reloadRef.current += 1
        setReloadTick(reloadRef.current)
      }
      draw(false)
    }
    const stop = subscribePrice(symbol, (q) => {
      if (q.status !== 'live' || !(q.price > 0)) return
      pending = q.price
      if (timer != null) return
      timer = window.setTimeout(() => {
        timer = null
        if (pending != null) apply(pending)
        pending = null
      }, TICK_MS)
    })
    return () => {
      stop()
      if (timer != null) window.clearTimeout(timer)
    }
  }, [active, key, symbol, intervalSec, perp, candleCount, startMs])

  const perpLive = perp ? source.live : null
  useEffect(() => {
    if (!perp || !active || !intervalSec || perpLive == null || !(perpLive > 0) || loadedKeyRef.current !== key) return
    // Device clock on purpose (issue 507): iOS SKTrainGrafigi:440 `Date()`; the forming candle's edge, no game decision.
    const nowSec = Date.now() / 1000
    if (!liveTickOpen(nowSec, startMs, candleCount, intervalSec)) return
    const last = candlesRef.current[candlesRef.current.length - 1] ?? null
    const r = tick(last, perpLive, nowSec, intervalSec)
    if (r.kind === 'none') return
    if (r.kind === 'update') candlesRef.current[candlesRef.current.length - 1] = r.candle
    else {
      candlesRef.current = [...candlesRef.current, r.candle].slice(-candleCount)
      reloadRef.current += 1
      setReloadTick(reloadRef.current)
    }
    draw(false)
  }, [perpLive])

  // Colours follow OFFLINE (both directions faded, KARAR 97) and the theme.
  useEffect(() => {
    const main = mainRef.current
    if (!main) return
    if (series === 'line') (main as ISeriesApi<'Line'>).applyOptions({ color: colors.up })
    else (main as ISeriesApi<'Candlestick'>).applyOptions({ upColor: colors.up, downColor: colors.down, borderUpColor: colors.up, borderDownColor: colors.down })
    volumeRef.current?.applyOptions({ color: colors.up })
    if (volumeRef.current && candlesRef.current.length) draw(true)
  }, [colors.up, colors.down])

  // Price lines and the volume average: redrawn when their key changes.
  const linesKey = lines.map((l) => `${l.id}:${l.price.toPrecision(8)}:${l.color}:${l.title}:${l.style ?? ''}`).join('|')
  useEffect(() => {
    const main = mainRef.current
    if (!main) return
    for (const l of linesRef.current) main.removePriceLine(l)
    linesRef.current = lines.filter((l) => l.price > 0).map((l) => main.createPriceLine({ price: l.price, color: l.color, lineWidth: 1, lineStyle: lineStyle(l.style), axisLabelVisible: true, title: l.title }))
    layersRef.current?.set(layers)
    measureAxis()
  }, [linesKey])
  useEffect(() => {
    const v = volumeRef.current
    if (!v) return
    if (avgLineRef.current) v.removePriceLine(avgLineRef.current)
    avgLineRef.current = avgVolume != null && avgVolume > 0 ? v.createPriceLine({ price: avgVolume, color: offline ? colors.up : palette.accent, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: t('train:etiket.ortalama') }) : null
  }, [avgVolume, offline, lang])
  useEffect(() => {
    layersRef.current?.set(layers)
  }, [layers])

  // A language switch re-forms the axes without redrawing.
  useEffect(() => {
    const main = mainRef.current
    const chart = chartRef.current
    const last = candlesRef.current[candlesRef.current.length - 1]
    if (main && chart && last) axisRef.current = applyAxis(chart, main as ISeriesApi<'Candlestick'>, last.close, lang, axisRef.current)
    else if (chart) applyTimeAxis(chart, lang)
  }, [lang])

  // The honest line (iOS SKGrafikCanlilikKatmani.satir): the terminal's Server-copied words, read with their namespace (w-ns-ayrim N1).
  // Device clock on purpose (issue 507): iOS SKTrainGrafigi `Date()` (the honest line's age against the last tick), no game decision.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!offline && !quiet) return
    // Device clock (issue 507): the same honest-line age as above.
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(id)
  }, [offline, quiet])
  const hasCandles = candleCountState > 0
  const shownSeen = recordSeen(seenRef.current.key === key ? seenRef.current.seen : null, tickOf(quote))
  let line: string | null = null
  if (note === 'signed-out') line = t('terminal:hata.hesap')
  // OFFLINE with candles: the terminal chart's own two words (PriceChart.OfflineLine), «OFFLINE · last seen $x · age ago».
  else if (offline) line = hasCandles && shownSeen ? `${t('terminalScreen:feed.offline')} ${t('terminalScreen:chart.offline.lastPrice', { price: fmtPrice(shownSeen.price, lang), age: fmtAgoT(now - shownSeen.ts) })}` : t('terminal:grafik.canliYok')
  // LAST TRADE with candles: the terminal chart's quiet corner, «LAST TRADE · last seen $x · age ago»; no candles → nothing.
  else if (quiet && hasCandles) line = shownSeen ? `${t('terminalScreen:feed.lastTrade')} ${t('terminalScreen:chart.offline.lastPrice', { price: fmtPrice(shownSeen.price, lang), age: fmtAgoT(now - shownSeen.ts) })}` : null
  else if (!hasCandles) line = !loaded ? t('terminal:grafik.bekliyor') : note === 'unreachable' ? t('terminal:hata.ag') : t('terminal:hata.kaynak')

  // P04 / P17: the drawing layer owns the pointer while `onDrag` is given.
  const dragging = useRef(false)
  const dragAt = (e: ReactPointerEvent<HTMLDivElement>, phase: DragEvent['phase']) => {
    const r = e.currentTarget.getBoundingClientRect()
    const y = e.clientY - r.top
    onDrag?.({ phase, y, price: layersRef.current?.priceAt(y) ?? null })
  }

  return (
    <div className={`relative w-full ${className}`} style={{ height: IOS_TWIN.height }} data-train-chart={key} data-train-chart-candles={candleCountState}>
      <div ref={hostRef} className="absolute inset-0" />
      {offline && hasCandles && note !== 'signed-out' && <div className="pointer-events-none absolute inset-0" style={{ background: palette.ink, opacity: 1 - FADED_OPACITY }} data-train-chart-faded />}
      {line && (
        <div className="pointer-events-none absolute left-2 top-2 z-10 max-w-[calc(100%-1rem)] rounded-full border border-line bg-panel/90 px-2 py-1 text-[11px] tabular-nums text-amber-dim" data-train-chart-line>
          {line}
        </div>
      )}
      {onDrag && (
        <div
          className="absolute inset-0 z-20"
          style={{ touchAction: 'none' }}
          data-train-chart-draw
          onPointerDown={(e) => {
            dragging.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            dragAt(e, 'start')
          }}
          onPointerMove={(e) => dragging.current && dragAt(e, 'move')}
          onPointerUp={(e) => {
            if (!dragging.current) return
            dragging.current = false
            dragAt(e, 'end')
          }}
          onPointerCancel={(e) => {
            if (!dragging.current) return
            dragging.current = false
            dragAt(e, 'end')
          }}
        />
      )}
    </div>
  )
}

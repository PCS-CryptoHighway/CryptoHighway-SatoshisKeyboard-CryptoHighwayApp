// Blok 572 W-B · the Train chart fixture page (the iOS width-fixture pattern, SKP14GenislikFiksturu): the real chart
// against the real local server (klines + live feed), one card per layer family the lessons use. Not a product route; the
// pattern slices (W-1 … W-9) wire the chart into their own views. Served by `vite` from this folder, shot by kare.mjs.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { i18n } from '../../../src/i18n'
import { palette } from '../../../src/theme/palette'
import { fetchKlines } from '../../../src/api/sk'
import { TrainChart, type LayerData, type TrainChartApi } from '../../../src/screens/train/chart/TrainChart'
import { TwoLines, type TwoLinesData } from '../../../src/screens/train/chart/TwoLines'
import { candleOf } from '../../../src/screens/train/chart/sunum'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
void i18n.changeLanguage(lang)

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-amber-dim">{title}</p>
      {children}
    </section>
  )
}

// The last close of the live chart, read from the server's own candles for the fixture's lines (the lesson server gives these).
function useLast(symbol: string, interval: string) {
  const [last, setLast] = useState<{ close: number; high: number; low: number; time: number; opens: number[] } | null>(null)
  useEffect(() => {
    void fetchKlines(symbol, interval, 40).then((r) => {
      if (!r.ok) return
      const cs = r.data.candles.map(candleOf).filter((c) => c != null)
      const l = cs[cs.length - 1]
      if (l) setLast({ close: l.close, high: Math.max(...cs.map((c) => c.high)), low: Math.min(...cs.map((c) => c.low)), time: l.time, opens: cs.map((c) => c.time) })
    })
  }, [symbol, interval])
  return last
}

function P01() {
  const last = useLast('BTC', '15m')
  const lines = last ? [{ id: 'tp', price: last.close * 1.004, color: palette.accent, title: 'TP', style: 'dashed' as const }, { id: 'entry', price: last.close, color: palette.chart.priceLine, title: 'ENTRY' }, { id: 'sl', price: last.close * 0.996, color: palette.chart.down, title: 'SL', style: 'dashed' as const }] : []
  return <TrainChart symbol="BTCUSDT" interval="15m" lines={lines} />
}

function P03() {
  const last = useLast('BTC', '15m')
  const layers: LayerData = last
    ? { bands: [{ id: 'range', top: last.high, bottom: last.low, color: palette.chart.up, opacity: 0.09, lastCandles: 20 }], points: [], verticals: [], markers: [{ id: 'break', timeSec: last.opens[last.opens.length - 3]!, up: true, color: palette.accent }] }
    : { bands: [], points: [], verticals: [], markers: [] }
  const lines = last ? [{ id: 'hi', price: last.high, color: palette.chart.up, title: 'HI', style: 'dashed' as const }, { id: 'lo', price: last.low, color: palette.chart.up, title: 'LO', style: 'dashed' as const }] : []
  return <TrainChart symbol="BTCUSDT" interval="15m" volume avgVolume={last ? 50 : null} lines={lines} layers={layers} />
}

function P04() {
  const last = useLast('BTC', '5m')
  const [drawn, setDrawn] = useState<{ a: number; b: number } | null>(null)
  const [api, setApi] = useState<TrainChartApi | null>(null)
  const layers: LayerData = last
    ? {
        bands: [
          { id: 's1', top: last.low * 1.0006, bottom: last.low * 0.9994, color: palette.chart.up, opacity: 0.1, label: 'S1' },
          { id: 'far', top: last.high * 1.02, bottom: last.high * 1.019, color: palette.chart.down, opacity: 0.1, label: 'R?' },
          ...(drawn ? [{ id: 'drawn', top: Math.max(drawn.a, drawn.b), bottom: Math.min(drawn.a, drawn.b), color: palette.accent, opacity: 0.09, label: 'DRAFT' }] : []),
        ],
        points: [{ id: 'touch', timeSec: last.opens[last.opens.length - 6]!, price: last.low, color: palette.accent }],
        verticals: [],
        markers: [],
      }
    : { bands: [], points: [], verticals: [], markers: [] }
  const [start, setStart] = useState<number | null>(null)
  return (
    <>
      <TrainChart
        symbol="BTCUSDT"
        interval="5m"
        layers={layers}
        onApi={setApi}
        onDrag={(e) => {
          if (e.price == null) return
          if (e.phase === 'start') setStart(e.price)
          else if (start != null) setDrawn({ a: start, b: e.price })
        }}
      />
      <p className="mt-1 text-[10px] text-amber-dim" data-fixture-api={api ? 'on' : 'off'}>
        {drawn ? `draft ${drawn.a.toFixed(1)} – ${drawn.b.toFixed(1)}` : lang === 'tr' ? 'sürükle: taslak bölge' : 'drag: draft zone'}
      </p>
    </>
  )
}

function P05() {
  const last = useLast('BTC', '15m')
  const layers: LayerData = last
    ? { bands: [], points: [], markers: [], verticals: [{ id: 'flag', timeSec: last.opens[last.opens.length - 4]! + 300, color: palette.accent }, { id: 'decision', timeSec: last.opens[last.opens.length - 2]! + 600, color: palette.chart.up, pointPrice: last.close }] }
    : { bands: [], points: [], verticals: [], markers: [] }
  return <TrainChart symbol="BTCUSDT" interval="15m" layers={layers} lines={last ? [{ id: 'entry', price: last.close, color: palette.chart.priceLine, title: 'ENTRY' }] : []} />
}

function P10() {
  const [data, setData] = useState<TwoLinesData | null>(null)
  useEffect(() => {
    // Fixture only: the product's P10 takes `onizleme.seri` from the server (first = 100, the server divides).
    void Promise.all([fetchKlines('BTC', '1d', 90), fetchKlines('ETH', '1d', 90)]).then(([a, b]) => {
      if (!a.ok || !b.ok) return
      const ca = a.data.candles.map(candleOf).filter((c) => c != null)
      const cb = b.data.candles.map(candleOf).filter((c) => c != null)
      const n = Math.min(ca.length, cb.length)
      const t = ca.slice(-n).map((c) => c.time * 1000)
      const norm = (cs: typeof ca) => cs.slice(-n).map((c) => (100 * c.close) / cs.slice(-n)[0]!.close)
      setData({ t, a: norm(ca), b: norm(cb), verticals: [15, 30, 90].filter((d) => d <= n).map((d) => ({ day: d, timeMs: t[n - d]! })) })
    })
  }, [])
  return data ? <TwoLines data={data} titleA="BTC" titleB="ETH" /> : <p className="text-[11px] text-amber-dim">…</p>
}

function Page() {
  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-3 p-3 md:grid md:grid-cols-2">
      <Card title={lang === 'tr' ? 'P01 · TP/SL çizgileri · 15DK' : 'P01 · TP/SL lines · 15M'}><P01 /></Card>
      <Card title={lang === 'tr' ? 'P03 · hacim + aralık bandı + ▲ · 15DK' : 'P03 · volume + range band + ▲ · 15M'}><P03 /></Card>
      <Card title={lang === 'tr' ? 'P04 · bölge bantları + nokta + ekran dışı etiket · 5DK' : 'P04 · zone bands + point + off-screen label · 5M'}><P04 /></Card>
      <Card title={lang === 'tr' ? 'P05 · dikey işaret/karar + nokta · 15DK' : 'P05 · flag/decision verticals + point · 15M'}><P05 /></Card>
      <Card title={lang === 'tr' ? 'IV yok · istek kurulmaz' : 'no IV · no request'}><TrainChart symbol="BTCUSDT" interval={null} /></Card>
      <Card title={lang === 'tr' ? 'P10 · iki çizgi (fikstür: sunucunun serisi yerine 1G mumlar)' : 'P10 · two lines (fixture: 1D candles in place of the server series)'}><P10 /></Card>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)

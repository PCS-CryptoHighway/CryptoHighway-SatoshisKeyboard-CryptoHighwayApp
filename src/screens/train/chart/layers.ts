// Train chart layers as lightweight-charts series primitives (Blok 572 W-B, KARAR: TRAIN-ESLIK-PLANI §5 K5 + DURUM).
// iOS draws these in a SwiftUI overlay and asks the WebView for every coordinate (Brif 545 K1: bridge calls per tick);
// here each layer draws inside the chart's own canvas pass with the series' own scale, in the same frame as the candles.
// Layers hold no rule: what to draw (prices, times, colours) is the caller's, taken from the server; where to draw it is
// the chart library's scale. The only arithmetic is the pure layer's (sunum.ts).
import type { CanvasRenderingTarget2D } from 'fancy-canvas'
import type { IChartApi, IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesApi, ISeriesPrimitive, SeriesAttachedParameter, Time } from 'lightweight-charts'
import { LINE_LABEL_HEIGHT, MARKER_PAD, POINT_DIAMETER, barCandles, box, clip, lastCandles, markerPrice, markerY, offscreen, verticalX } from './sunum'

// A fill between two prices (iOS SKTrainBandi). `lastCandles`: only over the last n candles (pilot P03 `i0`); `startSec`:
// from the server's bar time (I-P09a); neither: full width. Off screen → «label ↑/↓» at the edge (Brif 545).
export type Band = { id: string; top: number; bottom: number; color: string; opacity: number; label?: string | null; lastCandles?: number | null; startSec?: number | null }
// A filled circle at a candle open and a price (iOS SKTrainNoktasi; P04 touch point).
export type Point = { id: string; timeSec: number; price: number; color: string }
// A dashed time line, optionally with a point at a price (iOS SKTrainDikeyi; P05 flag and decision moments).
export type Vertical = { id: string; timeSec: number; color: string; pointPrice?: number | null }
// ▲/▼ at the wick tip of the event candle (iOS SKTrainIsareti; P03 break candle).
export type Marker = { id: string; timeSec: number; up: boolean; color: string }

export type LayerData = { bands: readonly Band[]; points: readonly Point[]; verticals: readonly Vertical[]; markers: readonly Marker[] }
export const EMPTY_LAYERS: LayerData = { bands: [], points: [], verticals: [], markers: [] }

type Ctx = { chart: IChartApi; series: ISeriesApi<'Candlestick' | 'Line', Time>; requestUpdate: () => void }

export type LayerSources = {
  // Candle open times (s) and wick tips, newest last: the band start and the marker tip read them (no arithmetic).
  candles: () => readonly { time: number; high: number; low: number }[]
  intervalSec: () => number
  // Price-line prices: a marker steps out of their labels (Denetim K3).
  linePrices: () => readonly number[]
  font: () => string
}

class LayerRenderer implements IPrimitivePaneRenderer {
  constructor(private readonly draw_: (target: CanvasRenderingTarget2D) => void) {}
  draw(target: CanvasRenderingTarget2D): void {
    this.draw_(target)
  }
}

class LayerView implements IPrimitivePaneView {
  constructor(private readonly draw_: (target: CanvasRenderingTarget2D) => void, private readonly order: 'top' | 'normal' | 'bottom') {}
  zOrder(): 'top' | 'normal' | 'bottom' {
    return this.order
  }
  renderer(): IPrimitivePaneRenderer {
    return new LayerRenderer(this.draw_)
  }
}

// One primitive carries all four layers: bands and points under the candles' pass sit on `normal`, verticals and markers on `top`
// (iOS: bands over the candles but under the OFFLINE veil; the WebView could not paint behind the candles, the canvas can).
export class TrainLayers implements ISeriesPrimitive<Time> {
  private ctx: Ctx | null = null
  private data: LayerData = EMPTY_LAYERS
  private readonly views: IPrimitivePaneView[]

  constructor(private readonly sources: LayerSources) {
    this.views = [new LayerView((t) => this.drawFills(t), 'normal'), new LayerView((t) => this.drawTopLayer(t), 'top')]
  }

  attached(p: SeriesAttachedParameter<Time>): void {
    this.ctx = { chart: p.chart, series: p.series as Ctx['series'], requestUpdate: p.requestUpdate }
  }
  detached(): void {
    this.ctx = null
  }
  paneViews(): readonly IPrimitivePaneView[] {
    return this.views
  }

  set(data: LayerData): void {
    this.data = data
    this.ctx?.requestUpdate()
  }

  // Price → y on the series' own scale; null when the series has no scale yet.
  y(price: number): number | null {
    const y = this.ctx?.series.priceToCoordinate(price)
    return y == null ? null : (y as number)
  }
  // Candle open (s) → x; null when the time is not on the scale.
  x(openSec: number): number | null {
    const x = this.ctx?.chart.timeScale().timeToCoordinate(openSec as Time)
    return x == null ? null : (x as number)
  }
  // y → price (P04 drag-to-draw, iOS SKGrafikCevirici.fiyat); null outside the price area.
  priceAt(y: number): number | null {
    const p = this.ctx?.series.coordinateToPrice(y)
    return p == null ? null : (p as number)
  }

  private drawFills(target: CanvasRenderingTarget2D): void {
    const { bands, points } = this.data
    if (bands.length === 0 && points.length === 0) return
    target.useMediaCoordinateSpace(({ context: c, mediaSize }) => {
      const height = mediaSize.height
      const width = mediaSize.width
      const opens = this.sources.candles().map((m) => m.time)
      for (const b of bands) {
        const y1 = this.y(b.top)
        const y2 = this.y(b.bottom)
        if (y1 == null || y2 == null) continue
        const k = box(y1, y2)
        const cut = clip(k, height)
        if (cut) {
          // The fill starts at the midpoint between the first filled candle and the one before it (pilot `i0*cw`).
          const m = b.startSec != null ? barCandles(b.startSec, opens) : b.lastCandles != null ? lastCandles(b.lastCandles, opens) : null
          let xStart = 0
          if (m && m.previous != null) {
            const xa = this.x(m.first)
            const xb = this.x(m.previous)
            if (xa != null && xb != null) xStart = Math.max(0, (xa + xb) / 2)
          }
          c.globalAlpha = b.opacity
          c.fillStyle = b.color
          c.fillRect(xStart, cut.y, Math.max(0, width - xStart), cut.height)
          c.globalAlpha = 1
        } else if (b.label) {
          const side = offscreen(k, height)
          if (!side) continue
          c.font = this.sources.font()
          c.fillStyle = b.color
          c.textBaseline = side === 'above' ? 'top' : 'bottom'
          c.fillText(`${b.label} ${side === 'above' ? '↑' : '↓'}`, 4, side === 'above' ? 4 : height - 4)
        }
      }
      for (const p of points) {
        const x = this.x(p.timeSec)
        const y = this.y(p.price)
        if (x == null || y == null || y < 0 || y > height) continue
        c.fillStyle = p.color
        c.beginPath()
        c.arc(x, y, POINT_DIAMETER / 2, 0, Math.PI * 2)
        c.fill()
      }
    })
  }

  private drawTopLayer(target: CanvasRenderingTarget2D): void {
    const { verticals, markers } = this.data
    if (verticals.length === 0 && markers.length === 0) return
    target.useMediaCoordinateSpace(({ context: c, mediaSize }) => {
      const height = mediaSize.height
      const width = mediaSize.width
      const interval = this.sources.intervalSec()
      for (const v of verticals) {
        const x = verticalX(v.timeSec, interval, (o) => this.x(o))
        if (x == null || x < 0 || x > width) continue
        c.strokeStyle = v.color
        c.lineWidth = 1
        c.setLineDash([3, 3])
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x, height)
        c.stroke()
        c.setLineDash([])
        if (v.pointPrice != null) {
          const y = this.y(v.pointPrice)
          if (y != null && y >= 0 && y <= height) {
            c.fillStyle = v.color
            c.beginPath()
            c.arc(x, y, POINT_DIAMETER / 2, 0, Math.PI * 2)
            c.fill()
          }
        }
      }
      if (markers.length) {
        const candles = this.sources.candles()
        const lineYs = this.sources
          .linePrices()
          .map((p) => this.y(p))
          .filter((y): y is number => y != null)
        c.font = this.sources.font()
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        for (const m of markers) {
          const price = markerPrice(m.timeSec, m.up, candles)
          const x = this.x(m.timeSec)
          if (price == null || x == null) continue
          const tip = this.y(price)
          if (tip == null || tip < 0 || tip > height) continue
          c.fillStyle = m.color
          c.fillText(m.up ? '▲' : '▼', x, markerY(tip, m.up, MARKER_PAD, lineYs, LINE_LABEL_HEIGHT))
        }
        c.textAlign = 'start'
      }
    })
  }
}

// Train chart, the pure layer (iOS SKTrainGrafikSunum · SKTrainIsaretSunum · SKTrainSembolGecisi · SKTrainDikeyKatmani.olc,
// Blok 572 W-B). No DOM, no chart library: every rule the chart draws by lives here and runs in vitest against the same
// table iOS's `sk_train_grafik_544_guard` compiles with swiftc (tests/w-train-chart-572.test.ts reads that table from the
// iOS commit). The chart component only draws what these return; it computes nothing of its own (§3.11, KARAR 61).

export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number; closeTime: number }

// Pilot `_canli.js` / P03 `drawChart`: 39 closed candles + the forming one (iOS `SKTrainGrafigi.mumSayisi`).
export const CANDLE_COUNT = 40
// The live tick reaches the chart at most this often (iOS `SKFiyatGrafigi.tikAraligi`, the terminal's own throttle).
export const TICK_MS = 250
// OFFLINE: the last seen candles stay this visible (iOS `SKGrafikCanlilikKatmani.solukGorunurluk`, KARAR 97).
export const FADED_OPACITY = 0.6
// Marker glyph offset from the wick tip and the price-line label height it steps out of (iOS SKTrainIsaretKatmani.pay · etiketYuksekligi).
export const MARKER_PAD = 8
export const LINE_LABEL_HEIGHT = 18
// Point radius 3.5 (pilot amber r 3,5; iOS 7 pt circle).
export const POINT_DIAMETER = 7
// The price scale is logarithmic with the iOS margins (TradingChart `.mum`: top 0.1 · bottom 0.25; volume strip top 0.8).
export const PRICE_SCALE_MARGINS = { top: 0.1, bottom: 0.25 } as const
export const VOLUME_SCALE_MARGINS = { top: 0.8, bottom: 0 } as const

// The lesson's `IV` constant → the server's `/market/klines` interval. Only `<n><m|h|d|w>`; anything else (empty, a bare
// number, «1M» the month) → null and no request is made.
export function intervalSeconds(a: string): number | null {
  if (a.length < 2) return null
  const unit = a[a.length - 1]!
  const n = Number(a.slice(0, -1))
  if (!/^\d+$/.test(a.slice(0, -1)) || !Number.isInteger(n) || n <= 0) return null
  switch (unit) {
    case 'm':
      return n * 60
    case 'h':
      return n * 3600
    case 'd':
      return n * 86_400
    case 'w':
      return n * 604_800
    default:
      return null
  }
}

export function intervalOf(value: string | null | undefined): string | null {
  return value != null && intervalSeconds(value) != null ? value : null
}

// Server candle (ms) → chart candle (s). A candle that is not finite, has a negative volume, a non-positive low or a wick
// that does not cover the body is dropped: nothing is repaired on the client.
export function candleOf(k: { openTime: number; open: number; high: number; low: number; close: number; volume: number; closeTime: number }): Candle | null {
  const v = [k.openTime, k.open, k.high, k.low, k.close, k.volume, k.closeTime]
  if (!v.every(Number.isFinite)) return null
  if (k.volume < 0 || !(k.low > 0) || k.high < Math.max(k.open, k.close) || k.low > Math.min(k.open, k.close)) return null
  return { time: k.openTime / 1000, open: k.open, high: k.high, low: k.low, close: k.close, volume: k.volume, closeTime: k.closeTime / 1000 }
}

export type Tick = { kind: 'update'; candle: Candle } | { kind: 'new'; candle: Candle } | { kind: 'none' }

// A live price: inside the forming candle's interval it widens that candle (its volume stays the server's last reading);
// in the next interval it opens a new candle (volume 0 until the server's reading comes). No history, a stale tick or a
// broken price → nothing: the chart never invents a candle.
export function tick(last: Candle | null, price: number, nowSec: number, intervalSec: number): Tick {
  if (!last || !Number.isFinite(price) || !(price > 0) || !(intervalSec > 0) || nowSec < last.time) return { kind: 'none' }
  if (nowSec < last.time + intervalSec) {
    return { kind: 'update', candle: { ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price } }
  }
  const start = Math.floor(nowSec / intervalSec) * intervalSec
  return { kind: 'new', candle: { time: start, open: price, high: price, low: price, close: price, volume: 0, closeTime: start + intervalSec - 0.001 } }
}

// X169: a run chart read from the server's start moment (`startMs`, P06) is the window [startMs, startMs + n × interval).
// A live tick is written only while now is inside it: a run whose start is in the past (a fixture, a run long over) got
// today's price appended as a new candle at the right edge — a vertical drop from the run's last close. No `startMs`
// (the last-n chart, today's market by definition) → always open, the tick rule unchanged. A window that cannot be
// measured (not finite, no interval, no candles) → closed.
export function liveTickOpen(nowSec: number, startMs: number | null, n: number, intervalSec: number): boolean {
  if (startMs == null) return true
  if (!Number.isFinite(nowSec) || !Number.isFinite(startMs) || !(intervalSec > 0) || !(n > 0)) return false
  const from = startMs / 1000
  return nowSec >= from && nowSec < from + n * intervalSec
}

// X166 (iOS 578 X148 `SKTrainGrafikSunum.gecmisBirlestir` · RN 573 twin, pinned by tests/w-x166-train-grafik-578.test.ts):
// the re-read history meets what the chart already holds. The server's klines cache lives interval/2 (Server
// klines.service), so after a candle closes the answer can still end at the closed candle. Replacing the candles with it
// dropped the forming candle the live tick had opened; the next tick opened it again and asked again — 4 · 20 · 22 reads
// per 1m close and the candle gone for up to 24 s (karne/web/w-x166/olcum/once.json). Rule: local candles NEWER than the
// answer's last open (only a live tick can have opened them) are appended, window `n`. The answer's last candle was
// still forming when the cache was filled: it merges with the local candle of the same open — open the answer's, high the
// largest, low the smallest, close the LOCAL one, volume the larger, close time the answer's. An answer that is current
// (no newer local candle) is taken as is: the closed candle settles on the server's exact values.
export function mergeHistory(local: readonly Candle[], fresh: readonly Candle[], n: number): Candle[] {
  const last = fresh[fresh.length - 1]
  if (!last) return [...fresh]
  const extra = local.filter((c) => c.time > last.time)
  if (!extra.length) return [...fresh]
  const merged = fresh.slice()
  for (let i = local.length - 1; i >= 0; i--) {
    const y = local[i]!
    if (y.time !== last.time) continue
    merged[merged.length - 1] = { ...last, high: Math.max(last.high, y.high), low: Math.min(last.low, y.low), close: y.close, volume: Math.max(last.volume, y.volume) }
    break
  }
  merged.push(...extra)
  return merged.length > n ? merged.slice(merged.length - n) : merged
}

// A real observation whose moment is KNOWN (KARAR 97 «last seen»): price + ms.
export type Seen = { price: number; ts: number }

// X166 (iOS 578 X150 `sonGorulen` · RN 573): «last seen» is the newest real observation with a known moment. Two sources
// only: the live tick, and a candle of the SERVER'S ANSWER that had surely closed (close + closeTime). The answer's LAST
// candle is never a source: it was forming when the cache was filled, and once the boundary passes its closeTime looks
// past while its close is still the cache moment's price. Of the rest, the latest with closeTime ≤ now. The newer of the
// two wins; equal moment → the tick. Neither → null. (The old `Math.min(closeTime, now)` stamped the forming candle «now».)
export function lastSeen(tick: Seen | null, reply: readonly Candle[], nowMs: number): Seen | null {
  let candle: Seen | null = null
  for (let i = reply.length - 2; i >= 0; i--) {
    if (reply[i]!.closeTime * 1000 <= nowMs) {
      candle = { price: reply[i]!.close, ts: reply[i]!.closeTime * 1000 }
      break
    }
  }
  if (!candle) return tick
  if (!tick) return candle
  return tick.ts >= candle.ts ? tick : candle
}

// The «last seen» record is one-way (iOS `SKGrafikSonNokta.yaz`): an older observation never replaces a newer one;
// an equal moment takes the new one (the tick read after the answer).
export function recordSeen(prev: Seen | null, next: Seen | null): Seen | null {
  if (!next) return prev
  if (prev && next.ts < prev.ts) return prev
  return next
}

export type Box = { y: number; height: number }

// Two edge coordinates → top y + height (either order; at least 1 px).
export const box = (y1: number, y2: number): Box => ({ y: Math.min(y1, y2), height: Math.max(1, Math.abs(y1 - y2)) })

// Clipped to the drawing area; wholly outside → null (no band).
export function clip(b: Box, height: number): Box | null {
  const top = Math.max(0, b.y)
  const bottom = Math.min(height, b.y + b.height)
  if (!(height > 0) || !(bottom > top)) return null
  return { y: top, height: bottom - top }
}

// Brif 545: the band is wholly out of the drawing area, and on which side (pilot `up=bot<pad` · `dn=top>H-pad`).
export function offscreen(b: Box, height: number): 'above' | 'below' | null {
  if (!(height > 0)) return null
  if (b.y + b.height <= 0) return 'above'
  if (b.y >= height) return 'below'
  return null
}

// On a logarithmic price axis y is linear in ln(price): the y of any price from two measured ends.
export function logBetween(p: number, lo: number, yLo: number, hi: number, yHi: number): number | null {
  if (!Number.isFinite(p) || !(p > 0) || !(lo > 0) || !(hi > 0) || !Number.isFinite(yLo) || !Number.isFinite(yHi)) return null
  if (hi === lo) return p === lo ? yLo : null
  return yLo + ((Math.log(p) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * (yHi - yLo)
}

// The faded colour: the data colour pulled towards the background by the faded opacity (iOS SKGrafikCanlilikKatmani.solukRenk,
// TemaYonetici.karisim). `#rrggbb` in, `#rrggbb` out; a colour that is not a 6-digit hex comes back unchanged.
export function mix(background: string, color: string, visible: number): string {
  const hex = (s: string) => (/^#[0-9a-f]{6}$/i.test(s) ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) : null)
  const bg = hex(background)
  const fg = hex(color)
  if (!bg || !fg) return color
  const t = Math.min(1, Math.max(0, visible))
  return '#' + fg.map((c, i) => Math.round(bg[i]! * (1 - t) + c * t).toString(16).padStart(2, '0')).join('')
}

// Candle colours: rising = data, falling = loss; OFFLINE both faded (KARAR 97).
export const candleColors = (offline: boolean, data: string, loss: string, faded: string): { up: string; down: string } =>
  offline ? { up: faded, down: faded } : { up: data, down: loss }

// ▲/▼ event marker: the wick tip of the candle that opens at `time` (up → high, down → low); no such candle → no marker.
export function markerPrice(time: number, up: boolean, candles: readonly { time: number; high: number; low: number }[]): number | null {
  const c = candles.find((m) => m.time === time)
  return c ? (up ? c.high : c.low) : null
}

// Pilot P03-T014:596 `i0 = nClosed − N`: the first of the last `n` candles and the one before it (open times). Too few
// candles → null (the fill stays full width); no previous candle → the fill starts at the left edge.
export function lastCandles(n: number, opens: readonly number[]): { first: number; previous: number | null } | null {
  if (!(n > 0) || opens.length < n) return null
  const i = opens.length - n
  return { first: opens[i]!, previous: i > 0 ? opens[i - 1]! : null }
}

// I-P09a (O6): the candle carrying the server's bar time and the one before it, found by equality (no arithmetic). Not
// among the visible candles → null (full width).
export function barCandles(bar: number, opens: readonly number[]): { first: number; previous: number | null } | null {
  const i = opens.indexOf(bar)
  if (i < 0) return null
  return { first: opens[i]!, previous: i > 0 ? opens[i - 1]! : null }
}

// Denetim K3: the marker's y is `pad` beyond the wick tip; when it lands on a price line's label (height `label`,
// centred on the line) it steps outside the label (▲ up, ▼ down). Lines are scanned in order, the escape re-tested.
export function markerY(tip: number, up: boolean, pad: number, lines: readonly number[], label: number): number {
  let y = up ? tip - pad : tip + pad
  const half = label / 2 + pad / 2
  for (let i = 0; i < lines.length; i++) {
    const c = lines.find((l) => Math.abs(l - y) < half)
    if (c == null) break
    y = up ? c - half : c + half
  }
  return y
}

// Brif 549 d5: the candles handed to the chart: none unless the loaded key («symbol|interval») is the current one, so a
// symbol change never draws the old symbol's candles under the new name.
export const candlesForKey = <T>(candles: readonly T[], loadedKey: string, key: string): readonly T[] => (loadedKey === key ? candles : [])

// A vertical line's x (iOS SKTrainDikeyKatmani.olc): the chart places only candle opens, so the moment sits on its
// candle's open and the fraction inside the candle interpolates towards the next candle's x (pilot `xAt`).
export function verticalX(timeSec: number, intervalSec: number, xOf: (openSec: number) => number | null): number | null {
  if (!(intervalSec > 0)) return null
  const open = Math.floor(timeSec / intervalSec) * intervalSec
  const xOpen = xOf(open)
  if (xOpen == null) return null
  const fraction = (timeSec - open) / intervalSec
  const xNext = xOf(open + intervalSec)
  return xNext == null ? xOpen : xOpen + (xNext - xOpen) * fraction
}

// Two-line mode (P10): time → x over the first..last bar, value → y over the two series' shared min..max with a 4 % pad.
// A form, not a computation: the values come normalised from the server (first = 100).
export type TwoLineScale = { t0: number; t1: number; v0: number; v1: number; width: number; height: number }
export function twoLineScale(t: readonly number[], a: readonly number[], b: readonly number[], width: number, height: number): TwoLineScale | null {
  if (t.length < 2 || a.length !== t.length || b.length !== t.length || !(width > 0) || !(height > 0)) return null
  const t0 = t[0]!
  const t1 = t[t.length - 1]!
  if (!(t1 > t0)) return null
  const all = [...a, ...b]
  const mn = Math.min(...all)
  const mx = Math.max(...all)
  if (!Number.isFinite(mn) || !Number.isFinite(mx)) return null
  const pad = Math.max((mx - mn) * 0.04, 0.5)
  return { t0, t1, v0: mn - pad, v1: mx + pad, width, height }
}
export const twoLineX = (s: TwoLineScale, t: number) => (s.width * (t - s.t0)) / (s.t1 - s.t0)
export const twoLineY = (s: TwoLineScale, v: number) => s.height - (s.height * (v - s.v0)) / (s.v1 - s.v0)

// The load-retry outcome (iOS IstekGeriCekilme.Sonuc) and the wait before the next try while the chart is on screen.
export type LoadOutcome = 'full' | 'empty' | 'error' | 'limited' | 'permanent'
export function retryAfterMs(outcome: LoadOutcome, failures: number): number | null {
  switch (outcome) {
    case 'full':
    case 'permanent':
      return null
    case 'empty':
      return 10_000
    case 'limited':
      return 30_000
    case 'error':
      return Math.min(30_000, 2_000 * 2 ** Math.min(failures, 4))
  }
}

/** X212 (iOS sk-x208 TradingChart, X212): something is drawn for another key → the series is cleared at once. */
export const clearsOnKey = (loadedKey: string, key: string, drawn: number) => drawn > 0 && loadedKey !== key

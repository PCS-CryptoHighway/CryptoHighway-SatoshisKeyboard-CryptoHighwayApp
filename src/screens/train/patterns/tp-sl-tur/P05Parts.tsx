import { useEffect, useRef, useState } from 'react'
import { fmtMultiplier, fmtNumber, fmtPercent } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../../i18n'
import { fetchKlines } from '../../../../api/sk'
import { coinOf } from '../../../../api/priceFeed'
import type { Round } from '../../../../api/train'
import type { TpSlGorunurDurum } from '../../../../api/train-sozlesme'
import { palette } from '../../../../theme/palette'
import { intervalSeconds } from '../../chart/sunum'
import { elapsed } from '../../ledger/sunum'
import { Badge, Card, Line, Row, fmtLeft, intervalLabel, lang, pnlOf, usdOf } from '../../parts'
import type { PatternScorecardProps } from '../../scorecard/byPattern'
import { Gauge } from '../../widgets/Gauge'
import { NoLivePrice } from './P01Parts'
import { moneyClass, moneyDir } from './yon'

// TRAIN · P05's visual core — the web twin of iOS `SKP05Parcalari.swift` (R3 I4 · Brif 546; pilot P05-T030):
//  · the meters (5.1, :16-23 · :548-552): three symbols, the gauge. The ratio is the SERVER's (`SeferDto.p05Olcer.oran` =
//    hareketAtr ÷ TH); the bar is the pilot's scale (ratio ÷ 1.5; the threshold mark at 66.7 %), gold at the threshold. The
//    value is the last CLOSED 15m candle's (Server 542 K2) → «LAST CLOSE», no live motion. `p05Olcer` null = OFFLINE.
//  · the move trail (5.4, :27-37 · :516-527): START gold · FLAG muted · NOW data 3 px · fill data 45 %. The points are the
//    server's prices (`gorunurDurum.iz` + `canli.fiyat`); the place is the pilot's linear layout (× 1.12 room), never a
//    number on screen. The ATR labels only the server's (`simdiGirersen.stopIsaretteAtr` · `stopATR`).
//  · the K4 static trail (5.9, :637-644): a closed round's `sonuc.pct` / `flagPct` → START · FLAG · YOU n % · PEAK.
//  · the round replay (5.7, :500-510 · :636 · :656): 140 px, the klines read (`fetchKlines`, interval IV, start = the origin candle − 4)
//    up to the exit, START / IN / TP / PASS lines, the flag and decision verticals, the exit point. One chart engine per
//    screen (the lesson chart above): the replay is drawn as SVG (iOS: native Canvas beside the one WKWebView).
//  · the badge (5.2, :535-541) and the locked key's words (5.6, :558-573): the pure table.
// No money is computed (§3.11 · KARAR 61 · KARAR 146): a server ratio placed on a bar, a price placed on a line, a time.

// ── the pure presenter (iOS SKP05Sunum, P05-SAF:BAS…SON; pinned to the iOS 546 guard's own table) ──────────────────────

export type P05Role = 'veri' | 'amber' | 'soluk' | 'zarar' | 'metin'
export type Phase = 'isaret' | 'pozisyon' | 'birak'
export const phaseOf = (raw: string | null | undefined): Phase | null => (raw === 'isaret' || raw === 'pozisyon' || raw === 'birak' ? raw : null)

/** The pilot's `w = r / (TH * 1.5)`: the server's ratio on the bar's scale of one and a half thresholds; the threshold (ratio 1) at 66.7 %. */
export const METER_CEILING = 1.5
export const THRESHOLD_MARK = 1 / METER_CEILING
export type Meter = { symbol: string; fill: number | null; role: P05Role; moveAtr: number | null; top: boolean }
export type MeterRow = { symbol: string; moveAtr: number; ratio: number; atThreshold: boolean; top: boolean }
/** The meters in the lesson's `SYMS` order; rows null (OFFLINE) or a symbol missing → an empty row. */
export function meters(symbols: readonly string[], rows: readonly MeterRow[] | null): Meter[] {
  return symbols.map((s) => {
    const r = rows?.find((x) => x.symbol === s)
    if (!r || !Number.isFinite(r.ratio) || !Number.isFinite(r.moveAtr)) return { symbol: s, fill: null, role: 'veri', moveAtr: null, top: false }
    return { symbol: s, fill: Math.min(1, Math.max(0, r.ratio / METER_CEILING)), role: r.atThreshold ? 'amber' : 'veri', moveAtr: r.moveAtr, top: r.top }
  })
}

export type P05Badge = { kind: 'yok' } | { kind: 'cevrimdisi' } | { kind: 'sakin' } | { kind: 'hareket'; long: boolean; symbol: string } | { kind: 'islemde' } | { kind: 'birakildi' }
export const badgeRole = (b: P05Badge): P05Role => (b.kind === 'cevrimdisi' || b.kind === 'hareket' ? 'amber' : b.kind === 'islemde' ? 'veri' : 'soluk')
/** OFFLINE: waiting → the server's meter is null · a running round → its live state is null (no fresh price). */
export const offlineOf = (phase: Phase | null, meterPresent: boolean, livePresent: boolean) => (phase == null ? !meterPresent : !livePresent)
/** The pilot's `renderF2` badge: OFFLINE first; no round → CALM; flag → MOVE ▲ SYMBOL; position → IN TRADE; let go → LET GO. */
export function p05Badge(campaignOpen: boolean, phase: Phase | null, offline: boolean, long: boolean, symbol: string): P05Badge {
  if (!campaignOpen) return { kind: 'yok' }
  if (offline) return { kind: 'cevrimdisi' }
  switch (phase) {
    case null:
      return { kind: 'sakin' }
    case 'isaret':
      return { kind: 'hareket', long, symbol }
    case 'pozisyon':
      return { kind: 'islemde' }
    case 'birak':
      return { kind: 'birakildi' }
  }
}

export type P05Key = { kind: 'karar' } | { kind: 'cevrimdisi' } | { kind: 'hareketBekleniyor' } | { kind: 'bitis'; ms: number | null } | { kind: 'geriGosterim'; ms: number | null }
/** The pilot's `kilitHTML` + `renderF2` key: OFFLINE locks in every phase («OFFLINE · PAUSED»). */
export function p05Key(campaignOpen: boolean, phase: Phase | null, offline: boolean, endMs: number | null): P05Key | null {
  if (!campaignOpen) return null
  if (offline) return { kind: 'cevrimdisi' }
  switch (phase) {
    case null:
      return { kind: 'hareketBekleniyor' }
    case 'isaret':
      return { kind: 'karar' }
    case 'pozisyon':
      return { kind: 'bitis', ms: endMs }
    case 'birak':
      return { kind: 'geriGosterim', ms: endMs }
  }
}

export type TrailMarkKind = 'bas' | 'isaret' | 'simdi' | 'sen' | 'zirve'
export type TrailLabel = { kind: 'yok' } | { kind: 'atr'; value: number } | { kind: 'yuzde'; value: number }
export type TrailMark = { kind: TrailMarkKind; place: number; label: TrailLabel }
export const markRole = (k: TrailMarkKind): P05Role => (k === 'bas' ? 'amber' : k === 'isaret' ? 'soluk' : 'veri')
export type MoveTrailData = { fill: number | null; marks: TrailMark[] }
/** The pilot's `izHTML` right room (`top × 1.12`). */
export const TRAIL_ROOM = 1.12
/** The live trail: START (0) · FLAG · YOU when decided, else NOW. Place = distance from the start ÷ the farthest × 1.12. The
 *  scale is pinned to the move's TOP (pilot `bestSoFar`, audit 546 D1): the server's `enIyiP`, else the live price. */
export function liveTrail(o: { long: boolean; origin: number; flagP: number; now: number | null; decP: number | null; bestP?: number | null; flagAtr: number | null; nowAtr: number | null }): MoveTrailData | null {
  const y = o.long ? 1 : -1
  const fl = y * (o.flagP - o.origin)
  const now = o.now == null ? null : y * (o.now - o.origin)
  const dec = o.decP == null ? null : y * (o.decP - o.origin)
  const top = o.bestP == null ? null : y * (o.bestP - o.origin)
  const ceil = Math.max(fl, top ?? now ?? 0, now ?? 0, dec ?? 0) * TRAIL_ROOM
  if (!Number.isFinite(ceil) || !(ceil > 0)) return null
  const x = (v: number) => Math.min(1, Math.max(0, v / ceil))
  const marks: TrailMark[] = [
    { kind: 'bas', place: 0, label: { kind: 'yok' } },
    { kind: 'isaret', place: x(fl), label: o.flagAtr == null ? { kind: 'yok' } : { kind: 'atr', value: o.flagAtr } },
  ]
  if (dec != null) marks.push({ kind: 'sen', place: x(dec), label: { kind: 'yok' } })
  else if (now != null) marks.push({ kind: 'simdi', place: x(now), label: o.nowAtr == null ? { kind: 'yok' } : { kind: 'atr', value: o.nowAtr } })
  return { fill: now == null ? null : x(now), marks }
}
/** K4 static trail: the server's `pct` (where in the move) · `flagPct`; the peak at 100 %. No `pct` → no trail. */
// The server's percent → its 0…1 place on the trail (a unit, never money; iOS statikIz `pct / 100`).
const share = (percent: number) => percent / 100
export function staticTrail(pct: number | null, flagPct: number | null): MoveTrailData | null {
  if (pct == null || !Number.isFinite(pct)) return null
  const p = Math.min(100, Math.max(0, pct))
  const marks: TrailMark[] = [{ kind: 'bas', place: 0, label: { kind: 'yok' } }]
  if (flagPct != null && Number.isFinite(flagPct)) marks.push({ kind: 'isaret', place: Math.min(1, Math.max(0, share(flagPct))), label: { kind: 'yok' } })
  marks.push({ kind: 'sen', place: share(p), label: { kind: 'yuzde', value: p } }, { kind: 'zirve', place: 1, label: { kind: 'yok' } })
  return { fill: share(p), marks }
}

/** The pilot: 4 candles before the move's start; the Server's klines limit ceiling (`KLINE_LIMIT_UST`). */
export const REPLAY_LEAD = 4
export const KLINE_CAP = 1000
/** startTime = the start candle's open − 4 candles, capped at the last CLOSED candle's open (Server 541 K5: past it Binance
 *  answers `[]` → 503); limit = from there to the candle that holds the exit. */
export function replayRequest(originT: number, exitT: number, intervalMs: number, nowMs: number): { startMs: number; limit: number } | null {
  if (!(intervalMs > 0) || !Number.isFinite(originT) || !Number.isFinite(exitT) || !Number.isFinite(nowMs) || exitT < originT) return null
  const start = Math.floor(originT / intervalMs) * intervalMs - REPLAY_LEAD * intervalMs
  const lastClosed = Math.floor(nowMs / intervalMs) * intervalMs - intervalMs
  const s = Math.max(0, Math.min(start, lastClosed))
  const n = Math.floor((exitT - s) / intervalMs) + 1
  return { startMs: s, limit: Math.min(KLINE_CAP, Math.max(1, n)) }
}
/** A candle opened after the exit is not in the replay (the pilot «up to the close»). */
export const replayCandle = (openMs: number, exitT: number) => openMs <= exitT
export type ReplayNote = 'mumYok' | 'sinirli' | 'istekReddi' | 'ulasilamadi'
/** 503 (KLINES_OFFLINE) or an empty list: «no candles yet». 429: too many. Another 4xx: the server refused. 5xx · network: unreachable. */
export function replayNote(empty: boolean, status: number | null): ReplayNote | null {
  if (status != null) {
    if (status === 503) return 'mumYok'
    if (status === 429) return 'sinirli'
    return status >= 400 && status <= 499 ? 'istekReddi' : 'ulasilamadi'
  }
  return empty ? 'mumYok' : null
}
export type ReplayTitle = 'bas' | 'giris' | 'tp' | 'birak'
export type ReplayLine = { title: ReplayTitle; price: number; role: P05Role; style: 0 | 1 | 2 }
/** START in every mode (muted dashed: gold dashed is TP's role) · enter → IN + TP · pass → PASS. 0 solid · 1 dashed · 2 dotted. */
export function replayLines(mode: string, origin: number, decP: number | null, tp: number | null): ReplayLine[] {
  const c: ReplayLine[] = [{ title: 'bas', price: origin, role: 'soluk', style: 1 }]
  if (mode === 'enter') {
    if (decP != null) c.push({ title: 'giris', price: decP, role: 'veri', style: 0 })
    if (tp != null) c.push({ title: 'tp', price: tp, role: 'amber', style: 1 })
  } else if (mode === 'pass' && decP != null) c.push({ title: 'birak', price: decP, role: 'soluk', style: 2 })
  return c
}
/** The exit point: entered with net < 0 → loss; otherwise data (gain is cyan in SK). */
// X198 (iOS SKP05Sunum.cikisRolu(mode:netYon:)): the exit dot's colour from the PRINTED net's direction (`moneyDir`, at the
// cent): entered −1 → zarar · 0 («$0.00») → soluk · +1 → veri; not entered, or no net → veri.
const EXIT_BY_DIR = ['zarar', 'soluk', 'veri'] as const
export const exitRole = (mode: string, netDir: number | null): P05Role => (mode !== 'enter' || netDir == null ? 'veri' : EXIT_BY_DIR[Math.sign(netDir) + 1]!)
/** The pilot's `xAt`: a time's place in candle units (0…n). No candles → null; before the first 0, after the last n. */
export function candlePlace(t: number, opens: readonly number[], intervalMs: number): number | null {
  if (!opens.length || !(intervalMs > 0)) return null
  const i = opens.findIndex((o) => t >= o && t < o + intervalMs)
  if (i >= 0) return i + (t - opens[i]!) / intervalMs
  return t < opens[0]! ? 0 : opens.length
}

// ── views ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The role → class / colour tables (plan §0.3; iOS SKP05Sunum.Rol → Color), written out so the CSS build sees them.
const BG: Readonly<Record<P05Role, string>> = { veri: 'bg-data', amber: 'bg-gold', soluk: 'bg-amber-dim', zarar: 'bg-ember', metin: 'bg-fg' }
const PAINT: Readonly<Record<P05Role, string>> = { veri: palette.data, amber: palette.gold, soluk: palette.accentDim, zarar: palette.ember, metin: palette.fg }
const BADGE_TONE: Readonly<Record<P05Role, 'amber' | 'up' | 'dim' | 'loss'>> = { veri: 'up', amber: 'amber', soluk: 'dim', zarar: 'loss', metin: 'dim' }

/** 5.2 · the badge (pilot `renderF2`): its words from the catalog; OFFLINE and MOVE carry the dot. */
export function P05BadgeView({ badge: b }: { badge: P05Badge }) {
  const { t } = useTranslation('train')
  if (b.kind === 'yok') return null
  const word =
    b.kind === 'cevrimdisi' ? t('terminalScreen:feed.offline')
    : b.kind === 'sakin' ? t('p05.rozet.sakin')
    : b.kind === 'hareket' ? `${t('p05.rozet.hareket')} ${b.long ? '▲' : '▼'} ${coinOf(b.symbol) ?? b.symbol}`
    : b.kind === 'islemde' ? t('p05.rozet.islemde')
    : t('p05.rozet.birakildi')
  return (
    <Badge tone={BADGE_TONE[badgeRole(b)]} dot={b.kind === 'cevrimdisi' || b.kind === 'hareket'}>
      {word}
    </Badge>
  )
}

const LOCKED = 'flex min-h-11 w-full items-center justify-center rounded-md border border-line px-3 text-xs font-bold tabular-nums tracking-[0.2em]'
/** 5.6 · the locked key (pilot `<button class="tus" disabled>`): its words; the countdown from the server's moment. */
export function P05LockedKey({ state }: { state: P05Key }) {
  const { t } = useTranslation('train')
  const timed = state.kind === 'bitis' || state.kind === 'geriGosterim' ? state.ms : null
  // Device clock on purpose (issue 507): iOS SKP05KilitliTus counts the locked key on `an.date` (SKP05Parcalari:379-384), not SKTrainZaman; display only — the server locks the key.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (timed == null) return
    // Device clock (issue 507): the same locked-key countdown as above (iOS an.date).
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [timed])
  if (state.kind === 'karar') return null
  const left = timed == null ? null : timed - now
  const word =
    state.kind === 'cevrimdisi' ? t('p05.tus.offline')
    : state.kind === 'hareketBekleniyor' ? t('p05.tus.bekleniyor')
    : t(state.kind === 'bitis' ? 'p05.tus.bitis' : 'p05.tus.geriGosterim', { p1: left == null ? '—' : fmtLeft(left) })
  return (
    <button type="button" disabled className={`${LOCKED} ${left != null && left > 0 ? 'text-amber' : 'text-amber-dim'}`} data-p05-key={state.kind}>
      <span className="truncate">{word}</span>
    </button>
  )
}

/** 5.1 · the meters: «MOST MOVING · 15M» · «LAST CLOSE»; symbol · gauge (threshold mark) · the server's ATR move (1 digit). */
export function P05Meters({ meters: rows, interval }: { meters: readonly Meter[]; interval: string | null }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1.5" data-p05-meters>
      <div className="flex items-center gap-2 text-[10px] tracking-[0.15em] text-amber-dim">
        <span className="truncate">{t('p05.enHareketli', { p1: interval ? intervalLabel(interval) : '—' })}</span>
        <span className="flex-1" />
        {/* Server 542 K2: the last CLOSED candle (the server's flag sees the same) — not as if live. */}
        <span className="shrink-0">{t('p05.sonKapanis')}</span>
      </div>
      {rows.map((m) => (
        <div key={m.symbol} className="flex items-center gap-2" data-meter={m.symbol}>
          <span className={`w-[34px] shrink-0 truncate text-xs ${m.top ? 'text-fg' : 'text-amber-dim'}`}>{coinOf(m.symbol) ?? m.symbol}</span>
          <div className="min-w-0 flex-1">
            <Gauge ratio={m.fill} role={m.role === 'amber' ? 'amber' : 'veri'} size="orta" mark={THRESHOLD_MARK} />
          </div>
          <span className={`w-12 shrink-0 text-right text-xs tabular-nums ${m.top ? 'text-fg' : 'text-amber-dim'}`}>{m.moveAtr == null ? '—' : fmtMultiplier(m.moveAtr, lang(), { min: 1, max: 1 })}</span>
        </div>
      ))}
    </div>
  )
}

/** 5.4 · 5.9 · the move trail (pilot `.iz` 46 px: the track 4 px at 18, a mark 16 px at 12). Labels muted (the label role);
 *  the trail's colour is in the mark. START left, the last mark (NOW past 80 % / PEAK) right, the others centred. */
export function MoveTrail({ trail }: { trail: MoveTrailData }) {
  const { t } = useTranslation('train')
  const name: Record<TrailMarkKind, string> = { bas: t('p05.iz.bas'), isaret: t('p05.iz.isaret'), simdi: t('p05.iz.simdi'), sen: t('trainScreen:you'), zirve: t('p05.iz.zirve') }
  const labelText = (l: TrailLabel) => (l.kind === 'atr' ? ` ${fmtMultiplier(l.value, lang(), { min: 1, max: 1 })}` : l.kind === 'yuzde' ? ` ${fmtPercent(l.value, lang())}` : '')
  return (
    <div className="relative mx-1 h-[46px]" data-p05-trail>
      <div className="absolute inset-x-0 top-[18px] h-1 rounded-full border border-line bg-line/40" />
      {trail.fill != null && <div className="absolute left-0 top-[18px] h-1 rounded-full bg-data/45" style={{ width: `calc(100% * ${trail.fill})` }} />}
      {trail.marks.map((m, i) => {
        const w = m.kind === 'simdi' || m.kind === 'sen' ? 3 : 2
        const align = m.kind === 'bas' ? 'translate-x-0' : m.kind === 'zirve' || (m.kind === 'simdi' && m.place > 0.8) ? '-translate-x-full' : '-translate-x-1/2'
        return (
          <div key={i} className="absolute inset-y-0" style={{ left: `calc(100% * ${m.place})` }} data-mark={m.kind}>
            <span className={`absolute top-3 h-4 ${BG[markRole(m.kind)]}`} style={{ width: w, marginLeft: -w / 2 }} />
            <span className={`absolute whitespace-nowrap text-[10px] tabular-nums tracking-[0.15em] text-amber-dim ${align} ${m.kind === 'isaret' ? '-top-0.5' : 'top-[30px]'}`}>
              {name[m.kind]}
              {labelText(m.label)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** P05 ENTRY DELAY — if you entered now (the server's `p05Kaydi` measure); none → OFFLINE (iOS SKTrainGirisGecikmesiSatirlari). */
type NowEntry = NonNullable<NonNullable<TpSlGorunurDurum['canli']>['simdiGirersen']>
export function EntryDelayRows({ now: s }: { now: NowEntry | null }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-p05-delay>
      <div className="flex items-center gap-2">
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p05.gecikme')}</span>
        <span className="flex-1" />
        {s && <span className={`shrink-0 text-xs tabular-nums ${s.chase ? 'text-gold' : 'text-fg'}`}>{elapsed(s.delayS)}</span>}
      </div>
      {s ? (
        <>
          <Row label={t('p05.stopIsarette')} value={`${fmtMultiplier(s.stopIsaretteAtr, lang())} ATR`} />
          <Row label={t('p05.stopSimdi')} value={`${fmtMultiplier(s.stopATR, lang())} ATR`} valueClass={s.chase ? 'text-gold' : 'text-fg'} />
          <Row label={t('p05.riskSimdi')} value={usdOf(s.riskP1x)} />
          <Row label={t('etiket.ucret', { p1: usdOf(s.ucretP1x) })} />
        </>
      ) : (
        <NoLivePrice />
      )}
    </div>
  )
}

// The replay's width (SVG drawn in px so its words do not stretch).
function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.clientWidth)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return w
}

type ReplayCandle = { openMs: number; open: number; high: number; low: number; close: number }
/** 5.7 · the replay chart (iOS SKP05TekrarGrafigi): up data · down loss (KARAR 142), the role lines with their titles (START /
 *  ENTRY left, TP / PASS right; a panel-coloured halo keeps a title readable over a candle), the flag vertical gold dashed · the decision vertical data dashed + point, the exit point. */
export function ReplayChart({ candles, intervalMs, lines, flagT, decT, decP, exitT, exitP, exit }: { candles: readonly ReplayCandle[]; intervalMs: number; lines: readonly ReplayLine[]; flagT: number | null; decT: number | null; decP: number | null; exitT: number | null; exitP: number | null; exit: P05Role }) {
  const { t } = useTranslation('train')
  const ref = useRef<HTMLDivElement>(null)
  const w = useWidth(ref)
  const H = 140
  const pad = 6
  const prices = [...candles.flatMap((c) => [c.high, c.low]), ...lines.map((l) => l.price), ...(exitP == null ? [] : [exitP])]
  let lo = Math.min(...prices)
  let hi = Math.max(...prices)
  if (hi - lo < Math.max(Math.abs(hi), 1e-9) * 1e-6) (hi += 1), (lo -= 1)
  const y = (p: number) => pad + ((H - 2 * pad) * (hi - p)) / (hi - lo)
  const step = w / Math.max(candles.length, 1)
  const opens = candles.map((c) => c.openMs)
  const x = (tm: number | null) => {
    const k = tm == null ? null : candlePlace(tm, opens, intervalMs)
    return k == null ? null : k * step
  }
  const title: Record<ReplayTitle, string> = { bas: t('p05.iz.bas'), giris: t('trainScreen:entry'), tp: t('trainScreen:tp'), birak: t('p05.birak') }
  const dash = (s: 0 | 1 | 2) => (s === 1 ? '4 3' : s === 2 ? '2 3' : undefined)
  const [xf, xd, xe] = [x(flagT), x(decT), x(exitT)]
  return (
    <div ref={ref} className="h-[140px] w-full" data-p05-replay-chart>
      {w > 8 && (
        <svg width={w} height={H} aria-hidden>
          {candles.map((c, i) => {
            const cx = step * (i + 0.5)
            const color = c.close >= c.open ? palette.data : palette.ember
            const bw = Math.max(1.5, step * 0.62)
            const top = y(Math.max(c.open, c.close))
            return (
              <g key={c.openMs}>
                <line x1={cx} x2={cx} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth={1} />
                <rect x={cx - bw / 2} y={top} width={bw} height={Math.max(1, y(Math.min(c.open, c.close)) - top)} fill={color} />
              </g>
            )
          })}
          {lines.map((l) => {
            const yl = y(l.price)
            const right = l.title === 'tp' || l.title === 'birak'
            const near = yl < 16
            return (
              <g key={l.title}>
                <line x1={0} x2={w} y1={yl} y2={yl} stroke={PAINT[l.role]} strokeWidth={1} strokeDasharray={dash(l.style)} />
                <text x={right ? w - 4 : 4} y={near ? yl + 11 : yl - 3} textAnchor={right ? 'end' : 'start'} fill={PAINT[l.role]} fontSize={9} fontWeight={700} stroke={palette.panel} strokeWidth={3} paintOrder="stroke">
                  {title[l.title]}
                </text>
              </g>
            )
          })}
          {xf != null && <line x1={xf} x2={xf} y1={0} y2={H} stroke={palette.gold} strokeWidth={1} strokeDasharray="3 3" />}
          {xd != null && <line x1={xd} x2={xd} y1={0} y2={H} stroke={palette.data} strokeWidth={1} strokeDasharray="3 3" />}
          {xd != null && decP != null && <circle cx={xd} cy={y(decP)} r={3.5} fill={palette.data} />}
          {xe != null && exitP != null && <circle cx={Math.min(xe, w - 2)} cy={y(exitP)} r={3.5} fill={PAINT[exit]} />}
        </svg>
      )}
    </div>
  )
}

const objOf = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null)
const n = (o: Record<string, unknown> | null | undefined, k: string): number | null => {
  const v = o?.[k]
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** 5.7 · K4: the last closed P05 round's replay (140 px) + «where you got in / let go». Read once per round; its note in the
 *  terminal's words (503 / empty «no candles yet» · 429 · refused · unreachable). */
export function P05Replay({ round, interval }: { round: Round; interval: string | null }) {
  const { t } = useTranslation('train')
  const s = round.result ?? {}
  const mode = typeof s.mode === 'string' ? s.mode : ''
  const up = (n(s, 'dir') ?? 1) > 0
  const sec = interval ? intervalSeconds(interval) : null
  const intervalMs = sec == null ? null : sec * 1000
  const [candles, setCandles] = useState<ReplayCandle[]>([])
  const [note, setNote] = useState<ReplayNote | null>(null)
  const [originT, exitT] = [n(s, 'originT'), n(s, 'exitT')]
  useEffect(() => {
    setCandles([])
    setNote(null)
    if (!interval || intervalMs == null || originT == null || exitT == null) return
    // Device clock on purpose (issue 507): iOS SKP05Parcalari:578 builds the replay klines request on `Date()`; an exchange candle range, no game decision.
    const req = replayRequest(originT, exitT, intervalMs, Date.now())
    if (!req) return
    const c = new AbortController()
    void fetchKlines(coinOf(round.symbol) ?? round.symbol, interval, req.limit, c.signal, req.startMs).then((r) => {
      if (c.signal.aborted) return
      // a status → its class; no status (the network) → unreachable
      if (!r.ok) return setNote(r.status != null ? replayNote(true, r.status) : 'ulasilamadi')
      const m = r.data.candles.filter((k) => replayCandle(k.openTime, exitT)).map((k) => ({ openMs: k.openTime, open: k.open, high: k.high, low: k.low, close: k.close }))
      setCandles(m)
      setNote(replayNote(m.length === 0, null))
    })
    return () => c.abort()
  }, [round.id, interval])
  const trail = mode === 'enter' || mode === 'pass' ? staticTrail(n(s, 'pct'), n(s, 'flagPct')) : null
  const noteWord: Record<ReplayNote, string> = { mumYok: t('trainScreen:replayEmpty'), sinirli: t('trainScreen:rateLimited'), istekReddi: t('terminal:hata.kaynak'), ulasilamadi: t('terminal:hata.ag') }
  return (
    <Card label={t('p05.tekrar')} dense>
      <div className="flex flex-col gap-2" data-p05-replay>
        <p className="truncate text-xs text-fg">
          {coinOf(round.symbol) ?? round.symbol} {up ? '▲' : '▼'}
        </p>
        {candles.length > 0 && intervalMs != null ? (
          <ReplayChart candles={candles} intervalMs={intervalMs} lines={replayLines(mode, n(s, 'origin') ?? 0, n(s, 'decP'), n(s, 'tp'))} flagT={n(s, 'flagT')} decT={n(s, 'decT')} decP={n(s, 'decP')} exitT={exitT} exitP={n(s, 'exitP')} exit={exitRole(mode, round.netP1x == null ? null : moneyDir(round.netP1x))} />
        ) : note ? (
          <Line>{noteWord[note]}</Line>
        ) : (
          <div className="h-[140px]" />
        )}
        {trail && (
          <>
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{mode === 'enter' ? t('p05.nereden') : t('p05.nerede')}</span>
            <MoveTrail trail={trail} />
          </>
        )}
      </div>
    </Card>
  )
}

/** K4 empty (pilot P05-T030:630): no closed round yet — the card stays, the ledger's empty line (no new byte). */
export function P05ReplayEmpty() {
  const { t } = useTranslation('train')
  return (
    <Card label={t('p05.tekrar')} dense>
      <Line>{t('trainScreen:ledgerEmpty')}</Line>
    </Card>
  )
}

// ── P05's scorecard section (iOS SKKalipKarnesi › SKP05Karnesi · pilot P05-T030:680–716) ──────────────────────────────
// ENTRIES · AVG PAST FLAG · AVG DELAY · AVG STOP · GROSS · FEE · NET · BREAK-EVEN · AVG + NEAR FLAG / CHASING (ENTRIES · GREEN
// · AVG NET R · AVG STOP ATR). Every number is the server's; a group with no entry is «—».
const atr1 = (x: number | null) => (x == null ? '—' : `${fmtMultiplier(x, lang(), { min: 1, max: 1 })} ATR`)
const whole = (x: number | null) => (x == null ? '—' : fmtNumber(x, lang(), { min: 0, max: 0 }))
const avgPnl = (x: number | null) => (x == null ? '—' : pnlOf(x))
export function P05Scorecard({ scorecard: k }: PatternScorecardProps) {
  const { t } = useTranslation('train')
  const count = n(k, 'n') ?? 0
  const b = objOf(k.basaBas)
  const [e, l] = [objOf(k.early) ?? {}, objOf(k.late) ?? {}]
  const filled = (g: Record<string, unknown>, f: (g: Record<string, unknown>) => string) => ((n(g, 'n') ?? 0) > 0 ? f(g) : '—')
  const r = (g: Record<string, unknown>) => (n(g, 'R') == null ? '—' : `${fmtNumber(n(g, 'R')!, lang(), { min: 2, max: 2 })}R`)
  const cell = 'w-20 shrink-0 text-right tabular-nums'
  const row = (label: string, a: string, c: string, cls = 'text-fg', head = false) => (
    <div className={`flex items-baseline gap-2 text-xs ${head ? 'text-[10px] tracking-[0.15em] text-amber-dim' : ''}`}>
      <span className="min-w-0 flex-1 truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className={`${cell} ${head ? '' : cls}`}>{a}</span>
      <span className={`${cell} ${head ? '' : cls}`}>{c}</span>
    </div>
  )
  return (
    <div className="flex flex-col gap-1" data-p05-scorecard>
      <p className="truncate text-xs text-fg">{t('p05.sayilar')}</p>
      <Row label={t('p05.giris')} value={whole(count)} />
      <Row label={t('p05.isaretOtesiOrt')} value={count > 0 ? atr1(n(k, 'past')) : '—'} valueClass="text-data" />
      <Row label={t('p05.gecikmeOrt')} value={count > 0 && n(k, 'delay') != null ? elapsed(n(k, 'delay')!) : '—'} />
      <Row label={t('p05.stopOrt')} value={count > 0 ? atr1(n(k, 'stop')) : '—'} />
      <Row label={t('etiket.brutKisa')} value={count > 0 ? avgPnl(n(k, 'brutP1x')) : '—'} valueClass={moneyClass(n(k, 'brutP1x'))} />
      <Row label={t('etiket.ucret', { p1: count > 0 && n(k, 'ucretP1x') != null ? usdOf(n(k, 'ucretP1x')!) : '—' })} />
      <Row label={t('etiket.netKisa')} value={count > 0 ? avgPnl(n(k, 'netP1x')) : '—'} valueClass={moneyClass(n(k, 'netP1x'))} />
      <Row label={t('etiket.basaBasOrt')} value={b && n(b, 'p') != null ? `${fmtPercent(n(b, 'p')!, lang(), { min: 2, max: 2 })} · ${atr1(n(b, 'x'))}` : '—'} />
      <div className="mt-1 flex flex-col gap-1">
        {row('', t('p05.yakin'), t('p05.kovalama'), '', true)}
        {row(t('p05.giris'), whole(n(e, 'n') ?? 0), whole(n(l, 'n') ?? 0))}
        {row(t('p05.yesil'), filled(e, (g) => whole(n(g, 'win'))), filled(l, (g) => whole(n(g, 'win'))), 'text-amber')}
        {row(t('p05.netROrt'), filled(e, r), filled(l, r))}
        {row(t('p05.stopAtrOrt'), filled(e, (g) => fmtMultiplier(n(g, 'stop') ?? NaN, lang(), { min: 1, max: 1 })), filled(l, (g) => fmtMultiplier(n(g, 'stop') ?? NaN, lang(), { min: 1, max: 1 })))}
      </div>
    </div>
  )
}


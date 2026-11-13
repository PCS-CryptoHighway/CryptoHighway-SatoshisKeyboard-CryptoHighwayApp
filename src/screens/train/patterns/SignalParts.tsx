// P02 `sinyal-seferi` parts — the web twin of iOS SKP02Parcalari.swift (R3 I6 · Brif 548; pilot P02-T022 :460-494 `curve` ·
// :626-632 `fillMini` · :650/:668 `k3seq`):
//  · BALANCE CURVE — in the scorecard 96 px while the campaign runs (k4) · 140 px once it ends (k5): day dividers (dim dashed),
//    the START line (dim dashed), the ½ END line (the server's `iflasEsigiP1x`; none → not drawn), the drawdown area (loss
//    .12), the curve (balance ≥ start data, below loss; 2 px), the dots (fg), the DEEPEST DIP gold dot + «+n% ↑» (n = the
//    server's `geriCikisYuzde`; none → no label). Mini (40 px): the curve and the two lines only.
//  · MINI CAMPAIGN CARD — balance · `degisimYuzde` · the 40 px curve.
//  · LAST 5 RESULTS — the sign of the last five closed P02 trades' `netP1x`: ✓ data (> 0) / ✕ loss (0 too, pilot `x.pnl>0`).
// NO MATH (§3.11 · KARAR 61 · KARAR 146): every number is the server's scorecard (Server `sinyal-seferi.ts` `p02Karnesi`).
// The client draws positions only (the scale is drawing geometry) and reads a sign. KARAR 39: start 0 → no balance, no %.
// The rule lives in the pure block below (`P02-SAF`, no React): tests/w-train-p02.test.ts runs it on iOS's own fixture.
// No sound, no animation (the pilot has none).
import { useEffect, useRef, useState } from 'react'
import { fmtInt, fmtPct, fmtUsd, type MoneyLang } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../i18n'
import { upper } from '../../../i18n/caps'
import type { Campaign, LessonDetail, Round } from '../../../api/train'
import { palette } from '../../../theme/palette'
import { Badge, Card, dollarsOf, fmtLeft, lang, lessonInfoId } from '../parts'
import { CharacterLine } from '../scorecard/TeacherLine'
import type { PatternScorecardProps } from '../scorecard/byPattern'
import { useSecondClock } from './BreakoutParts'

// P02-SAF:BAS

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const finite = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
/** P1X is whole cents (Server `dolardanP1x` + DB Int): a fractional value is outside the contract; rounding it would draw a
 *  made-up position → not drawn (iOS `tam`, audit 548 K4). */
const whole = (v: unknown): number | null => {
  const n = finite(v)
  return n != null && Number.isSafeInteger(n) ? n : null
}

/** A point of the curve (Server `egri[]`: `islem` 0 = the start). */
export type CurvePoint = { islem: number; bakiyeP1x: number; zamanMs: number | null }
/** The deepest drawdown's peak → dip window (the server's indices and balances). */
export type Drawdown = { peak: number; dip: number; peakP1x: number; dipP1x: number }
export type Curve = {
  points: CurvePoint[]
  startP1x: number
  /** «½ END»: the server's `iflasEsigiP1x`; none → not drawn. */
  thresholdP1x: number | null
  /** The x axis length: max(the lesson's TOTAL, points − 1) (pilot `span`). */
  span: number
  /** null → no drawdown (pilot `s.maxDD>0`, from the server's `enDerinDususYuzde`). */
  drawdown: Drawdown | null
  /** The dip label «+n% ↑»; the server sent no `geriCikisYuzde` → null. */
  dipLabel: string | null
  /** Day divider: between trade i and i+1 the UTC day changed (drawn at i + 0.5). */
  days: number[]
  /** Last balance ≥ start → data, below → loss (pilot `s.bal>=start`). */
  role: 'data' | 'loss'
  /** The vertical scale (P1X), pilot `lo0/hi0` — drawing geometry, not a game number. */
  lo: number
  hi: number
  /** The bottom corner «n / TOTAL». */
  counter: string
}

/** 0…1 across. */
export const curveX = (c: Curve, i: number) => (c.span > 0 ? i / c.span : 0)
/** 0…1 down (0 = top). */
export const curveY = (c: Curve, p1x: number) => (c.hi > c.lo ? (c.hi - p1x) / (c.hi - c.lo) : 0.5)

/** Pilot `i && tr.day !== trades[i-1].day` → `x(i+.5)`. Day = the UTC day of the close; a trade without a moment makes no divider. */
export function dayDividers(n: readonly CurvePoint[]): number[] {
  const out: number[] = []
  for (let i = 2; i < n.length; i++) {
    const a = n[i - 1]!.zamanMs
    const b = n[i]!.zamanMs
    if (a == null || b == null) continue
    if (Math.floor(a / 86_400_000) !== Math.floor(b / 86_400_000)) out.push(i - 1)
  }
  return out
}

/** The curve from the scorecard's (`karne ?? araKarne`) `egri[]`; no array, or a shape that does not hold → null. */
export function curveOf(k: Obj | null, total: number | null, l: MoneyLang): Curve | null {
  const raw = k?.egri
  if (!Array.isArray(raw) || raw.length === 0) return null
  const points: CurvePoint[] = []
  for (const h of raw) {
    const o = obj(h)
    const i = whole(o?.islem)
    const b = whole(o?.bakiyeP1x)
    if (i == null || b == null) return null
    points.push({ islem: i, bakiyeP1x: b, zamanMs: finite(o?.zamanMs) })
  }
  if (!points.every((p, i) => p.islem === i)) return null
  const start = points[0]!.bakiyeP1x
  const n = points.length - 1
  const span = Math.max(total ?? n, n)
  let drawdown: Drawdown | null = null
  const d = finite(k?.enDerinDususYuzde)
  const ti = whole(k?.tepeIslem)
  const di = whole(k?.dususIslem)
  const tp = whole(k?.dususTepeP1x)
  const dp = whole(k?.dususDipP1x)
  if (d != null && d > 0 && ti != null && di != null && tp != null && dp != null && ti >= 0 && di <= n && ti <= di) drawdown = { peak: ti, dip: di, peakP1x: tp, dipP1x: dp }
  const back = finite(k?.geriCikisYuzde)
  const dipLabel = drawdown == null || back == null ? null : `${fmtPct(back, l, 1)} ↑`
  const threshold = whole(k?.iflasEsigiP1x)
  const values = points.map((p) => p.bakiyeP1x)
  // Pilot `lo0 = min(start*BUST*.9, …bals)`: the threshold enters the scale with a .9 margin (drawing geometry; the threshold itself is the server's).
  const lo = Math.min(threshold != null ? threshold * 0.9 : Infinity, Math.min(...values))
  const hi = Math.max(start * 1.05, Math.max(...values))
  const last = points[n]!.bakiyeP1x
  return {
    points,
    startP1x: start,
    thresholdP1x: threshold,
    span,
    drawdown,
    dipLabel,
    days: points.length > 2 ? dayDividers(points) : [],
    role: last >= start ? 'data' : 'loss',
    lo: lo === hi ? lo - 1 : lo,
    hi,
    counter: `${fmtInt(n, l)} / ${fmtInt(span, l)}`,
  }
}

export type MiniCard = {
  /** KARAR 39: start 0 → null (no balance row). */
  balance: string | null
  /** The server's `degisimYuzde`; null / start 0 / no trade → «—». */
  change: string
  /** The change's sign is read (the colour is the caller's). */
  changeValue: number | null
}

/** Pilot `fillMini`: the big balance + `pct(s.chg)` (no trade → «—»). */
export function miniCard(k: Obj | null, startP1x: number, balanceP1x: number, l: MoneyLang): MiniCard {
  if (startP1x === 0) return { balance: null, change: '—', changeValue: null }
  const n = finite(k?.n) ?? 0
  const d = n > 0 ? finite(k?.degisimYuzde) : null
  return { balance: fmtUsd(dollarsOf(balanceP1x), l), change: d == null ? '—' : fmtPct(d, l, 2), changeValue: d }
}

/** Day done: the server's open-scorecard `bugun` with `girilen ≥ sinir` → the badge text «n/n» (pilot `today>=PER_DAY`). */
export function dayDone(k: Obj | null, l: MoneyLang): string | null {
  const b = obj(k?.bugun)
  const g = whole(b?.girilen)
  const s = whole(b?.sinir)
  if (g == null || s == null || s <= 0 || g < s) return null
  return `${fmtInt(g, l)}/${fmtInt(s, l)}`
}

/** The sequence's length cap (pilot `slice(-5)`). */
export const SEQUENCE_LENGTH = 5

/** A closed P02 trade (its order + the server's net). */
export type Closed = { seq: number; netP1x: number }

/** The last 5 closed trades, oldest to newest: true ✓ (net > 0) · false ✕ (pilot: 0 is ✕ too). */
export const resultSequence = (k: readonly Closed[]): boolean[] => [...k].sort((a, b) => a.seq - b.seq).slice(-SEQUENCE_LENGTH).map((x) => x.netP1x > 0)

/** The value slot while the sequence is empty (pilot `seq.length ? … : '—'`); filled → null. */
export const noSequenceText = (s: readonly boolean[]): string | null => (s.length === 0 ? '—' : null)

export type LastSignal = 'valid' | 'error'

/** Pilot `lastEvent()` + `lm.miss`: the last P02 event is a miss → its kind; otherwise null. */
export function lastSignal(rounds: ReadonlyArray<{ seq: number; state: string }>): LastSignal | null {
  if (rounds.length === 0) return null
  const last = rounds.reduce((a, b) => (b.seq > a.seq ? b : a))
  return last.state === 'KACIRILDI_GECERLI' ? 'valid' : last.state === 'KACIRILDI_HATA' ? 'error' : null
}

// P02-SAF:SON

// The app's inputs (iOS «Uygulama girdileri»).
/** The lesson's TOTAL constant (Server lesson detail); none → null (the axis by the point count). */
export const totalOf = (lesson: LessonDetail): number | null => {
  const v = lesson.constants.TOTAL?.value
  return typeof v === 'number' && Number.isSafeInteger(v) ? v : null
}
export const closedOf = (rounds: readonly Round[]): Closed[] =>
  rounds.flatMap((r) => (r.pattern === 'sinyal-seferi' && r.state === 'KAPANDI' && r.netP1x != null ? [{ seq: r.seq, netP1x: r.netP1x }] : []))
export const lastSignalOf = (rounds: readonly Round[]) => lastSignal(rounds.filter((r) => r.pattern === 'sinyal-seferi'))
/** The campaign's scorecard as it stands (`karne ?? araKarne`). */
export const scorecardOf = (c: Campaign): Obj | null => c.scorecard ?? c.interimScorecard

// The sizes (pilot k4 96 · k5 140 · mini 40), the vertical pad (mini 4 · full 14) and the right label column (full 40).
export const CURVE_HEIGHT = { mini: 40, open: 96, ended: 140 } as const

// The width the curve is drawn at (SSR: a phone card's inner width, the client measures its own).
function useWidth(fallback = 320): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null)
  const [w, setW] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((es) => {
      const x = es[0]?.contentRect.width
      if (x && x > 0) setW(x)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/** iOS SKP02BakiyeEgrisi: drawn from the pure `Curve` only. */
export function BalanceCurve({ curve: c, height, mini = false }: { curve: Curve; height: number; mini?: boolean }) {
  const { t } = useTranslation('train')
  const [ref, w] = useWidth()
  const pad = mini ? 4 : 14
  const right = mini ? 0 : 40
  const x = (i: number) => 6 + curveX(c, i) * (w - right - 12)
  const y = (p: number) => pad + curveY(c, p) * (height - 2 * pad)
  const lineColor = c.role === 'data' ? palette.data : palette.ember
  const path = c.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.islem)} ${y(p.bakiyeP1x)}`).join(' ')
  const d = c.drawdown
  const label = (text: string, cx: number, cy: number, color: string, anchor: 'middle' | 'start' = 'middle') => (
    <text x={cx} y={cy} dy="0.35em" textAnchor={anchor} fontSize={10} fill={color} className="tabular-nums">
      {text}
    </text>
  )
  return (
    <div ref={ref} className="w-full" style={{ height }} role="img" aria-label={c.counter + (c.dipLabel ? ` · ${c.dipLabel}` : '')} data-p02-curve={mini ? 'mini' : height}>
      <svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" aria-hidden>
        {!mini && c.days.map((i) => <line key={`d${i}`} x1={x(i + 0.5)} x2={x(i + 0.5)} y1={pad} y2={height - pad} stroke={palette.accentDim} strokeOpacity={0.25} strokeDasharray="2 3" data-p02-day />)}
        <line x1={x(0)} x2={x(c.span)} y1={y(c.startP1x)} y2={y(c.startP1x)} stroke={palette.accentDim} strokeOpacity={0.7} strokeDasharray="3 3" data-p02-start />
        {c.thresholdP1x != null && <line x1={x(0)} x2={x(c.span)} y1={y(c.thresholdP1x)} y2={y(c.thresholdP1x)} stroke={palette.ember} strokeOpacity={0.7} strokeDasharray="2 4" data-p02-half />}
        {c.points.length >= 2 && (
          <>
            {!mini && d && <rect x={x(d.peak)} y={y(d.peakP1x)} width={Math.max(0, x(d.dip) - x(d.peak))} height={Math.max(0, y(d.dipP1x) - y(d.peakP1x))} fill={palette.ember} fillOpacity={0.12} data-p02-drawdown />}
            <path d={path} fill="none" stroke={lineColor} strokeWidth={mini ? 1.5 : 2} data-p02-line={c.role} />
            {!mini && c.points.map((p) => <circle key={p.islem} cx={x(p.islem)} cy={y(p.bakiyeP1x)} r={1.6} fill={palette.fg} />)}
            {!mini && d && <circle cx={x(d.dip)} cy={y(d.dipP1x)} r={3.5} fill={palette.gold} data-p02-dip />}
          </>
        )}
        {!mini && (
          <>
            {label(t('p02.egri.baslangic'), w - right / 2, y(c.startP1x), palette.accentDim)}
            {c.thresholdP1x != null && label(t('p02.egri.yariSon'), w - right / 2, y(c.thresholdP1x), palette.ember)}
            {d && c.dipLabel && label(c.dipLabel, Math.min(x(d.dip) + 30, w - right - 26), Math.min(height - 6, y(d.dipP1x) + 12), palette.gold)}
            {label(c.counter, x(c.span) - 14, height - 5, palette.accentDim)}
          </>
        )}
      </svg>
    </div>
  )
}

const dirClass = (v: number | null) => (v == null || v === 0 ? 'text-amber-dim' : v > 0 ? 'text-data' : 'text-ember')

/** iOS SKP02MiniSeferKarti (pilot `fillMini` :626-632): CAMPAIGN · the big balance + change % · the 40 px curve. */
export function MiniCampaignCard({ campaign, total }: { campaign: Campaign; total: number | null }) {
  const { t } = useTranslation('train')
  const l = lang()
  const k = scorecardOf(campaign)
  const m = miniCard(k, campaign.startP1x, campaign.balanceP1x, l)
  const c = curveOf(k, total, l)
  return (
    <Card label={t('etiket.sefer')} info={lessonInfoId('P02')}>
      <div className="flex flex-col gap-1.5" data-p02-mini>
        {m.balance != null && (
          <div className="flex items-baseline gap-2">
            <span className="truncate text-lg font-bold tabular-nums text-fg">{m.balance}</span>
            <span className="flex-1" />
            <span className={`shrink-0 text-xs tabular-nums ${dirClass(m.changeValue)}`}>{m.change}</span>
          </div>
        )}
        {c && <BalanceCurve curve={c} height={CURVE_HEIGHT.mini} mini />}
      </div>
    </Card>
  )
}

/** iOS SKP02SonucDizisi (pilot k3 :650/:668): «Last results» + the last 5 closed trades' ✓ / ✕; none → «—». */
export function ResultSequence({ results }: { results: readonly boolean[] }) {
  const { t } = useTranslation('train')
  const none = noSequenceText(results)
  return (
    <div className="flex items-center gap-1.5" data-p02-sequence>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{upper(t('p02.sonSonuclar'))}</span>
      <span className="flex-1" />
      {none != null && <span className="text-xs text-amber-dim">{none}</span>}
      <span className="flex gap-1">
        {results.map((won, i) => (
          <span key={i} role="img" aria-label={won ? t('p02.sonuc.kazanc') : t('p02.sonuc.kayip')} className={`inline-flex h-5 w-5 items-center justify-center rounded-sm border text-[10px] font-bold ${won ? 'border-data text-data' : 'border-ember text-ember'}`} data-p02-result={won ? 'won' : 'lost'}>
            <span aria-hidden>{won ? '✓' : '✕'}</span>
          </span>
        ))}
      </span>
    </div>
  )
}

/** The open trade's TIME LEFT (the server's `giris.bitisMs`, the client adds no time); a value, one threshold (≤ 60 s gold). */
export function TimeLeft({ endMs }: { endMs: number }) {
  const { t } = useTranslation('train')
  const now = useSecondClock()
  const left = endMs - now
  return <span className={`truncate text-xs tabular-nums ${left <= 60_000 ? 'text-gold' : 'text-fg'}`}>{t('p04.kalanSure', { p1: fmtLeft(left) })}</span>
}

/** iOS SKKalipKarnesi › SKP02Karnesi (pilot P02-T022:684-773): CAMPAIGN + the bust badge «Campaign over» (loss; the server's
 *  `durum` = IFLAS) + the balance curve (96 px while it runs, 140 px once it ends) + while it runs the waiting character
 *  line (pilot :752, KARAR 141 one component). The ended sentence comes through the Scorecard's TeacherLine (not here). */
export function P02Scorecard({ lesson, scorecard: k }: PatternScorecardProps) {
  const { t } = useTranslation('train')
  const state = typeof k.durum === 'string' ? k.durum : null
  const c = curveOf(k, totalOf(lesson), lang())
  return (
    <div className="flex flex-col gap-1.5" data-p02-scorecard>
      <div className="flex items-center gap-1.5">
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('etiket.sefer')}</span>
        <span className="flex-1" />
        {state === 'IFLAS' && <Badge tone="loss">{upper(t('p02.seferBitti'))}</Badge>}
      </div>
      {c && <BalanceCurve curve={c} height={state === 'ACIK' ? CURVE_HEIGHT.open : CURVE_HEIGHT.ended} />}
      {state === 'ACIK' && <CharacterLine>{t('p02.cumleBekliyor')}</CharacterLine>}
    </div>
  )
}

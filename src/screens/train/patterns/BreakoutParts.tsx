import { useEffect, useState } from 'react'
import { fmtNumber, fmtPercent, priceDigits, type MoneyLang } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../i18n'
import { trainNow } from '../../../core/clock'
import type { P03IzlemeSatiri } from '../../../api/train-sozlesme'
import { elapsed } from '../ledger/sunum'
import { Badge, Line, Row, lang, pnlClass, pnlOf, usdOf } from '../parts'
import type { PatternScorecardProps } from '../scorecard/byPattern'
import { Tabs } from '../widgets/Tabs'
import { FitValue } from '../../../components/layout/FitValue'

// TRAIN · P03's watch surface — the web twin of iOS `SKP03Parcalari.swift` (R3 I7 · Brif 549; pilot P03-T014 :17-38 CSS ·
// :701-732 `renderK2` · :843-854 frame 5):
//  · SYMBOL TABS — BTC · ETH · SOL; the chart's symbol has the accent edge. The tab word: «BREAK ↑» (a call waiting for the
//    decision) · «SCORING n/5» (being scored) · «OUTSIDE ↑» (price outside the range) · «↑0.12 ↓0.30» (distance to the range, %).
//  · WATCH GRID — a row per symbol: watching muted + data distance · scoring amber «↑ ENTER NOW» + n/5 · outside amber + data ↑/↓;
//    then ROUND · next break · n/ROUND.
//  · WAITING BODY — «Waiting for a break» + a muted m:ss badge (KARAR 145: the market is awaited → MUTED; a decision awaited
//    is the amber ● on the call card) · TO HIGH ↑ / TO LOW ↓ distance rows · the grid. `p03Izleme` null → OFFLINE, one line.
//  · PRICE TRIPLE (frame 2): RANGE HIGH · PRICE · RANGE LOW; VOLUME · AVG 20 under the chart.
//  · ROUND-END TRIPLE (frame 5) — BREAKS text · HELD data · FELL BACK loss, big value.
// NO MATH (§3.11 · KARAR 61 · KARAR 146): the range, price, distance (percent + price), state, scored candles, event candle are
// the server's `p03Izleme` (Server 542 `kalip/cagri.ts`); the triple is the server's scorecard (`cagriKarnesi`: `kirilim` ·
// `tuttu` · `geriDondu`). The client only formats and picks the role. Server 542 K5: a window that ran out before `YOK` was
// written comes as `hal: puanlaniyor`, `puanlanan: 0` → «SCORING 0/5» (being scored), not a zero score.
// Silent (no sound on a tab or the grid, pilot; plan §3.3).

// ── the pure presenter (iOS SKP03Sunum, P03-SAF:BAS…SON; pinned to the iOS 549 guard's own fixture) ─────────────────────

/** The server's `p03Izleme` row, flat (iOS SKP03Sunum.Satir). */
export type WatchRow = {
  symbol: string
  top: number
  bottom: number
  // the server's live price — the distance's digits are this price's digits (pilot `px`)
  price: number
  upPct: number
  upPrice: number
  downPct: number
  downPrice: number
  // izliyor · kirilim · puanlaniyor · disarida; an unknown one is drawn as watching (iOS default branch)
  state: string
  outDir: number | null
  scored: number | null
  scoreCandles: number
  eventCandleMs: number | null
}
/** A campaign's running call (the server's `karar.yon` · `gorunurDurum.secim`). */
export type CallRef = { symbol: string; dir: number | null; choice: string | null }
export type P03Role = 'soluk' | 'amber' | 'veri' | 'metin' | 'zarar'

export const rowOf = (s: P03IzlemeSatiri): WatchRow => ({
  symbol: s.sembol,
  top: s.ust,
  bottom: s.alt,
  price: s.fiyat,
  upPct: s.yukariUzaklik.yuzde,
  upPrice: s.yukariUzaklik.fiyat,
  downPct: s.asagiUzaklik.yuzde,
  downPrice: s.asagiUzaklik.fiyat,
  state: String(s.hal),
  outDir: s.disariYon,
  scored: s.puanlanan,
  scoreCandles: s.puanMumu,
  eventCandleMs: s.olayMumuMs,
})

/** «BTCUSDT» → «BTC» (pilot `base`): only a trailing USDT drops. */
export const short = (symbol: string) => (symbol.endsWith('USDT') && symbol.length > 4 ? symbol.slice(0, -4) : symbol)
/** The side arrow (pilot `dirL`): 1 → ↑ · −1 → ↓ · none → "". */
export const arrow = (dir: number | null | undefined) => (dir === 1 ? '↑' : dir === -1 ? '↓' : '')
/** An unsigned percent (pilot `CK.yuzde`): EN `0.12%` · TR `%0,12`. */
export const pct = (p: number, digits: number, l: MoneyLang) => (Number.isFinite(p) ? fmtPercent(Math.abs(p), l, { min: digits, max: digits }) : '—')
const whole = (n: number, l: MoneyLang) => fmtNumber(n, l, { min: 0, max: 0 })
const two = (n: number, l: MoneyLang) => fmtNumber(n, l, { min: 2, max: 2 })
/** «n/m» — no scored candle → «—/m». */
export const counter = (n: number | null | undefined, m: number, l: MoneyLang) => `${n == null ? '—' : whole(n, l)}/${whole(m, l)}`

export type Tab = { kind: 'kirilim'; arrow: string } | { kind: 'puan'; counter: string } | { kind: 'disarida'; arrow: string } | { kind: 'uzaklik'; text: string }
export function tab(s: WatchRow, call: CallRef | null, l: MoneyLang): Tab {
  switch (s.state) {
    case 'kirilim':
      return { kind: 'kirilim', arrow: arrow(call?.dir) }
    case 'puanlaniyor':
      return { kind: 'puan', counter: counter(s.scored, s.scoreCandles, l) }
    case 'disarida':
      return { kind: 'disarida', arrow: arrow(s.outDir) }
    default:
      return { kind: 'uzaklik', text: `↑${two(s.upPct, l)} ↓${two(s.downPct, l)}` }
  }
}
/** The tab word's role: break / score / outside amber · watching data. */
export const tabRole = (t: Tab): P03Role => (t.kind === 'uzaklik' ? 'veri' : 'amber')

export type Watch = { kind: 'izliyor'; value: string } | { kind: 'kirilim'; arrow: string } | { kind: 'puanlaniyor'; arrow: string; choice: string | null; counter: string } | { kind: 'disarida'; arrow: string }
export function watch(s: WatchRow, call: CallRef | null, l: MoneyLang): Watch {
  switch (s.state) {
    case 'kirilim':
      return { kind: 'kirilim', arrow: arrow(call?.dir) }
    case 'puanlaniyor':
      return { kind: 'puanlaniyor', arrow: arrow(call?.dir), choice: call?.choice ?? null, counter: counter(s.scored, s.scoreCandles, l) }
    case 'disarida':
      return { kind: 'disarida', arrow: arrow(s.outDir) }
    default:
      return { kind: 'izliyor', value: `↑${pct(s.upPct, 2, l)} ↓${pct(s.downPct, 2, l)}` }
  }
}
/** (word, value) roles — watching muted/data · break amber · scoring amber/text · outside amber/data. */
export const watchRole = (w: Watch): { word: P03Role; value: P03Role } =>
  w.kind === 'izliyor' ? { word: 'soluk', value: 'veri' } : w.kind === 'kirilim' ? { word: 'amber', value: 'amber' } : w.kind === 'puanlaniyor' ? { word: 'amber', value: 'metin' } : { word: 'amber', value: 'veri' }

/** The next break's place in the round (pilot :731 `next=(idx%ROUND)+1`): the server's placed calls mod ROUND, + 1. */
export const nextInRound = (counted: number, round: number | null, l: MoneyLang) => (round == null || round <= 0 ? '—' : counter((Math.max(0, counted) % round) + 1, round, l))

/** The distance to a bound: inside → «0.123% · $164.00» (data); past it → the percent only, under «outside by». The dollar
 *  digits are the SYMBOL's price digits (pilot `'$'+px(a)`): BTC's $164 → «$164.00», TR «$164,00». */
export function distance(p: number, price: number, reference: number, l: MoneyLang): { outside: boolean; text: string } {
  if (p < 0) return { outside: true, text: pct(p, 3, l) }
  return { outside: false, text: `${pct(p, 3, l)} · $${fmtNumber(Math.abs(price), l, { min: priceDigits(reference), max: priceDigits(reference) })}` }
}

/** The countdown bar (pilot :694 `sec/CALL_S`): the seconds left (rounded up) ÷ `CALL_S`, 0…1; no end or constant → null. */
export function countdownRatio(leftSec: number | null, callSec: number | null): number | null {
  if (leftSec == null || callSec == null || !Number.isFinite(leftSec) || !Number.isFinite(callSec) || callSec <= 0) return null
  return Math.min(1, Math.max(0, Math.ceil(Math.max(0, leftSec)) / callSec))
}

/** KARAR 145 two colours: a decision awaited → amber ● · the market awaited → muted. */
export const waitingRole = (decisionPending: boolean): P03Role => (decisionPending ? 'amber' : 'soluk')
/** A decision is awaited: the round is BEKLIYOR AND the server wrote no choice (a written choice waits for the market). */
export const decisionPending = (waiting: boolean, choice: string | null) => waiting && choice == null

/** The wait's start (pilot `waitSince`): the last call's end (its decision moment, else the last decision moment); no call →
 *  the campaign's opening. */
export function waitStartMs(callEnds: readonly number[], openedMs: number | null): number | null {
  const c = [...callEnds.filter((x) => Number.isFinite(x)), ...(openedMs != null ? [openedMs] : [])]
  return c.length ? Math.max(...c) : null
}
export const waitText = (startMs: number | null, nowMs: number): string | null =>
  startMs == null || !Number.isFinite(startMs) || !Number.isFinite(nowMs) ? null : elapsed(Math.max(0, nowMs - startMs) / 1000)

/** The chart's symbol: the call awaiting a decision › the tab the player chose › the symbol being scored › the first symbol. */
export function chartSymbol(call: string | null, chosen: string | null, rows: readonly WatchRow[], symbols: readonly string[]): string | null {
  if (call != null) return call
  if (chosen != null && symbols.includes(chosen)) return chosen
  const p = rows.find((r) => r.state === 'puanlaniyor')
  if (p) return p.symbol
  return symbols[0] ?? null
}

/** The broken level is its own line (pilot :589 `|level−hi|>1e-9 && |level−lo|>1e-9`). */
export function levelApart(level: number | null, top: number | null, bottom: number | null): boolean {
  if (level == null || !Number.isFinite(level)) return false
  return (top == null || Math.abs(level - top) > 1e-9) && (bottom == null || Math.abs(level - bottom) > 1e-9)
}

/** The event candle's ▲/▼ (pilot :607-611): the server's `olayMumuMs` + side → (candle open s, up). */
export function marker(eventMs: number | null, dir: number | null): { timeSec: number; up: boolean } | null {
  if (eventMs == null || !Number.isFinite(eventMs) || dir == null || dir === 0) return null
  return { timeSec: eventMs / 1000, up: dir > 0 }
}

/** The round-end triple: the server's `kirilim` · `tuttu` · `geriDondu`; 0 breaks or none → «—» in all three. X29: while the campaign runs
 *  and the server has not given the sentence, no interim number. */
export type Triple = { breaks: string; held: string; fellBack: string }
export function triple(breaks: number | null, held: number | null, fellBack: number | null, open: boolean, sentence: boolean, l: MoneyLang): Triple {
  const s = (x: number | null) => (x != null && Number.isFinite(x) ? whole(x, l) : '—')
  if ((open && !sentence) || breaks == null || !Number.isFinite(breaks) || breaks <= 0) return { breaks: '—', held: '—', fellBack: '—' }
  return { breaks: s(breaks), held: s(held), fellBack: s(fellBack) }
}
export const TRIPLE_ROLES: Readonly<{ breaks: P03Role; held: P03Role; fellBack: P03Role }> = { breaks: 'metin', held: 'veri', fellBack: 'zarar' }

// ── the drawn parts ───────────────────────────────────────────────────────────────────────────────────────────────

// Role → class (plan §0.3; iOS SKP03Sunum.renk), written out so the CSS build sees them.
export const TEXT: Readonly<Record<P03Role, string>> = { soluk: 'text-amber-dim', amber: 'text-gold', veri: 'text-data', metin: 'text-fg', zarar: 'text-ember' }

// The choice code's word (Server CAGRI_SECIMLERI + YOK).
export function useChoiceWord() {
  const { t } = useTranslation('train')
  return (c: string | null | undefined): string | null => (c === 'GIR' ? t('p03.gir') : c === 'BEKLE' ? t('p03.bekle') : c === 'GEC' ? t('p03.gec') : c === 'YOK' ? t('p03.secilmedi') : null)
}

function tabWord(x: Tab, t: (k: string, o?: Record<string, unknown>) => string) {
  return x.kind === 'kirilim' ? t('p03.sekme.kirilim', { p1: x.arrow }) : x.kind === 'puan' ? t('p03.sekme.puan', { p1: x.counter }) : x.kind === 'disarida' ? t('p03.sekme.disarida', { p1: x.arrow }) : x.text
}

// Pilot `.sym-tabs` (P03-T014:17-20) through the shared Tabs widget: a tab only switches the chart's symbol, silently.
export function SymbolTabs({ rows, calls, shown, onSelect }: { rows: readonly WatchRow[]; calls: readonly CallRef[]; shown: string | null; onSelect: (s: string) => void }) {
  const { t } = useTranslation('train')
  const l = lang()
  const items = rows.map((s) => {
    const x = tab(s, calls.find((c) => c.symbol === s.symbol) ?? null, l)
    return { id: s.symbol, label: short(s.symbol), word: tabWord(x, t), wordClass: TEXT[tabRole(x)] }
  })
  return <Tabs items={items} shown={shown} onSelect={onSelect} />
}

// Pilot `.izle` (P03-T014:36-37): symbol · word · value (right), then ROUND · next break · n/ROUND (:731).
export function WatchGrid({ rows, calls, counted, round }: { rows: readonly WatchRow[]; calls: readonly CallRef[]; counted: number; round: number | null }) {
  const { t } = useTranslation('train')
  const choiceWord = useChoiceWord()
  const l = lang()
  const words = (w: Watch): [string, string] => {
    switch (w.kind) {
      case 'izliyor':
        return [t('p03.izle.izliyor'), w.value]
      case 'kirilim':
        return [t('p03.sekme.kirilim', { p1: w.arrow }), '']
      case 'puanlaniyor':
        // Pilot :625 `chL = c ? CH[c] : '—'`: the server's YOK is «NO CHOICE»; no choice field yet (542 K5) → «—».
        return [t('p03.izle.puanlaniyor', { p1: [w.arrow, choiceWord(w.choice) ?? '—'].filter((x) => x !== '').join(' ') }), w.counter]
      case 'disarida':
        return [t('p03.izle.disarida'), w.arrow]
    }
  }
  const line = (key: string, label: string, word: string, value: string, wordClass: string, valueClass: string) => (
    <div key={key} className="flex items-baseline gap-2.5 text-xs">
      <span className="w-12 shrink-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className={`min-w-0 truncate ${wordClass}`}>{word}</span>
      <span className="flex-1" />
      <span className={`shrink-0 tabular-nums ${valueClass}`}>{value}</span>
    </div>
  )
  return (
    <div className="flex flex-col gap-1" data-p03-grid>
      {rows.map((s) => {
        const w = watch(s, calls.find((c) => c.symbol === s.symbol) ?? null, l)
        const r = watchRole(w)
        const [word, value] = words(w)
        return line(s.symbol, short(s.symbol), word, value, TEXT[r.word], TEXT[r.value])
      })}
      {line('round', t('etiket.tur'), t('p03.izle.siradaki'), nextInRound(counted, round, l), 'text-amber-dim', 'text-fg')}
    </div>
  )
}

// A 1 s clock while mounted (the waiting time, the countdowns and the one window gate `windowShut`; never a number that is
// counted). It reads the Train clock (core/clock trainNow · iOS SKTrainZaman.simdi, issue 500): the server's wall instant
// `epochMs − saatOfsetMs`, so a wrong device clock or a presenter offset never moves the gate away from the server's 409.
export function useSecondClock(): number {
  const [now, setNow] = useState(() => trainNow())
  useEffect(() => {
    const id = setInterval(() => setNow(trainNow()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

// Pilot `data-mod="waiting"` (P03-T014:96-104): title + the muted elapsed badge · TO HIGH ↑ / TO LOW ↓ · the grid.
// `p03Izleme` null → OFFLINE, one line (pilot `data-mod="offline"`; the catalog's MARKET_OFFLINE).
export function WaitingBody({ rows, calls, shown, waitStart, counted, round }: { rows: readonly WatchRow[] | null; calls: readonly CallRef[]; shown: string | null; waitStart: number | null; counted: number; round: number | null }) {
  const { t } = useTranslation('train')
  const now = useSecondClock()
  const l = lang()
  const since = waitText(waitStart, now)
  const s = rows?.find((r) => r.symbol === shown) ?? null
  const dist = (label: string, p: number, price: number) => {
    const d = distance(p, price, s!.price, l)
    return <Row label={label} value={d.outside ? t('p03.disaridaFark', { p1: d.text }) : d.text} valueClass={d.outside ? 'text-gold' : 'text-data'} />
  }
  return (
    <div className="flex flex-col gap-2" data-p03-waiting>
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-xs text-fg">{t('p03.bekleniyor')}</span>
        <span className="flex-1" />
        {since != null && <Badge tone={waitingRole(false) === 'soluk' ? 'dim' : 'amber'}>{since}</Badge>}
      </div>
      {rows ? (
        <>
          {s && (
            <>
              {dist(t('p03.uste'), s.upPct, s.upPrice)}
              {dist(t('p03.alta'), s.downPct, s.downPrice)}
            </>
          )}
          <WatchGrid rows={rows} calls={calls} counted={counted} round={round} />
        </>
      ) : (
        <Line>{t('hata.MARKET_OFFLINE')}</Line>
      )}
    </div>
  )
}

const priceOf = (p: number) => `$${fmtNumber(p, lang(), { min: priceDigits(p), max: priceDigits(p) })}`

// Pilot `.uc` (frame 2 :118-124): RANGE HIGH (data) · PRICE · RANGE LOW (data), big value — the chart symbol's server row; none → «—».
export function PriceTriple({ row }: { row: WatchRow | null }) {
  const { t } = useTranslation('train')
  const col = (label: string, value: string | null, cls: string) => (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <FitValue className={`text-lg font-bold tabular-nums ${value == null ? 'text-amber-dim' : cls}`}>{value ?? '—'}</FitValue>
    </div>
  )
  return (
    <div className="flex items-start gap-3" data-p03-triple>
      {col(t('p03.aralikTepe'), row ? priceOf(row.top) : null, 'text-data')}
      {col(t('p15.fiyat'), row ? priceOf(row.price) : null, 'text-fg')}
      {col(t('p03.aralikDip'), row ? priceOf(row.bottom) : null, 'text-data')}
    </div>
  )
}

// Pilot :124 «VOLUME ……… AVG 20 = 4,419.06 SOL» — the average is the server's `karar.ortHacim` (`p03Izleme` has none):
// no running call on the symbol → «—».
export function VolumeRow({ symbol, avg, candles }: { symbol: string; avg: number | null; candles: number | null }) {
  const { t } = useTranslation('train')
  const l = lang()
  const value = avg == null || candles == null ? '—' : t('p03.ortHacimDeger', { p1: whole(candles, l), p2: `${fmtNumber(avg, l, { min: 0, max: 2 })} ${short(symbol)}` })
  return (
    <div className="flex items-baseline gap-2 text-[10px] tracking-[0.15em] text-amber-dim" data-p03-volume>
      <span className="shrink-0">{t('p03.hacim')}</span>
      <span className="flex-1" />
      <span className="min-w-0 truncate tabular-nums">{value}</span>
    </div>
  )
}

// Frame 5 `.uc` (P03-T014:166-170): BREAKS · HELD · FELL BACK, big value.
export function RoundTriple({ value }: { value: Triple }) {
  const { t } = useTranslation('train')
  const col = (label: string, v: string, role: P03Role) => (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <FitValue className={`text-lg font-bold tabular-nums ${v === '—' ? 'text-amber-dim' : TEXT[role]}`}>{v}</FitValue>
    </div>
  )
  return (
    <div className="flex items-start gap-1.5" data-p03-round-triple>
      {col(t('p03.uclu.kirilim'), value.breaks, TRIPLE_ROLES.breaks)}
      {col(t('p03.tuttu'), value.held, TRIPLE_ROLES.held)}
      {col(t('p03.geriDondu'), value.fellBack, TRIPLE_ROLES.fellBack)}
    </div>
  )
}

// ── P03's scorecard section (iOS SKP03Karnesi; pilot P03-T014 frame 5 + :179–192/774) ──────────────────────────────
const objOf = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null)
const n = (o: Record<string, unknown> | null, k: string): number | null => {
  const v = o?.[k]
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
// Server CAGRI_SECIM_ANAHTARLARI order; the names pilot P03-T014:622 `CH`.
export const CHOICES = ['GIR', 'BEKLE', 'GEC', 'YOK'] as const

export function P03Scorecard({ campaign, scorecard: k }: PatternScorecardProps) {
  const { t } = useTranslation('train')
  const choiceWord = useChoiceWord()
  const l = lang()
  const s = objOf(k.secimler) ?? {}
  const traded = CHOICES.some((c) => (n(objOf(s[c]), 'islem') ?? 0) > 0)
  const cumle = Array.isArray(k.cumle) && k.cumle.length > 0
  const tri = triple(n(k, 'kirilim'), n(k, 'tuttu'), n(k, 'geriDondu'), campaign.state === 'ACIK', cumle, l)
  const pnl = (p: number | null) => (p == null ? '—' : pnlOf(p))
  const pnlCls = (p: number | null) => (p == null ? 'text-amber-dim' : pnlClass(p))
  const cell = 'w-13 shrink-0 text-right tabular-nums'
  const tableRow = (cells: string[], head: boolean, classes: string[] = []) => (
    <div className={`flex items-baseline gap-1.5 text-xs ${head ? 'text-[10px] tracking-[0.15em] text-amber-dim' : ''}`}>
      {cells.map((c, i) => (
        <span key={i} className={i === 0 ? 'min-w-0 flex-1 truncate text-[10px] tracking-[0.15em] text-amber-dim' : `${cell} ${head ? '' : (classes[i] ?? 'text-fg')}`}>
          {c}
        </span>
      ))}
    </div>
  )
  const e = objOf(k.bekleEngel) ?? {}
  const b = objOf(k.birakilan) ?? {}
  const v = objOf(k.void) ?? {}
  const [en, bn, vn, vu] = [n(e, 'n') ?? 0, n(b, 'n') ?? 0, n(v, 'n') ?? 0, n(v, 'ucretP1x') ?? 0]
  return (
    <div className="flex flex-col gap-1" data-p03-scorecard>
      <div className="pb-1">
        <RoundTriple value={tri} />
      </div>
      <p className="truncate text-xs text-fg">{t('p03.defter')}</p>
      {tableRow([t('p03.tablo.secim'), 'N', t('p03.tablo.tuttu'), t('p03.tablo.geriDondu'), t('p03.tablo.net')], true)}
      {CHOICES.map((c) => {
        const r = objOf(s[c]) ?? {}
        const has = (n(r, 'n') ?? 0) > 0
        const net = n(r, 'netP1x')
        return (
          <div key={c}>
            {tableRow([choiceWord(c) ?? c, has ? whole(n(r, 'n') ?? 0, l) : '—', has ? whole(n(r, 'tuttu') ?? 0, l) : '—', has ? whole(n(r, 'geriDondu') ?? 0, l) : '—', pnl(net)], false, ['', 'text-fg', 'text-data', 'text-ember', pnlCls(net)])}
          </div>
        )
      })}
      <Row label={t('etiket.ucret', { p1: traded && n(k, 'ucretP1x') != null ? usdOf(n(k, 'ucretP1x')!) : '—' })} />
      <Row label={t('p03.brutNet')} value={traded ? `${pnl(n(k, 'brutP1x'))} → ${pnl(n(k, 'netP1x'))}` : '—'} valueClass={traded ? pnlCls(n(k, 'netP1x')) : 'text-amber-dim'} />
      <div className="flex flex-col gap-1 pt-1">
        <p className="truncate text-xs text-fg">{t('p03.almadiginDefter')}</p>
        <Row label={t('p03.bekleEngel')} value={en > 0 ? whole(en, l) : '—'} />
        <Row label={t('p03.bekleEngelGeri')} value={en > 0 ? `${whole(n(e, 'geriDondu') ?? 0, l)}/${whole(en, l)}` : '—'} />
        <Row label={t('p03.gecenGirseydin')} value={bn > 0 ? `${pnl(n(b, 'karsiOlguNetP1x'))} (${whole(bn, l)})` : '—'} valueClass={bn > 0 ? pnlCls(n(b, 'karsiOlguNetP1x')) : 'text-amber-dim'} />
        <Row label={t('durum.void')} value={vn > 0 ? `${whole(vn, l)}${vu > 0 ? ` · ${t('etiket.ucret', { p1: usdOf(vu) })}` : ''}` : '—'} valueClass="text-amber-dim" />
      </div>
    </div>
  )
}

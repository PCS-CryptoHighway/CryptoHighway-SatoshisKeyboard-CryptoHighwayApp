import { useEffect, useMemo, useState } from 'react'
import { fmtDecimalString, fmtNumber, fmtPercent, type MoneyLang } from '@ch/sk-core/core/format'
import { trainNow } from '../../../core/clock'
import { countdownText, spokenCountdown } from '../../../core/sayac'
import { useTranslation } from '../../../i18n'
import { upper } from '../../../i18n/caps'
import { roundEnded, type Campaign, type Round, type TrainFailure } from '../../../api/train'
import type { CagriGorunurDurum } from '../../../api/train-sozlesme'
import { readVisible, readWatchRow } from '../../../api/train/cagri'
import { palette } from '../../../theme/palette'
import { TrainChart, type TrainLine } from '../chart/TrainChart'
import { EMPTY_LAYERS } from '../chart/layers'
import { intervalOf } from '../chart/sunum'
import { Badge, Card, FailureLine, Line, Row, cagriPlayable, dollarsOf, intervalLabel, lang, lessonInfoId, pnlClass, pnlOf, useTrainWords } from '../parts'
import { ratePercent } from '../ledger/sunum'
import { lockClock } from './BinaryParts'
import { marketPrice, minusText } from './zamana-yayma/sunum'
import { CharacterLine, sentenceRows } from '../scorecard/TeacherLine'
import { Gauge } from '../widgets/Gauge'
import { PatternSkeleton, type PatternProps } from '.'
import { priceText } from './tp-sl-tur/P01Parts'
import { PriceTriple, SymbolTabs, VolumeRow, WaitingBody, chartSymbol, countdownRatio, decisionPending, levelApart, marker, rowOf, short, useChoiceWord, useSecondClock, waitStartMs, waitingRole, type CallRef, type WatchRow } from './BreakoutParts'

// P03 `cagri` — the web twin of iOS SKKalipCagri (TI-3c · Brif 549; pilot P03-T014 «Breakout: real or fake?»).
// THE PLAYER CANNOT OPEN A CALL: the server watches BTC/ETH/SOL live and opens the round BEKLIYOR when the price leaves the
// range of the last 20 closed 15m candles (`karar` = symbol · side · top · bottom · level · ortHacim). The player's one
// decision is until the last decision moment (`gorunurDurum.sonKararMs` = min(open + 60 s, the break candle's close)):
// `POST /tur/:id/karar {secim: GIR | BEKLE | GEC}`.
//  · ENTER NOW — the server fills VIRTUAL $1,000 at the live price · WAIT — if the candle closes outside with above-average
//    volume, from that close · PASS — stays out (still scored, still counts). A call left without a choice is not counted.
//  · 5 candles later the server writes HELD / FELL BACK (`sonuc.tuttu`).
// NO MATH (§3.11 · KARAR 61): the range, level, average volume, the n/5 scoring, the condition, the result, «had you entered at
// the break» — every number is the server's (`karar` · `gorunurDurum` · `sonuc.karsiOlgu`). The countdown reads `sonKararMs`.
// THE WINDOW SHUTS AT THE SERVER'S LAST MOMENT (iOS issue 432 decision A, in place of 530-d1): the countdown is the server's
// `sonKararMs` (stays at 0:00). When it reaches 0 ENTER NOW / WAIT / PASS leave and «Decision window closed.» takes their
// place — the server's 409 rule `now ≥ sonKararMs` on the Train clock (`windowShut` · useSecondClock = the server's wall
// instant, iOS issue 500); the server's 409 WINDOW_CLOSED opens the same line. issue 435: a shut call's badge does not await a
// decision (muted WAITING). No `sonKararMs` → the keys stay («closed» is not made up). NO REQUEST: this view never asks the
// server; its one action is `player.decide`. The player's read rhythm brings a new call. Sound: the decision key is the
// player's action sound (store/sunucu/train.ts, one sound point).

const GO = 'GIR'
const WAIT = 'BEKLE'
const PASS = 'GEC'
const NONE = 'YOK'

// iOS oynanirMi: this screen is P03's only — the keys are P03's fixed choices; another lesson with the `cagri` pattern is the
// honest skeleton (iOS I-P15a-0, sk_train_guard T7c).
export const playsHere = cagriPlayable

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const strConst = (v: unknown): string | null => (typeof v === 'string' ? v : null)
// The server's side (`karar.yon`: 1 up · −1 down); absent or 0 → null (SHORT is never assumed).
export const sideOf = (r: Round): number | null => {
  const y = num(r.decision.yon)
  return y == null || y === 0 ? null : y > 0 ? 1 : -1
}
export const visibleOf = (r: Round): CagriGorunurDurum | null => readVisible(r.visible)
const cleanSymbol = (s: string) => short(s)

// The server's `p03Izleme` (Server 542 · KARAR 146): null / absent → OFFLINE (one stale tick nulls it, Server 542).
export function watchRows(c: Campaign): WatchRow[] | null {
  const raw = c.watch?.p03Izleme
  if (!Array.isArray(raw)) return null
  return raw.flatMap((v) => {
    const r = readWatchRow(v)
    // the symbol in the chart's and the tabs' form (iOS SKP03Sunum.satir: «BTCUSDT» → «BTC»)
    return r ? [{ ...rowOf(r), symbol: cleanSymbol(r.sembol) }] : []
  })
}

// The campaign's unfinished calls (BEKLIYOR · ACIK).
export const runningCalls = (c: Campaign): Round[] => c.rounds.filter((r) => r.pattern === 'cagri' && (r.state === 'BEKLIYOR' || r.state === 'ACIK'))
// The call whose window is open (the gate opens at most one): BEKLIYOR and no choice written.
export const awaitingCall = (c: Campaign): Round | null => [...runningCalls(c)].reverse().find((r) => r.state === 'BEKLIYOR' && visibleOf(r)?.secim == null) ?? null
// The call with a choice written, being scored (a WAIT waiting for its close included).
export const scoredCall = (c: Campaign): Round | null => [...runningCalls(c)].reverse().find((r) => !(r.state === 'BEKLIYOR' && visibleOf(r)?.secim == null)) ?? null
// Calls the server placed (`turYeri`) — pilot `counted`.
export const countedCalls = (c: Campaign): number => c.rounds.filter((r) => r.pattern === 'cagri' && visibleOf(r)?.turYeri != null).length
// Calls with a written result (HELD / FELL BACK), newest first. VOID has no result.
export const endedCalls = (c: Campaign): Round[] => c.rounds.filter((r) => r.pattern === 'cagri' && typeof r.result?.tuttu === 'boolean').sort((a, b) => b.seq - a.seq)
// iOS issue 467 · pilot P03-T014 frame 3 (`renderK3` :744-748 · `fillCall` :674-694): with no running call the card of the
// newest scored call (HELD / FELL BACK; a lapsed one included, VOID excluded — `endedCalls`) stays FROZEN until the next
// call opens; a running scored call comes first (iOS `puanlanan ?? donmus`).
export const frozenCall = (c: Campaign): Round | null => endedCalls(c)[0] ?? null
/** iOS SKKalipCagri.sonuclandi (issue 467): scoring is over — the server wrote `sonuc.tuttu` (KAPANDI · KACIRILDI_GECERLI; VOID has no result). */
export const settled = (r: Round) => roundEnded(r.state) && typeof r.result?.tuttu === 'boolean'

export function Breakout(props: PatternProps) {
  return playsHere(props.lesson.id) ? <P03 {...props} /> : <PatternSkeleton />
}

function P03({ lesson, campaign, player }: PatternProps) {
  const { t } = useTranslation('train')
  const [chosen, setChosen] = useState<string | null>(null)
  const [decisionFailure, setDecisionFailure] = useState<TrainFailure | null>(null)
  // The round the server closed with 409 WINDOW_CLOSED (the Train clock's gate `windowShut` shuts it at `sonKararMs` too).
  const [closedRound, setClosedRound] = useState<string | null>(null)
  const now = useSecondClock()
  useEffect(() => {
    setChosen(null)
    setDecisionFailure(null)
    setClosedRound(null)
  }, [campaign.id])

  const k = lesson.constants
  const symbols = (strConst(k.SYMS?.value) ?? '').split(',').filter((s) => s.trim() !== '').map((s) => cleanSymbol(s.trim()))
  const candlesN = num(k.N?.value)
  const roundSize = num(k.ROUND?.value)
  const iv = intervalOf(strConst(k.IV?.value))
  const open = campaign.state === 'ACIK'
  const rows = watchRows(campaign)
  const running = runningCalls(campaign)
  const awaiting = awaitingCall(campaign)
  const scored = awaiting ? null : (scoredCall(campaign) ?? frozenCall(campaign))
  const calls: CallRef[] = running.map((r) => ({ symbol: cleanSymbol(r.symbol), dir: sideOf(r), choice: visibleOf(r)?.secim ?? null }))
  const shown = chartSymbol(awaiting ? cleanSymbol(awaiting.symbol) : null, chosen, rows ?? [], symbols)
  const callOf = (sym: string) => [...running].reverse().find((r) => cleanSymbol(r.symbol) === sym) ?? null
  const shownCall = shown ? callOf(shown) : null
  const shownRow = rows?.find((r) => r.symbol === shown) ?? null
  const counted = countedCalls(campaign)
  // issue 432 decision A · the one gate (P03 · P16 · P18): the keys and the badge read the same decision.
  const shut = awaiting != null && p03Shut(awaiting, closedRound, now)
  const readOk = player.failure == null
  const waitingBody = open && readOk

  // The wait's start: the last call's end (its decision moment, else the server's last decision moment); none → the opening.
  const ends = campaign.rounds.filter((r) => r.pattern === 'cagri' && r.id !== awaiting?.id).flatMap((r) => {
    const at = r.decidedAt ? Date.parse(r.decidedAt) : NaN
    const ms = Number.isFinite(at) ? at : (visibleOf(r)?.sonKararMs ?? null)
    return ms == null ? [] : [ms]
  })
  const openedMs = campaign.openedAt ? Date.parse(campaign.openedAt) : NaN
  const waitStart = waitStartMs(ends, Number.isFinite(openedMs) ? openedMs : null)

  // The chart's range: the awaiting call's (the break moment), else the server's current watch row, else the symbol's call.
  const range = (() => {
    if (awaiting && shown === cleanSymbol(awaiting.symbol)) {
      const [u, a] = [num(awaiting.decision.ust), num(awaiting.decision.alt)]
      if (u != null && a != null) return { top: u, bottom: a }
    }
    if (shownRow) return { top: shownRow.top, bottom: shownRow.bottom }
    const [u, a] = [num(shownCall?.decision.ust), num(shownCall?.decision.alt)]
    return u != null && a != null ? { top: u, bottom: a } : null
  })()
  const level = num(shownCall?.decision.seviye)
  const entry = shownCall?.fills[0] ? Number(shownCall.fills[0].price) : NaN
  const lines: TrainLine[] = [
    ...(range
      ? [
          { id: 'train.ust', price: range.top, color: palette.data, style: 'dashed' as const, title: t('p03.aralikTepe') },
          { id: 'train.alt', price: range.bottom, color: palette.data, style: 'dashed' as const, title: t('p03.aralikDip') },
        ]
      : []),
    ...(level != null && levelApart(level, range?.top ?? null, range?.bottom ?? null) ? [{ id: 'train.seviye', price: level, color: palette.gold, style: 'dotted' as const, title: t('p03.seviyeKisa') }] : []),
    ...(Number.isFinite(entry) ? [{ id: 'train.giris', price: entry, color: palette.data, style: 'solid' as const, title: t('terminalScreen:chart.line.ENTRY') }] : []),
  ]
  // One layer object per change: the range fill (data .09, the last N closed candles + the forming one) and the event ▲/▼.
  const mark = marker(shownRow?.eventCandleMs ?? null, shownCall ? sideOf(shownCall) : null)
  const [bTop, bBottom, mTime, mUp] = [range?.top ?? null, range?.bottom ?? null, mark?.timeSec ?? null, mark?.up ?? null]
  const layers = useMemo(() => {
    if (bTop == null && mTime == null) return EMPTY_LAYERS
    return {
      ...EMPTY_LAYERS,
      bands: bTop != null && bBottom != null ? [{ id: 'train.p03.aralik', top: bTop, bottom: bBottom, color: palette.data, opacity: 0.09, lastCandles: candlesN != null ? candlesN + 1 : null }] : [],
      markers: mTime != null && mUp != null ? [{ id: `train.p03.olay.${shown}`, timeSec: mTime, up: mUp, color: palette.gold }] : [],
    }
  }, [bTop, bBottom, mTime, mUp, candlesN, shown])
  const avgVolume = num(shownCall?.decision.ortHacim)

  const decide = async (r: Round, choice: string) => {
    if (player.busy) return
    setDecisionFailure(null)
    const f = await player.decide(r.id, { secim: choice })
    setDecisionFailure(f)
    if (f === 'WINDOW_CLOSED') setClosedRound(r.id)
  }
  const failureLine = decisionFailure && decisionFailure !== 'WINDOW_CLOSED' ? <DecisionFailure failure={decisionFailure} /> : null
  const sentences = sentenceRows(campaign.scorecard ?? campaign.interimScorecard, lesson.pattern)
  const ended = endedCalls(campaign)
  const info = lessonInfoId(lesson.id)

  return (
    <div className="flex flex-col gap-3" data-train-p03>
      {/* Pilot frame 2 order (Denetim K9 b): tabs · range/price triple · chart · VOLUME/AVG. */}
      {open && rows && rows.length > 0 && (
        <>
          <SymbolTabs rows={rows} calls={calls} shown={shown} onSelect={setChosen} />
          <PriceTriple row={shownRow} />
        </>
      )}
      {shown && (
        <>
          <TrainChart symbol={`${shown}USDT`} interval={iv} lines={lines} layers={layers} volume avgVolume={avgVolume} />
          <VolumeRow symbol={shown} avg={avgVolume} candles={candlesN} />
        </>
      )}
      {awaiting ? (
        <Card info={info} badge={<CallBadge open={open} round={awaiting} shut={shut} />} label={<span aria-hidden />} className="!border-gold">
          <CallWindow round={awaiting} callSec={num(k.CALL_S?.value)} candlesN={candlesN} rate={num(k.FEE?.value)} size={num(k.SIZE?.value)} closed={shut} busy={player.busy} failureLine={failureLine} nowMs={now} onDecide={(c) => void decide(awaiting, c)} />
        </Card>
      ) : (
        <>
          <Card info={info} badge={waitingBody ? undefined : <CallBadge open={open} round={null} />} label={<span aria-hidden />}>
            <div className="flex flex-col gap-3">
              {waitingBody ? (
                <WaitingBody rows={rows} calls={calls} shown={shown} waitStart={waitStart} counted={counted} round={roundSize} />
              ) : (
                <WatchingLines failed={!readOk} symbols={strConst(k.SYMS?.value)} interval={iv} />
              )}
              {failureLine}
            </div>
          </Card>
          {scored && (
            <Card info={info} badge={<CallBadge open={open} round={scored} />} label={<span aria-hidden />}>
              <ChoiceRows round={scored} candlesN={candlesN} rate={num(k.FEE?.value)} size={num(k.SIZE?.value)} exitCandle={num(k.M?.value)} />
            </Card>
          )}
        </>
      )}
      {/* KARAR 141 · pilot :224 two lines: the sentence + the muted «Counted so far: n», until the server's sentence. */}
      {open && sentences.length === 0 && <CharacterLine second={t('p03.karakter.sayilan', { p1: fmtNumber(counted, lang(), { min: 0, max: 0 }) })}>{t('p03.karakter.bekliyor')}</CharacterLine>}
      {ended.length > 0 && <PathsNotTaken rounds={ended} info={info} />}
    </div>
  )
}

function DecisionFailure({ failure }: { failure: TrainFailure }) {
  const w = useTrainWords()
  return (
    <FailureLine failure={failure} tone={failure === 'INVALID_DECISION' ? 'loss' : 'dim'}>
      {w.failure(failure)}
    </FailureLine>
  )
}

// The card badge (KARAR 145 two colours): a decision awaited amber ● · a choice written but BEKLIYOR (WAIT's close, a lapsed
// YOK) waits for the market → WAITING muted · ACIK OPEN data ● · no call (when the waiting body cannot be drawn) WAITING muted.
export function CallBadge({ open, round, shut = false }: { open: boolean; round: Round | null; shut?: boolean }) {
  const { t } = useTranslation('train')
  if (!open) return null
  if (!round) return <Badge tone="dim">{t('durum.bekliyor')}</Badge>
  // issue 467 · the frozen card (pilot frame 3 `resL`): a call with a written result wears HELD / FELL BACK, its own colour.
  if (settled(round)) {
    const held = round.result?.tuttu === true
    return <Badge tone={held ? 'up' : 'loss'}>{held ? t('p03.tuttu') : t('p03.geriDondu')}</Badge>
  }
  if (round.state !== 'BEKLIYOR')
    return (
      <Badge tone="up" dot>
        {t('durum.acik')}
      </Badge>
    )
  // issue 435 (the keys' gate): a shut window does not await a decision — muted WAITING, the server writes the rest.
  const pending = decisionPending(true, visibleOf(round)?.secim ?? null) && !shut
  return (
    <Badge tone={waitingRole(pending) === 'amber' ? 'amber' : 'dim'} dot={pending}>
      {t('durum.bekliyor')}
    </Badge>
  )
}

// No call, and the waiting body cannot be drawn (campaign not open, or the read failed — its reason is on the player's strip;
// no «watching» then): the lesson's SYMS · IV.
function WatchingLines({ failed, symbols, interval }: { failed: boolean; symbols: string | null; interval: string | null }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1.5">
      {!failed && <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p03.izliyor')}</span>}
      {symbols != null && (
        <span className="truncate text-xs text-fg">
          {symbols.split(',').join(' · ')}
          {interval ? ` · ${intervalLabel(interval)}` : ''}
        </span>
      )}
    </div>
  )
}

function SideBadge({ dir }: { dir: number | null }) {
  const { t } = useTranslation('trainScreen')
  if (dir == null) return null
  return <span className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${dir > 0 ? 'bg-data' : 'bg-ember'}`}>{dir > 0 ? t('long') : t('short')}</span>
}

// The range rows — the server's `karar`: BREAKOUT LEVEL (side colour) · RANGE HIGH · RANGE LOW · AVG VOLUME · N CANDLES.
function RangeRows({ round, candlesN }: { round: Round; candlesN: number | null }) {
  const { t } = useTranslation('train')
  const d = sideOf(round)
  const [level, top, bottom, avg] = [num(round.decision.seviye), num(round.decision.ust), num(round.decision.alt), num(round.decision.ortHacim)]
  return (
    <>
      {level != null && <Row label={t('p02.kural.seviye')} value={priceText(level)} valueClass={d == null ? 'text-fg' : d > 0 ? 'text-data' : 'text-ember'} />}
      {top != null && <Row label={t('p03.aralikTepe')} value={priceText(top)} />}
      {bottom != null && <Row label={t('p03.aralikDip')} value={priceText(bottom)} />}
      {avg != null && candlesN != null && <Row label={t('p03.ortHacim', { p1: fmtNumber(candlesN, lang(), { min: 0, max: 0 }) })} value={fmtNumber(avg, lang(), { min: 0, max: 2 })} />}
    </>
  )
}

// The open call (iOS cagriSatirlari): side · symbol · ENTRY LIMIT and the countdown to `sonKararMs` (display only, stays at
// 0:00) · the amber thin bar (left ÷ CALL_S) · the range rows · the decision's answer above the keys · ENTER NOW / WAIT / PASS
// stacked, full width (pilot P03-T014:26 `.cagri{flex-direction:column}`). issue 432 decision A: the Train clock at `sonKararMs`
// (`windowShut`) or the server's 409 WINDOW_CLOSED (`closed`) → one line in the keys' place.
export function CallWindow({ round, callSec, candlesN, rate = null, size = null, closed, busy, failureLine, nowMs, onDecide }: { round: Round; callSec: number | null; candlesN: number | null; rate?: number | null; size?: number | null; closed: boolean; busy: boolean; failureLine: React.ReactNode; nowMs?: number; onDecide: (choice: string) => void }) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const clockNow = useSecondClock()
  const now = nowMs ?? clockNow
  const endMs = visibleOf(round)?.sonKararMs ?? null
  const left = endMs == null ? null : (endMs - now) / 1000
  const shut = closed || windowShut(endMs, now)
  const d = sideOf(round)
  const key = 'flex min-h-11 w-full items-center justify-center gap-2 rounded-md border px-3 text-xs font-bold tracking-[0.2em] shadow-[0_4px_0_var(--color-key-shadow)] disabled:border-line disabled:bg-transparent disabled:text-amber-dim disabled:shadow-none'
  const goTone = d == null ? 'border-amber bg-amber/10 text-amber enabled:hover:bg-amber/20' : d > 0 ? 'border-data bg-data/10 text-data enabled:hover:bg-data/20' : 'border-ember bg-ember/10 text-ember enabled:hover:bg-ember/20'
  return (
    <div className="flex flex-col gap-2" data-p03-call>
      <div className="flex items-center gap-2">
        <SideBadge dir={d} />
        <span className="truncate text-xs text-fg">{short(round.symbol)}</span>
        <span className="flex-1" />
        <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{t('p02.kesme')}</span>
        {/* No `sonKararMs` → «—» (never «closed»); otherwise it stops at 0:00. */}
        <span className={`shrink-0 text-lg font-bold tabular-nums ${countdownClass(left)}`} data-p03-left>
          {left == null ? '—' : leftText(left)}
        </span>
      </div>
      <Gauge ratio={countdownRatio(left, callSec)} role="amber" size="ince" />
      <RangeRows round={round} candlesN={candlesN} />
      <DecisionRows round={round} rate={rate} size={size} shut={shut} />
      {shut ? (
        <Line>{w.failure('WINDOW_CLOSED')}</Line>
      ) : (
        <>
          {failureLine}
          <div className="flex flex-col gap-2">
            <button type="button" disabled={busy} onClick={() => onDecide(GO)} className={`${key} ${goTone}`} data-p03-go>
              {d != null && (
                <svg aria-hidden viewBox="0 0 12 12" className="h-3 w-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none">
                  <path d={d > 0 ? 'M6 10V2M2.5 5.5 6 2l3.5 3.5' : 'M6 2v8M2.5 6.5 6 10l3.5-3.5'} />
                </svg>
              )}
              <span className="truncate">{t('p03.gir')}</span>
            </button>
            <button type="button" disabled={busy} onClick={() => onDecide(WAIT)} className={`${key} border-gold bg-gold/10 text-gold enabled:hover:bg-gold/20`} data-p03-wait>
              <span className="truncate">{t('p03.bekle')}</span>
            </button>
            <button type="button" disabled={busy} onClick={() => onDecide(PASS)} className={`${key} border-line text-amber-dim enabled:hover:text-amber`} data-p03-pass>
              <span className="truncate">{t('p03.gec')}</span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}
// m:ss of the seconds left, rounded UP (iOS SKM3Bicim.sure: 0.4 s left → 0:01; it ends without showing zero) · stays at 0:00.
// The call countdown through the one gate (iOS SKM3Bicim.geriSayim → TimeWindow.sayac, X341 · X347): «m:ss» in the last
// 5 minutes, before that the far form; the screen reader hears it unabbreviated (geriSayimSesli). Rounded up.
export const leftText = (sec: number, l: MoneyLang = lang()) => countdownText(Math.max(0, Math.ceil(sec)), l, (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
export const leftSpoken = (sec: number, l: MoneyLang = lang()) => spokenCountdown(Math.max(0, Math.ceil(sec)), l)
/** iOS SKKalipCagri.pencereKapandi (decision A of issue 432 · the one gate): the server's 409 rule `now ≥ sonKararMs`; no end → not shut. */
export const windowShut = (endMs: number | null, nowMs: number) => endMs != null && nowMs >= endMs
/** P03's key gate (issue 432 decision A, the one gate `windowShut` as P16 `callShut` · P18 `callClosed`): the server closed it
 *  with 409, or the Train clock reached the call's `sonKararMs`. */
export const p03Shut = (r: Round, closedRound: string | null, nowMs: number) => closedRound === r.id || windowShut(visibleOf(r)?.sonKararMs ?? null, nowMs)
// iOS SKTrainRolSunum.geriSayimRolu: ≤ 60 s left → amber (Blok 535-a, one threshold) · more or unknown → body.
export const COUNTDOWN_THRESHOLD_S = 60
export const countdownClass = (left: number | null) => (left != null && left <= COUNTDOWN_THRESHOLD_S ? 'text-gold' : 'text-fg')

// iOS issue 422 · pilot P03-T014 (:366-368, sentences :682-686): at the decision moment WAIT's condition + the fee estimate
// (KARAR 10 · 7 a · 27: the fee shows at the player's decision). No cut — level / high / low / volume rows stay; the two lines
// go under them, ABOVE the keys. Rate and size are the lesson's constants (`FEE` · `SIZE`), never a literal; absent → no line.
// iOS issue 438: the window shut with no choice (the one gate `windowShut` · 409) → no entry can happen; the fee line is not
// the estimate but issue 427's «no fill · $0.00» state (`choiceFee`, choice YOK, no fill).
function DecisionRows({ round, rate, size, shut }: { round: Round; rate: number | null; size: number | null; shut: boolean }) {
  const { t } = useTranslation('train')
  const l = lang()
  const cond = conditionLine(num(round.decision.seviye), num(round.decision.ortHacim), sideOf(round), round.symbol, l, t)
  const fee = shut ? choiceFee(NONE, null, [], rate, size, null, l, t) : null
  const est = shut ? null : feeEstimate(rate, size, l, t)
  return (
    <>
      {cond != null && (
        <p className="text-xs break-words tabular-nums text-amber-dim" data-p03-condition>
          {cond}
        </p>
      )}
      {fee && <Row label={feeLabelOf(rate, l, t)} value={fee.text} valueClass="text-amber-dim" />}
      {est && <Row label={est.label} value={est.value} valueClass="text-amber-dim" />}
    </>
  )
}
type T = (k: string, o?: Record<string, string>) => string
/** iOS SKKalipCagri.sartSatiri (issue 422 · Server `train:p03.sartSatiri.ust|alt`, issue 423): level · avg volume · coin; any absent → null. */
export function conditionLine(level: number | null, avgVolume: number | null, dir: number | null, symbol: string, l: MoneyLang, t: T): string | null {
  if (level == null || avgVolume == null || dir == null) return null
  return t(dir > 0 ? 'p03.sartSatiri.ust' : 'p03.sartSatiri.alt', { p1: marketPrice(level, l), p2: fmtNumber(avgVolume, l, { min: 0, max: 2 }), p3: short(symbol) })
}
/** iOS SKUcretSatiri.etiket: the rate in the label («FEE · 0.1%», SKSayi.bps 0…2 digits); no rate → «FEE» (`p12.ucret`). */
export const feeLabelOf = (rate: number | null, l: MoneyLang, t: T) => (rate == null ? t('p12.ucret') : t('etiket.ucret', { p1: fmtPercent(ratePercent(rate), l, { min: 0, max: 2 }) }))
/** iOS SKKalipCagri.ucretTahmini (issue 422): label `etiket.ucret` · value `etiket.ucretTahmin` — entry −(SIZE × FEE), exit ≈ the same. */
export function feeEstimate(rate: number | null, size: number | null, l: MoneyLang, t: T): { label: string; value: string } | null {
  if (rate == null || size == null || !(rate > 0) || !(size > 0)) return null
  const amount = minusText(size * rate, l)
  return { label: feeLabelOf(rate, l, t), value: t('etiket.ucretTahmin', { p1: amount, p2: amount }) }
}
/** iOS SKKalipCagri.secimUcreti (issue 427 · pilot P03-T014:684-690), the fee line after the choice in four states: no fill +
 *  WAIT + condition not yet known → «−(SIZE×FEE) in if confirmed» · no fill (otherwise) → «no fill · $0.00» · one fill (entry) →
 *  «entry fee in, out at candle M» · two fills → the real fees «in, out». A needed constant absent → null (no made-up number). */
export function choiceFee(choice: string, confirmed: boolean | null, feesP1x: readonly number[], rate: number | null, size: number | null, exitCandle: number | null, l: MoneyLang, t: T): { text: string; filled: boolean } | null {
  if (feesP1x.length === 0) {
    if (choice === WAIT && confirmed == null) {
      if (rate == null || size == null || !(rate > 0) || !(size > 0)) return null
      return { text: t('etiket.ucretDogrulanirsa', { p1: minusText(size * rate, l) }), filled: false }
    }
    return { text: t('etiket.ucretDolumYok', { p1: minusText(0, l) }), filled: false }
  }
  if (feesP1x.length === 1) {
    if (exitCandle == null) return null
    return { text: t('etiket.ucretCikisBekliyor', { p1: feeValue(feesP1x[0]!, l), p2: fmtNumber(exitCandle, l, { min: 0, max: 0 }) }), filled: true }
  }
  return { text: t('etiket.ucretGercek', { p1: feeValue(feesP1x[0]!, l), p2: feeValue(feesP1x[1]!, l) }), filled: true }
}
/** iOS SKUcretSatiri.deger (SKP08KarneSunum.eksi): the fee with its minus sign, zero unsigned. */
const feeValue = (p1x: number, l: MoneyLang) => minusText(dollarsOf(p1x), l)
/** iOS SKUcretSatiri.renk (SKP08KarneSunum.kayipRolu): a printed non-zero fee → loss, else muted. */
const feeClass = (p1x: number, l: MoneyLang) => (feeValue(p1x, l).startsWith('-') ? 'text-ember' : 'text-amber-dim')

// After the choice (iOS secimSatirlari): side · symbol · YOUR CHOICE · the range rows · the entry fill (price · size · fee) ·
// CLOSE + VOLUME MET / NOT MET · SCORING n/m CANDLES — `gorunurDurum` + the fill.
export function ChoiceRows({ round, candlesN, rate = null, size = null, exitCandle = null }: { round: Round; candlesN: number | null; rate?: number | null; size?: number | null; exitCandle?: number | null }) {
  const { t } = useTranslation('train')
  const g = visibleOf(round)
  const fill = round.fills[0] ?? null
  const l = lang()
  const done = settled(round)
  const openedMs = done ? num(round.result?.acildiMs) : null
  const fee = g?.secim != null ? choiceFee(g.secim, g.dogrulandi ?? null, round.fills.map((f) => f.feeP1x), rate, size, exitCandle, l, t) : null
  return (
    <div className="flex flex-col gap-1.5" data-p03-scored>
      <div className="flex items-center gap-2">
        <SideBadge dir={sideOf(round)} />
        <span className="truncate text-xs text-fg">{short(round.symbol)}</span>
        <span className="flex-1" />
        {/* issue 467 · pilot frame 3 `hhmm(last.t)`: on the frozen card the break moment (the server's `sonuc.acildiMs`). */}
        {openedMs != null && (
          <span className="shrink-0 truncate text-[10px] tracking-[0.15em] tabular-nums text-amber-dim" data-p03-opened>
            {lockClock(openedMs, l, trainNow())}
          </span>
        )}
      </div>
      {g?.secim != null && <Row label={t('p03.secim')} value={choiceText(g.secim, t)} valueClass={g.secim === NONE ? 'text-amber-dim' : 'text-fg'} />}
      <RangeRows round={round} candlesN={candlesN} />
      {fill && (
        <>
          <Row label={t('trainScreen:entry')} value={Number.isFinite(Number(fill.price)) ? priceText(Number(fill.price)) : fill.price} valueClass="text-data" />
          <Row label={upper(t('trainScreen:size'))} value={fmtDecimalString(fill.amount, l)} />
        </>
      )}
      {/* issue 427 · pilot P03-T014:684-690: after the choice the fee line in four states (was only the entry fee with a fill). */}
      {fee && <Row label={feeLabelOf(rate, l, t)} value={fee.text} valueClass={fee.filled ? feeClass(round.fills[0]?.feeP1x ?? 0, l) : 'text-amber-dim'} />}
      {g?.dogrulandi != null && <Row label={t('p03.sart')} value={g.dogrulandi ? t('p03.sart.evet') : t('p03.sart.hayir')} valueClass={g.dogrulandi ? 'text-data' : 'text-amber-dim'} />}
      {/* issue 467: a settled (frozen) card does not say «SCORING 5/5»; the result is in the badge. */}
      {g && !done && <span className="truncate text-[10px] tracking-[0.15em] tabular-nums text-amber-dim">{t('p03.puan', { p1: fmtNumber(g.puanlanan, l, { min: 0, max: 0 }), p2: fmtNumber(g.puanMumu, l, { min: 0, max: 0 }) })}</span>}
    </div>
  )
}
// iOS secimMetni: the card's choice word; YOK here is «NO CHOICE · NOT COUNTED» (the grid's is «NO CHOICE»).
const choiceText = (s: string, t: (k: string) => string) => (s === GO ? t('p03.gir') : s === WAIT ? t('p03.bekle') : s === PASS ? t('p03.gec') : s === NONE ? t('p03.secimYok') : s)

// PATHS NOT TAKEN (iOS almadiginKarti): every ended call — symbol · choice · HELD / FELL BACK (its own colour) · «had you
// entered at the break» net (the server's `sonuc.karsiOlgu.netP1x`, fee taken off).
export function PathsNotTaken({ rounds, info }: { rounds: readonly Round[]; info: ReturnType<typeof lessonInfoId> }) {
  const { t } = useTranslation('train')
  const choiceWord = useChoiceWord()
  return (
    <Card label={t('p03.almadigin')} info={info}>
      <div className="flex flex-col gap-1.5" data-p03-paths>
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p03.girseydin')}</span>
        {rounds.map((r) => {
          const s = r.result ?? {}
          const held = s.tuttu === true
          const choice = typeof s.secim === 'string' ? (s.secim === NONE ? t('p03.secimYok') : choiceWord(s.secim)) : null
          const k = s.karsiOlgu && typeof s.karsiOlgu === 'object' && !Array.isArray(s.karsiOlgu) ? num((s.karsiOlgu as Record<string, unknown>).netP1x) : null
          return (
            <div key={r.id} className="flex items-baseline gap-2 text-xs">
              <span className="min-w-0 text-[10px] tracking-[0.15em] text-amber-dim">{[r.symbol, choice].filter((x) => x != null).join(' · ')}</span>
              <span className={`shrink-0 ${held ? 'text-data' : 'text-ember'}`}>{held ? t('p03.tuttu') : t('p03.geriDondu')}</span>
              <span className="flex-1" />
              <span className={`shrink-0 tabular-nums ${k == null ? 'text-amber-dim' : pnlClass(k)}`}>{k == null ? '—' : pnlOf(k)}</span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

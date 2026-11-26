// P16 `itki` «Impulse: four paths» — the web twin of iOS SKKalipItki (I-P16a; pilot P16-T106 frames 2–3) + SKP16Parcalari.
// THE PLAYER CANNOT OPEN A CALL: the server measures the impulse candle at each BTC/ETH/SOL 15m close (range ≥ RANGE_K units ·
// volume above average · body ≥ 70%) and opens the one call awaiting a decision. The player's one decision, until the last
// decision moment (`gorunurDurum.sonKararMs` = the live sample + CALL_S), is `POST /tur/:id/karar {karar: {yol}}`:
// STRAIGHT ON · RETEST, THEN GO · REST, THEN GO · IT FAILS. A call left without a choice is `YOK` (scored, not counted in the
// round). The next ≤ 12 closed candles write the path (`sonuc.yol` · `isabet` · `j`); none by 12 → UNDECIDED.
// THE LOOK (pilot frames 2–3 · plan §2): symbol tabs · triple (RANGE UNIT · PRICE · AVG VOLUME) · chart (15m candles + volume;
// the impulse candle amber ▲/▼, its range top/bottom data dashed). Mode (impulse/sunum `mode`): OFFLINE · warming up · this
// candle (three measures + LAST IMPULSES) · the call card (amber edge, countdown, the four paths stacked). With no call awaited
// the scored or last ended card stays as a frozen call card (pilot frame 3 «the last real call»); none → «no impulse call yet».
// NO MATH (§3.11 · KARAR 61 · T1): measure, path, hit, candle count, record wait are the server's (`p16Izleme` · `gorunurDurum`
// · `sonuc`). The countdown reads `sonKararMs` (stays at 0:00). issue 433 (iOS issue 432 decision A, the P03 role): when it reaches 0 the
// path keys leave and «Decision window closed.» takes their place — the server's 409 rule `now ≥ sonKararMs` on the Train
// clock (`windowShut`); the server's 409 WINDOW_CLOSED opens the same line. issue 435: a shut card's badge does not await a
// decision (muted WAITING) · issue 437: a shut card does not say «Pick one…».
// NO REQUEST: this view never asks the server; its one action is `player.decide`. The player's campaign rhythm brings a new call.
// SOUND (P16-PLAN §4 S8 · 535-a): the four paths are decision keys — the press is the player's `action`; an accepted pick is the
// guess lock (the P04 role) `open`, once. The tabs are silent.
import { useEffect, useMemo, useState } from 'react'
import { roundEnded, type Round, type TrainFailure } from '../../../api/train'
import type { ItkiGorunurDurum } from '../../../api/train-sozlesme'
import { readVisible } from '../../../api/train/itki'
import { playTrain } from '../../../store/sunucu/train'
import { palette } from '../../../theme/palette'
import { TrainChart, type TrainLine } from '../chart/TrainChart'
import { EMPTY_LAYERS } from '../chart/layers'
import { intervalOf } from '../chart/sunum'
import { Badge, Card, FailureLine, Line, lessonInfoId, useTrainWords } from '../parts'
import type { InfoId } from '../../../content/info'
import { Gauge } from '../widgets/Gauge'
import type { PatternProps } from '.'
import { countdownClass, leftSpoken, leftText, windowShut } from './Breakout'
import { useSecondClock } from './BreakoutParts'
import { LABEL, MeasureRow, ROLE_TEXT, SymbolTabs, ThisCandle, Triple, useWords } from './ImpulseParts'
import {
  PATHS,
  readWatch,
  alt,
  altRole,
  altText,
  callLine,
  callMeasures,
  callRatio,
  callTitle,
  kap,
  kapText,
  keyRole,
  lastImpulses,
  mode,
  pathFull,
  short,
  type CardRef,
  type KeyRole,
  type Measure,
  type Mode,
  type WatchRow,
  type Words,
} from './impulse/sunum'

type Constants = PatternProps['lesson']['constants']
const numberOf = (k: Constants, n: string) => (typeof k[n]?.value === 'number' && Number.isFinite(k[n]!.value) ? (k[n]!.value as number) : null)
/** The lesson's constants the view reads: `SYMS` (chart form «BTC»), `M` (score candles, pilot 12; none → 0), `CALL_S`, the
 *  three thresholds (only for the ✓), `IV`. */
export function lessonSetup(k: Constants) {
  const syms = typeof k.SYMS?.value === 'string' ? k.SYMS.value.split(',').map((s) => s.trim()).filter((s) => s !== '').map(short) : []
  const m = numberOf(k, 'M')
  return { symbols: syms, m: m == null ? 0 : Math.trunc(m), callS: numberOf(k, 'CALL_S'), rangeK: numberOf(k, 'RANGE_K'), volK: numberOf(k, 'VOL_K'), bodyMin: numberOf(k, 'BODY_MIN'), interval: intervalOf(typeof k.IV?.value === 'string' ? k.IV.value : null) }
}
export type Setup = ReturnType<typeof lessonSetup>

const visibleOf = (r: Round): ItkiGorunurDurum | null => readVisible(r.visible)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
/** The server's impulse price — `tur.karar` (written at the opening), else `sonuc` (the same values). */
const priceOf = (r: Round, field: string) => num(r.decision[field]) ?? num(r.result?.[field])

// ── the rounds (iOS SKKalipItki · Tur)
export const impulseRounds = (rounds: readonly Round[]) => rounds.filter((r) => r.pattern === 'itki')
/** The campaign's unfinished cards. */
export const runningCards = (rounds: readonly Round[]) => impulseRounds(rounds).filter((r) => !roundEnded(r.state))
/** The call whose decision window is open (the server's gate opens at most one): no choice written. */
export const awaitingCall = (rounds: readonly Round[]): Round | null => [...runningCards(rounds)].reverse().find((r) => visibleOf(r) != null && visibleOf(r)!.yol == null) ?? null
/** The frozen card (pilot frame 3): a running card with its choice written; else the last ended card. */
export function frozenCard(rounds: readonly Round[]): Round | null {
  const awaiting = awaitingCall(rounds)
  const p = [...runningCards(rounds)].reverse().find((r) => r.id !== awaiting?.id && visibleOf(r)?.yol != null)
  if (p) return p
  const ended = impulseRounds(rounds).filter((r) => roundEnded(r.state))
  return ended.length === 0 ? null : ended.reduce((a, b) => (b.seq > a.seq ? b : a))
}
export const cardRefs = (rounds: readonly Round[]): CardRef[] =>
  runningCards(rounds).flatMap((r) => {
    const g = visibleOf(r)
    return g ? [{ sembol: short(g.sym), yon: g.yon, secim: g.yol ?? null, mumSayisi: g.mumSayisi, kayitBekleniyor: g.kayitBekleniyor }] : []
  })

export function Impulse({ lesson, campaign, player }: PatternProps) {
  const setup = lessonSetup(lesson.constants)
  const [selected, setSelected] = useState<string | null>(null)
  const [decisionFailure, setDecisionFailure] = useState<TrainFailure | null>(null)
  // The round the server closed with 409 WINDOW_CLOSED (never the local clock).
  const [closedRound, setClosedRound] = useState<string | null>(null)
  useEffect(() => {
    setSelected(null)
    setDecisionFailure(null)
    setClosedRound(null)
  }, [campaign.id])
  const now = useSecondClock()
  const decide = async (r: Round, path: string) => {
    if (player.busy) return
    setDecisionFailure(null)
    const f = await player.decide(r.id, { yol: path })
    setDecisionFailure(f)
    if (f === 'WINDOW_CLOSED') setClosedRound(r.id)
    if (f == null) playTrain('open')
  }
  return (
    <ImpulseView
      setup={setup}
      info={lessonInfoId(lesson.id)}
      campaignOpen={campaign.state === 'ACIK'}
      rounds={campaign.rounds}
      watch={readWatch(campaign.watch?.p16Izleme)}
      // iOS `okumaHatasi`: only a failed READ — the player also keeps the decision's refusal in `failure` (a 409 / 400 is an
      // answer, said above the keys), so that one never turns the screen OFFLINE.
      readFailed={player.failure != null && player.failure !== decisionFailure}
      selected={selected}
      onSelect={setSelected}
      busy={player.busy}
      closedRound={closedRound}
      decisionFailure={decisionFailure}
      onDecide={(r, p) => void decide(r, p)}
      nowMs={now}
    />
  )
}

export type ImpulseViewProps = {
  setup: Setup
  info?: InfoId
  campaignOpen: boolean
  rounds: readonly Round[]
  watch: WatchRow[] | null
  readFailed: boolean
  selected: string | null
  onSelect: (s: string) => void
  busy: boolean
  closedRound: string | null
  decisionFailure: TrainFailure | null
  onDecide: (r: Round, path: string) => void
  nowMs: number
  /** Draw the real chart (off in the SSR test: it is a live client). */
  chart?: boolean
}

/** The view apart from its state (the SSR test and the vitrin draw the same). */
export function ImpulseView(p: ImpulseViewProps) {
  const w = useWords()
  const { setup } = p
  const awaiting = awaitingCall(p.rounds)
  const frozen = frozenCard(p.rounds)
  const cards = cardRefs(p.rounds)
  const rowOf = (s: string | null) => (s == null ? null : (p.watch?.find((r) => r.sembol === s) ?? null))
  const shown = (awaiting && visibleOf(awaiting) ? short(visibleOf(awaiting)!.sym) : null) ?? p.selected ?? setup.symbols[0] ?? null
  const row = rowOf(shown)
  const forming: Record<string, Measure> = {}
  for (const r of p.watch ?? []) if (r.buMum) forming[r.sembol] = r.buMum
  const m: Mode = mode(p.readFailed, p.watch != null, row != null, awaiting != null)
  const impulses = lastImpulses((p.watch ?? []).map((r) => r.sonItkiler))

  // The chart's impulse card: the awaited one, else the frozen one (same symbol) — range top/bottom data dashed, ▲/▼ amber.
  const chartCard = [awaiting, frozen].find((r) => r != null && visibleOf(r) != null && short(visibleOf(r)!.sym) === shown) ?? null
  const cg = chartCard ? visibleOf(chartCard) : null
  const [top, bottom] = chartCard ? [num(chartCard.decision.ust), num(chartCard.decision.alt)] : [null, null]
  const lines: TrainLine[] = [
    ...(top != null ? [{ id: 'train.p16.ust', price: top, color: palette.data, style: 'dashed' as const, title: '' }] : []),
    ...(bottom != null ? [{ id: 'train.p16.alt', price: bottom, color: palette.data, style: 'dashed' as const, title: '' }] : []),
  ]
  const [mTime, mUp] = cg ? [cg.itkiMumMs / 1000, cg.yon > 0] : [null, null]
  const layers = useMemo(() => (mTime == null || mUp == null ? EMPTY_LAYERS : { ...EMPTY_LAYERS, markers: [{ id: `train.p16.itki.${shown}`, timeSec: mTime, up: mUp, color: palette.gold }] }), [mTime, mUp, shown])

  return (
    <div className="flex flex-col gap-3" data-train-p16 data-p16-mode={p.campaignOpen ? m : 'kapali'}>
      <div className="flex items-center gap-2">
        <span className={LABEL}>{w.t('p16.nobet')}</span>
        <span className="flex-1" />
        <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{(shown ?? '') + w.t('p16.piyasa')}</span>
      </div>
      {p.campaignOpen && (
        <>
          <SymbolTabs symbols={setup.symbols} cards={cards} forming={forming} m={setup.m} shown={shown} onSelect={p.onSelect} w={w} />
          <Triple row={row} w={w} />
        </>
      )}
      {shown && p.chart !== false && <TrainChart symbol={`${shown}USDT`} interval={setup.interval} lines={lines} layers={layers} volume avgVolume={row?.ortHacim ?? null} />}
      {p.campaignOpen && <ModeCard {...p} mode={m} awaiting={awaiting} row={row} impulses={impulses} w={w} />}
      {frozen ? (
        <Card info={p.info} badge={<CallBadge open={p.campaignOpen} round={frozen} w={w} />} label={<span aria-hidden />}>
          <CallBody {...p} round={frozen} live={false} w={w} />
        </Card>
      ) : (
        awaiting == null && p.campaignOpen && <Line>{w.t('p16.cagriYok')}</Line>
      )}
    </div>
  )
}

function ModeCard(p: ImpulseViewProps & { mode: Mode; awaiting: Round | null; row: WatchRow | null; impulses: ReturnType<typeof lastImpulses>; w: Words }) {
  const { w } = p
  switch (p.mode) {
    case 'cevrimdisi':
      // A failed read's reason is on the player's strip (535-a role 5); the card carries only the lesson's OFFLINE word.
      return (
        <Card info={p.info} label={<span aria-hidden />} badge={<Badge tone="amber">{w.t('p07.cevrimdisiKisa')}</Badge>}>
          <p className="text-xs text-fg" data-p16-offline>
            {w.t('p16.cevrimdisi')}
          </p>
        </Card>
      )
    case 'isinma':
      return (
        <Card info={p.info} label={w.t('p16.yukleniyor')}>
          <p className="text-xs text-amber-dim" data-p16-warming>
            {w.t('p16.aralikNotu')}
          </p>
        </Card>
      )
    case 'bekleme':
      return (
        <Card info={p.info} label={w.t('p16.buMum')}>
          <ThisCandle measure={p.row?.buMum ?? null} rangeK={p.setup.rangeK} volK={p.setup.volK} bodyMin={p.setup.bodyMin} impulses={p.impulses} w={w} />
        </Card>
      )
    case 'cagri':
      // Pilot `.cagri` amber edge (the P03 call card's role).
      return p.awaiting ? (
        <Card info={p.info} badge={<CallBadge open={p.campaignOpen} round={p.awaiting} shut={callShut(p.awaiting, p.closedRound, p.nowMs)} w={w} />} label={<span aria-hidden />} className="!border-gold">
          <CallBody {...p} round={p.awaiting} live w={w} />
        </Card>
      ) : null
  }
}

/** The card badge (the P03 role): a decision awaited amber ● · a choice written (being scored) or a shut window (issue 435, the
 *  keys' gate) muted WAITING · an ended card has none (its bottom line says the result). */
export function CallBadge({ open, round, shut = false, w }: { open: boolean; round: Round; shut?: boolean; w: Words }) {
  if (!open || roundEnded(round.state)) return null
  const deciding = visibleOf(round)?.yol == null && !shut
  return (
    <Badge tone={deciding ? 'amber' : 'dim'} dot={deciding}>
      {w.t('durum.bekliyor')}
    </Badge>
  )
}

const KEY = 'flex min-h-11 w-full items-center justify-center rounded-md border px-3 text-xs font-bold tracking-[0.2em] shadow-[0_4px_0_var(--color-key-shadow)] disabled:shadow-none'
export const KEY_CLASS: Readonly<Record<KeyRole, string>> = {
  secilebilir: 'border-amber bg-amber/10 text-amber enabled:hover:bg-amber/20',
  secildi: 'border-amber bg-amber/10 text-amber',
  dogru: 'border-data bg-data/10 text-data',
  secildiVeDogru: 'border-data bg-data/10 text-data',
  soluk: 'border-line text-amber-dim',
}

/** The call card body (pilot `tpl-cagri` :329-351 · `fillCall` :665-687): «IMPULSE ↑ BTC» · countdown · the call line · the amber
 *  bar · «IMPULSE · 3 OF 3» + UP/DOWN · three measures · the close line · the four paths stacked · the bottom line. */
/** issue 432 decision A key gate (P03 · P16 · P18 one gate): the server closed it with 409, or the Train clock reached `sonKararMs`. */
export const callShut = (t: Round, closedRound: string | null, nowMs: number) => closedRound === t.id || windowShut(visibleOf(t)?.sonKararMs ?? null, nowMs)

export function CallBody(p: ImpulseViewProps & { round: Round; live: boolean; w: Words }) {
  const { round: t, live, w } = p
  const g = visibleOf(t)
  const left = live && g ? (g.sonKararMs - p.nowMs) / 1000 : null
  const shut = live && callShut(t, p.closedRound, p.nowMs)
  const secim = g?.yol ?? str(t.result?.secim)
  const resultPath = str(t.result?.yol)
  const isVoid = t.state === 'VOID'
  const reason = str(t.result?.void)
  const candles = g?.mumSayisi ?? 0
  const recordWait = g?.kayitBekleniyor ?? false
  const a = alt(secim, isVoid, reason, resultPath, typeof t.result?.isabet === 'boolean' ? t.result.isabet : null, candles, recordWait)
  const k = kap(secim, isVoid, reason, resultPath, num(t.result?.j), candles, recordWait, p.setup.m)
  const tw = useTrainWords()
  return (
    <div className="flex flex-col gap-2" data-p16-call={live ? 'open' : 'frozen'}>
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-sm text-fg">{g ? callTitle(g.yon, g.sym, w) : '—'}</span>
        <span className="flex-1" />
        {/* No `sonKararMs` → «—»; otherwise it stops at 0:00 (535-a countdown role). */}
        {live && (
          <span className={`shrink-0 text-lg font-bold tabular-nums ${countdownClass(left)}`} data-p16-left aria-label={left == null ? undefined : leftSpoken(left)}>
            {left == null ? '—' : leftText(left)}
          </span>
        )}
      </div>
      {g && <p className="text-xs text-fg">{callLine(g.itkiMumMs, g.yon, priceOf(t, 'kapanis'), priceOf(t, 'alt'), priceOf(t, 'ust'), w)}</p>}
      {live && <Gauge ratio={callRatio(left, p.setup.callS)} role="amber" size="ince" />}
      {g && <MeasureBlock g={g} kapLine={kapText(k, p.setup.m, w)} w={w} />}
      {shut ? (
        <Line>{tw.failure('WINDOW_CLOSED')}</Line>
      ) : (
        <>
          {live && p.decisionFailure && p.decisionFailure !== 'WINDOW_CLOSED' && (
            <FailureLine failure={p.decisionFailure} tone={p.decisionFailure === 'INVALID_DECISION' ? 'loss' : 'dim'}>
              {tw.failure(p.decisionFailure)}
            </FailureLine>
          )}
          {/* Four paths stacked, full width (535-a T · pilot `.tuslar` column), no default. */}
          <div className="flex flex-col gap-2">
            {PATHS.map((y) => {
              const role = keyRole(y, g?.yol ?? null, resultPath)
              const open = live && !p.busy && g?.yol == null
              return (
                <button key={y} type="button" disabled={!open} aria-pressed={role === 'secildi' || role === 'secildiVeDogru'} onClick={() => p.onDecide(t, y)} className={`${KEY} ${KEY_CLASS[role]}`} data-p16-key={y} data-p16-key-role={role}>
                  <span className="truncate">{pathFull(y, w)}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
      {!(shut && a.kind === 'talimat') && (
        <p className={`text-xs ${ROLE_TEXT[altRole(a)]}`} data-p16-alt={a.kind}>
          {altText(a, p.setup.m, w)}
        </p>
      )}
    </div>
  )
}

/** «IMPULSE · 3 OF 3» + the UP/DOWN badge (data / loss, the P03 side badge's role) · three measures (the server's `ol`, no ✓) ·
 *  the close line (pilot `c-kap` :341, muted, one line). */
function MeasureBlock({ g, kapLine, w }: { g: ItkiGorunurDurum; kapLine: string; w: Words }) {
  const o = callMeasures(g.ol, w.lang)
  const up = g.yon > 0
  return (
    <div className="flex flex-col gap-1.5" data-p16-measures>
      <div className="flex items-center gap-2">
        <span className={LABEL}>{w.t('p16.cagri.olcu')}</span>
        <span className="flex-1" />
        <span className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${up ? 'bg-data' : 'bg-ember'}`} data-p16-side={up ? 'up' : 'down'}>
          {up ? w.t('p16.yukari') : w.t('p16.asagi')}
        </span>
      </div>
      <MeasureRow label={w.t('p16.olcu.aralik')} value={o.aralik} />
      <MeasureRow label={w.t('p16.olcu.hacim')} value={o.hacim} />
      <MeasureRow label={w.t('p16.olcu.govde')} value={o.govde} />
      <span className="truncate text-xs text-amber-dim" data-p16-kap>
        {kapLine}
      </span>
    </div>
  )
}

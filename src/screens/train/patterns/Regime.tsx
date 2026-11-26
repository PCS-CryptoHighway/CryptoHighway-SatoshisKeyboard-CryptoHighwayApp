// P09 `rejim` «Trend or Range» — the web twin of iOS SKKalipRejim + SKP09Parcalari (P09-PLAN §3 I-P09a; pilot
// P09-T012 frame 1 counter + frame 2 (the live round) + frame 3 (your read and its window)). Campaign = 1 round = MAXO reads.
// Before the lock the box comes from the SERVER's preview (`GET /sefer/:id/onizleme`: the last 16 closed 15m candles' edges ·
// ATR · bar times · the lock gate); TREND / RANGE → `POST /sefer/:id/tur {rejim, kutuSonMumMs}` (the box seen = the box
// locked, S7). 409 BOX_CHANGED (KAPANIS · OTURUYOR) → one line + the preview is read again; a 400 refusal (MAXO · SPACE ·
// HAZIR_DEGIL · TUR_DOLU) → its reason line. After the lock everything from `gorunurDurum`: box, ATR, thresholds, measures,
// `k` / `pencereMum`, position, result, event. The client computes nothing (KARAR 61) and makes nothing up (KARAR 97):
// OFFLINE → the lock is closed, a price is «—».
// RHYTHM (§3 lesson 6 · T12): the preview only while mounted + the tab in front: on opening, once at each
// `sonrakiKapanisMs`, after a lock and after BOX_CHANGED. `GET /sefer` every 15 s while a read runs (iOS the player's
// `tazelemeRitmi`). Coming back to the tab reads both again. Countdowns are drawn from the device clock (as every web Train
// view; iOS reads SKTrainZaman), they send no request.
import { trainNow } from '../../../core/clock'
import { useEffect, useRef, useState } from 'react'
import { fetchPreview, roundEnded, trainFailure, type Round, type TrainFailure } from '../../../api/train'
import { useTranslation } from '../../../i18n'
import { currentRound, playTrain } from '../../../store/sunucu/train'
import { palette } from '../../../theme/palette'
import { TrainChart, type Band as ChartBand, type TrainChartApi, type TrainLine } from '../chart/TrainChart'
import { EMPTY_LAYERS } from '../chart/layers'
import { TICK_MS, intervalSeconds, retryAfterMs } from '../chart/sunum'
import { Card, FailureLine, lang, lessonInfoId, useTrainWords } from '../parts'
import { sentenceText } from '../scorecard/TeacherLine'
import { Segments } from '../widgets/Segments'
import { TrainToast, type TrainToastContent } from '../widgets/TrainToast'
import type { PatternProps } from '.'
import { PatternSkeleton } from '.'
import { useSecondClock } from './BreakoutParts'
import {
  DECISIONS,
  appWords,
  atrText,
  bandOpacity,
  bands,
  boxText,
  counterCells,
  decisionText,
  focus,
  latest,
  list,
  lockBody,
  maxoOf,
  newResults,
  positionText,
  priceText,
  readPreview,
  readVisible,
  reason,
  reasonText,
  refreshWait,
  refusalText,
  right,
  role,
  running,
  runningCell,
  serverFailure,
  serverFailureText,
  shareText,
  slotsText,
  sound,
  spaceTarget,
  stateText,
  symbolOf,
  trace,
  windowShare,
  clockText,
  labelSpot,
  type Band,
  countText,
  left,
  leftSpoken,
  type Decision,
  type Interval,
  type Preview,
  type Read,
  type Reason,
  type Role,
  type ServerFailure,
  type State,
  type Visible,
  type Words,
} from './regime/sunum'

/** iOS `SKKalipRejim.kalip`: the read rhythm while a read runs (the player's `tazelemeRitmi`). */
export const READ_REFRESH_SEC = 15
const ROLE_TEXT: Readonly<Record<Role, string>> = { kazanc: 'text-amber', zarar: 'text-ember', veri: 'text-data', soluk: 'text-amber-dim' }

function useInFront(): boolean {
  const [f, setF] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    const on = () => setF(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return f
}
const useWords = (): Words => {
  useTranslation('train')
  return appWords(lang())
}

/** The P09 round of the campaign (campaign = 1 round, KARAR 39): the latest. */
const roundOf = (r: Round | null) => (r && r.pattern === 'rejim' ? r : null)

export function Regime({ lesson, campaign, player }: PatternProps) {
  const symbol = symbolOf(lesson.constants)
  if (!symbol) return <PatternSkeleton />
  return <Rejim key={campaign.id} lesson={lesson} campaign={campaign} player={player} symbol={symbol} />
}

function Rejim({ lesson, campaign, player, symbol }: PatternProps & { symbol: string }) {
  const front = useInFront()
  const round = roundOf(currentRound(campaign))
  const g = round ? readVisible(round.visible) : null
  const open = campaign.state === 'ACIK'
  const [preview, setPreview] = useState<Preview | null>(null)
  const [unreadable, setUnreadable] = useState(false)
  const [serverFail, setServerFail] = useState<ServerFailure | null>(null)
  // Reads the preview again from scratch (a lock · BOX_CHANGED · the tab's return).
  const [tick, setTick] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const [interval, setInterval_] = useState<Interval>('15m')
  const [toast, setToast] = useState<TrainToastContent | null>(null)
  // The event diff's previous trace (null on opening → no old event plays; leaving the tab = reopening, KARAR 143).
  const previous = useRef<Record<string, State> | null>(null)

  // The preview rhythm: only an open campaign, in front; the next read at the server's next 15m close.
  const previewOn = open && front
  useEffect(() => {
    if (!previewOn) return
    const c = new AbortController()
    let timer: number | null = null
    let tries = 0
    const run = async () => {
      const r = await fetchPreview(campaign.id, {}, readPreview, c.signal)
      if (c.signal.aborted) return
      let wait: number
      if (r.ok) {
        setPreview(r.data)
        setUnreadable(false)
        setServerFail(null)
        tries = 0
        wait = refreshWait(r.data.sonrakiKapanisMs, trainNow(), 0) * 1_000
      } else {
        const f = trainFailure(r)
        if (f === 'account' || f === 'notFound' || f === 'closed' || f === 'CAMPAIGN_CLOSED' || f === 'notReady') return
        setPreview(null)
        // d1 Z3 (KARAR 97): the server answered (429 · 4xx · 5xx) → not OFFLINE, its own line; only an unreached server is OFFLINE.
        if (r.status != null) {
          setUnreadable(false)
          setServerFail(serverFailure(r.status))
        } else {
          setUnreadable(true)
          setServerFail(null)
        }
        tries += 1
        wait = retryAfterMs(r.status === 429 ? 'limited' : 'error', tries) ?? 30_000
      }
      timer = window.setTimeout(() => void run(), wait)
    }
    void run()
    return () => {
      c.abort()
      if (timer != null) window.clearTimeout(timer)
    }
  }, [previewOn, campaign.id, tick])

  // `GET /sefer` every READ_REFRESH_SEC while a read runs (in front); a failed read ends it; the tab's return reads again.
  const anyRunning = g?.okumalar.some(running) ?? false
  useEffect(() => {
    if (!anyRunning || !front) return
    let stopped = false
    const id = window.setInterval(() => {
      if (stopped) return
      void player.refresh().then((ok) => {
        if (!ok) {
          stopped = true
          window.clearInterval(id)
        }
      })
    }, READ_REFRESH_SEC * 1_000)
    return () => {
      stopped = true
      window.clearInterval(id)
    }
  }, [anyRunning, front, round?.id])
  const wasFront = useRef(front)
  useEffect(() => {
    if (front && !wasFront.current && round != null) void player.refresh()
    if (!front) {
      previous.current = null
      setToast(null)
    }
    wasFront.current = front
  }, [front])

  // Events (KARAR 143): a running read that got its result → the server's sentence as a toast + the catalog sound, once;
  // the result that closes the round leaves its sound to the player's round sound (no double sound, the P04 rule).
  const reads = g?.okumalar ?? []
  const traceKey = JSON.stringify(g ? trace(reads) : null)
  useEffect(() => {
    const next = g ? trace(reads) : null
    const fresh = latest(newResults(previous.current, reads))
    previous.current = next
    if (!fresh || !front) return
    const text = fresh.olay ? sentenceText(fresh.olay, lesson.resultSentences) : null
    if (text) setToast({ id: `${fresh.id}·${fresh.st}`, text })
    if (round && roundEnded(round.state)) return
    playTrain(sound(fresh))
  }, [traceKey])

  const lock = async (r: Decision) => {
    const body = lockBody(r, preview)
    if (busy || !body) return
    setBusy(true)
    setFailure(await player.openRound('rejim', body))
    setBusy(false)
    // After a lock and after BOX_CHANGED the gate / box are read again (SPACE · MAXO · a new box).
    setTick((n) => n + 1)
  }

  return (
    <RegimeView
      maxo={maxoOf(lesson.constants)}
      symbol={symbol}
      campaignOpen={open}
      hasRound={round != null}
      g={g}
      preview={preview}
      unreadable={unreadable}
      serverFail={serverFail}
      interval={interval}
      onInterval={setInterval_}
      busy={busy}
      onLock={(r) => void lock(r)}
      failure={failure}
      refusal={player.refusal ?? null}
      refusalDetails={player.refusalDetails ?? null}
      info={lessonInfoId(lesson.id)}
      toast={toast}
      onToastDone={(id) => setToast((c) => (c?.id === id ? null : c))}
    />
  )
}

export type RegimeViewProps = {
  maxo: number | null
  symbol: string
  campaignOpen: boolean
  hasRound: boolean
  g: Visible | null
  preview: Preview | null
  unreadable: boolean
  serverFail: ServerFailure | null
  interval: Interval
  onInterval: (i: Interval) => void
  busy: boolean
  onLock: (r: Decision) => void
  failure: TrainFailure | null
  refusal: string | null
  refusalDetails: Record<string, unknown> | null
  info?: ReturnType<typeof lessonInfoId>
  toast: TrainToastContent | null
  onToastDone: (id: string) => void
  // The countdowns' clock (the vitrin pins it); absent → the device clock.
  nowMs?: number
}

// Frames 1–3 as drawn: what the state says, nothing fetched here (the vitrin and the SSR test draw it from the iOS
// fixture and the Server's own functions).
export function RegimeView(p: RegimeViewProps) {
  const w = useWords()
  const zs = p.g?.okumalar ?? []
  const offline = p.unreadable || p.preview?.neden === 'OFFLINE'
  const f = focus(zs)
  const lines: TrainLine[] =
    f && running(f)
      ? [
          { id: 'train.p09.trendUst', price: f.trendUst, color: palette.accentDim, style: 'dashed', title: w.t('p09.trendUst') },
          { id: 'train.p09.trendAlt', price: f.trendAlt, color: palette.accentDim, style: 'dashed', title: w.t('p09.trendAlt') },
        ]
      : []
  const api = useRef<TrainChartApi | null>(null)
  const chartBox = useRef<HTMLDivElement | null>(null)
  const all = bands(p.preview, zs, p.interval, offline)
  const draft = all.find((b) => b.draft) ?? null
  const chartBands: ChartBand[] = all.map((b) => ({
    id: b.id,
    top: b.top,
    bottom: b.bottom,
    color: palette.data,
    opacity: bandOpacity(b),
    label: b.draft ? w.t('p09.kutuEtiketi') : null,
    startSec: b.startSec,
  }))
  // d1 Z5: an open campaign without a round (before the first lock) → zero reads is an honest count (pilot 0/3).
  const counter = p.g?.sayac ?? (p.campaignOpen && !p.hasRound ? { acik: 0, puanlanan: 0, dogru: 0 } : null)
  return (
    <div className="flex flex-col gap-3" data-train-p09>
      <CounterRow cells={counterCells(counter, p.maxo, w)} w={w} />
      <Segments
        items={[
          { value: '15m' as Interval, label: w.t('p09.segment.15m') },
          { value: '1h' as Interval, label: w.t('p09.segment.1h') },
        ]}
        selected={p.interval}
        onSelect={p.onInterval}
      />
      <div className="relative" ref={chartBox}>
        <TrainChart symbol={p.symbol} interval={p.interval} lines={lines} layers={chartBands.length ? { ...EMPTY_LAYERS, bands: chartBands } : EMPTY_LAYERS} onApi={(a) => (api.current = a)} />
        {draft && <DraftLabel band={draft} interval={p.interval} api={api} box={chartBox} text={w.t('p09.kutuEtiketi')} />}
        <div className="pointer-events-none absolute inset-x-0 top-3 z-40">
          <TrainToast content={p.toast} onDone={p.onToastDone} />
        </div>
      </div>
      {p.campaignOpen && <LockPanel {...p} offline={offline} w={w} />}
      <ReadList g={p.g} nowMs={p.nowMs} w={w} info={p.info} />
      {f ? <ReadDetail read={f} waiting={p.g?.bekliyor ?? null} w={w} /> : <p className="text-xs text-amber-dim">{w.t('p09.ipucu')}</p>}
      <p className="text-xs text-amber-dim">{w.t('p09.kuralOzet')}</p>
    </div>
  )
}

// The draft box's «LAST 4H» label inside the band (pilot `plot` :465) — drawn by the lesson over the chart, from the chart's
// own scale (`onApi`), read again at the chart's tick rate; TrainChart's inside is not touched (its layer keeps the off-screen
// «↑/↓» edge label, iOS SKTrainGrafigi). The band off the price area → no label here.
function DraftLabel({ band, interval, api, box, text }: { band: Band; interval: Interval; api: React.RefObject<TrainChartApi | null>; box: React.RefObject<HTMLDivElement | null>; text: string }) {
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const read = () => {
      const a = api.current
      const iv = intervalSeconds(interval)
      const s = a && band.startSec != null && iv ? labelSpot(a.x(band.startSec), a.x(band.startSec - iv), a.y(band.top), a.y(band.bottom), box.current?.clientHeight ?? 0) : a ? labelSpot(null, null, a.y(band.top), a.y(band.bottom), box.current?.clientHeight ?? 0) : null
      setSpot((o) => (o?.x === s?.x && o?.y === s?.y ? o : s))
    }
    read()
    const id = window.setInterval(read, TICK_MS)
    return () => window.clearInterval(id)
  }, [band.top, band.bottom, band.startSec, interval])
  if (!spot) return null
  return (
    <span className="pointer-events-none absolute z-20 -translate-y-full text-[9px] font-bold leading-none text-data" style={{ left: spot.x, top: spot.y }} data-p09-band-label>
      {text}
    </span>
  )
}

// Pilot frame 1 `OPEN READS n/3 · SCORED · READ RIGHT r/n` — from `gorunurDurum.sayac`; no campaign / round → «—».
function CounterRow({ cells, w }: { cells: [string, string, string]; w: Words }) {
  const labels = [w.t('p09.sayac.acik'), w.t('p09.puanlanan'), w.t('p09.dogruOkuma')]
  return (
    <div className="grid grid-cols-3 gap-2" data-p09-counter>
      {labels.map((l, i) => (
        <div key={l} className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{l}</span>
          <span className="truncate text-xs tabular-nums text-fg">{cells[i]}</span>
        </div>
      ))}
    </div>
  )
}

// Frame 2 · the lock panel: BOX · «x OF 3 FREE» · LAST 4H · ATR · the reason line (or the question) · the rule key · the
// decision's answer ABOVE the buttons (554 · rule 5) · TREND / RANGE.
function LockPanel(p: RegimeViewProps & { offline: boolean; w: Words }) {
  const { w } = p
  const s: Reason | null = p.serverFail == null ? reason(p.preview, p.unreadable) : { kind: 'waiting' }
  const slots = slotsText(p.g?.sayac.serbest ?? null, p.maxo, w)
  const keepsScore = s?.kind === 'gate' && s.neden === 'OFFLINE' && (p.g?.okumalar.some(running) ?? false)
  const answer = p.failure ? refusalText(p.failure, p.refusal, p.refusalDetails?.kalanMum, w) : null
  const on = s == null && !p.busy && !p.offline
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3" data-p09-lock={s == null ? 'open' : s.kind === 'gate' ? s.neden : 'waiting'}>
      {p.g?.bekliyor === 'KAYIT_BEKLENIYOR' && (
        <p role="status" className="text-xs text-gold">
          {w.t('p09.kayitBekleniyor')}
        </p>
      )}
      <div className="flex items-baseline gap-2">
        <span className="shrink-0 text-[10px] font-bold tracking-[0.12em] text-data">{w.t('p09.kutu')}</span>
        <span className="min-w-0 truncate text-xs tabular-nums text-fg">{p.preview?.kutu ? boxText(p.preview.kutu.ust, p.preview.kutu.alt, w) : '—'}</span>
        <span className="flex-1" />
        {slots && <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{slots}</span>}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p09.kutuEtiketi')}</span>
        <span className="flex-1" />
        <span className="shrink-0 text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{`ATR ${p.preview?.atr != null ? priceText(p.preview.atr, w) : '—'}`}</span>
      </div>
      {p.serverFail ? (
        <p role="status" className="text-xs text-gold">
          {serverFailureText(p.serverFail, w)}
        </p>
      ) : keepsScore ? (
        // d1 Z9: a locked read while OFFLINE keeps its score (the catalog's own line).
        <p role="status" className="text-xs text-gold">
          {w.t('p09.kilit.offlineKorunur')}
        </p>
      ) : (
        <ReasonLine s={s} nowMs={p.nowMs} w={w} />
      )}
      <RuleKey w={w} />
      {answer ? (
        <p role="status" className={`text-xs ${answer.loss ? 'text-ember' : 'text-amber-dim'}`} data-p09-answer={p.failure}>
          {answer.text}
        </p>
      ) : (
        p.failure && <Failure failure={p.failure} />
      )}
      <div className="flex gap-2">
        {DECISIONS.map((r) => (
          <button
            key={r}
            type="button"
            disabled={!on}
            aria-busy={p.busy}
            onClick={() => p.onLock(r)}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-md border border-amber bg-amber/10 px-3 text-xs font-bold tracking-[0.2em] text-amber enabled:hover:bg-amber/20 disabled:opacity-60"
            data-p09-decision={r}
          >
            <span className="truncate">{p.busy ? w.t('p09.kilitleniyor') : decisionText(r, w)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function Failure({ failure }: { failure: TrainFailure }) {
  const tw = useTrainWords()
  return (
    <FailureLine failure={failure} tone={failure === 'INVALID_DECISION' ? 'loss' : 'dim'}>
      {tw.failure(failure)}
    </FailureLine>
  )
}

// In-between state 2: the lock closed + its reason (SPACE: a countdown to the server's `sonrakiKilitMs`); open → the question.
function ReasonLine({ s, nowMs, w }: { s: Reason | null; nowMs?: number; w: Words }) {
  if (s == null) return <p className="text-xs text-fg">{w.t('p09.soru')}</p>
  const text = reasonText(s, w)
  const target = spaceTarget(s)
  return (
    <>
      {text && (
        <p role="status" className="text-xs text-gold">
          {text}
        </p>
      )}
      {target != null && <Countdown target={target} nowMs={nowMs} />}
    </>
  )
}
function Countdown({ target, nowMs }: { target: number; nowMs?: number }) {
  const clock = useSecondClock()
  const now = nowMs ?? clock
  return (
    <span className="text-lg font-bold tabular-nums text-gold" aria-label={leftSpoken(target, now)} data-p09-countdown>
      {left(target, now)}
    </span>
  )
}

// Pilot `.kural`: INSIDE = RANGE · 1 ATR OUT = TREND · BETWEEN = UNDECIDED + «no score» (§4 S3 (b)).
function RuleKey({ w }: { w: Words }) {
  const cols: [string, string][] = [
    [w.t('p09.kural.iceride'), decisionText('YATAY', w)],
    [w.t('p09.kural.disari'), decisionText('TREND', w)],
    [w.t('p09.kural.arasi'), stateText('mixed', w)],
  ]
  return (
    <div className="flex flex-col gap-1.5" data-p09-rule>
      <div className="grid grid-cols-3 gap-1.5">
        {cols.map(([a, b]) => (
          <div key={a} className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[10px] tracking-[0.15em] text-amber-dim">{`${a} =`}</span>
            <span className="truncate text-xs text-fg">{b}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-amber-dim">{w.t('p09.kural.puanYok')}</p>
    </div>
  )
}

/** The result badge (iOS SKP09Rozet): right = gain · wrong = loss · UNDECIDED / VOID muted · running data. */
function ResultBadge({ read, w }: { read: Read; w: Words }) {
  return <span className={`shrink-0 text-[10px] font-bold tracking-[0.12em] ${ROLE_TEXT[role(read)]}`}>{stateText(read.st, w)}</span>
}
/** The window progress «k / pencereMum» as a bar (both numbers the server's; the width is drawing only; iOS SKP09Ilerleme
 *  always fills in the data role). */
function WindowBar({ k, of, className = '' }: { k: number; of: number; className?: string }) {
  return (
    <div className={`h-1 overflow-hidden rounded-full bg-line ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={of} aria-valuenow={Math.min(k, of)}>
      <div className="h-full origin-left rounded-full bg-data" style={{ transform: `scaleX(${windowShare(k, of)})` }} />
    </div>
  )
}

// The read list (pilot `.zr`, at most 3): «#n» · box · YOUR READ · the state (STARTS hh:mm · k/16 · position · the bar, or
// the result badge); empty → the pilot's dashed frame.
function ReadList({ g, nowMs, w, info }: { g: Visible | null; nowMs?: number; w: Words; info?: ReturnType<typeof lessonInfoId> }) {
  const zs = list(g?.okumalar ?? [])
  return (
    <Card label={w.t('p09.okumalarin')} info={info}>
      {zs.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line px-3 py-4 text-center" data-p09-empty>
          <span className="text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p09.henuzYok')}</span>
          <span className="text-xs text-amber-dim">{w.t('p09.bos')}</span>
        </div>
      ) : (
        <div className="flex flex-col">
          {zs.map((z) => (
            <ReadRow key={z.id} read={z} recordPending={g?.bekliyor === 'KAYIT_BEKLENIYOR'} nowMs={nowMs} w={w} />
          ))}
        </div>
      )}
    </Card>
  )
}
function ReadRow({ read: z, recordPending, nowMs, w }: { read: Read; recordPending: boolean; nowMs?: number; w: Words }) {
  return (
    <div className="flex items-center gap-2 py-1.5" data-p09-read={z.st}>
      <span className={`shrink-0 text-[10px] font-bold tracking-[0.12em] ${running(z) ? 'text-data' : 'text-amber-dim'}`}>{`#${z.n}`}</span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-xs tabular-nums text-fg">{boxText(z.ust, z.alt, w)}</span>
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{decisionText(z.rejim, w)}</span>
      </div>
      <span className="flex-1" />
      {running(z) ? (
        <div className="flex shrink-0 flex-col items-end gap-1">
          {recordPending ? <span className="text-[10px] tracking-[0.15em] text-amber-dim" data-p09-pending>—</span> : <RunningCell read={z} nowMs={nowMs} w={w} />}
          <WindowBar k={z.k} of={z.pencereMum} className="w-[72px]" />
        </div>
      ) : (
        <ResultBadge read={z} w={w} />
      )}
    </div>
  )
}
function RunningCell({ read, nowMs, w }: { read: Read; nowMs?: number; w: Words }) {
  const clock = useSecondClock()
  return <span className="truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{runningCell(read, nowMs ?? clock, w)}</span>
}

// Pilot frame 3 (your read + its window): LOCKED hh:mm · RIGHT / WRONG · YOUR READ · BOX HEIGHT · DIRECTION SHARE ·
// FAKE-OUTS · WINDOW k/16 · PRICE VS BOX or LAST CLOSE VS BOX · TREND ABOVE / BELOW. The measures were frozen on the server at the lock.
export function ReadDetail({ read: z, waiting, w }: { read: Read; waiting: Visible['bekliyor']; w: Words }) {
  const live = running(z)
  const record = live && waiting === 'KAYIT_BEKLENIYOR'
  const ok = right(z)
  const r = role(z)
  const row = (label: string, value: string) => (
    <div className="flex items-baseline gap-2">
      <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className="flex-1" />
      <span className="shrink-0 text-xs tabular-nums text-fg">{value}</span>
    </div>
  )
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3" data-p09-detail={z.st}>
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{`#${z.n} · ${w.t('p09.kilitli')} ${clockText(z.lockT)}`}</span>
        <span className="flex-1" />
        {ok != null && <span className={`shrink-0 text-[10px] font-bold tracking-[0.12em] ${ok ? 'text-amber' : 'text-ember'}`}>{w.t(ok ? 'p09.dogru' : 'p09.yanlis')}</span>}
        <ResultBadge read={z} w={w} />
      </div>
      {z.st === 'mixed' && <p className="text-xs text-amber-dim">{w.t('p09.mixedAciklama')}</p>}
      {row(w.t('p09.okuman'), decisionText(z.rejim, w))}
      {row(w.t('p09.kutu'), boxText(z.ust, z.alt, w))}
      {row(w.t('p09.kutuYuksekligi'), atrText(z.yukseklikAtr, w))}
      {row(w.t('p09.yonPayi'), shareText(z.yonPayi, w))}
      {row(w.t('p09.sahteKirilim'), record ? '—' : countText(z.sahte, w))}
      <div className="flex flex-col gap-1">
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p09.pencere')}</span>
        <span className={`truncate text-lg font-bold tabular-nums ${ROLE_TEXT[r]}`}>{record ? '—' : `${Math.min(z.k, z.pencereMum)} / ${z.pencereMum}`}</span>
        <WindowBar k={z.k} of={z.pencereMum} />
      </div>
      {row(live ? w.t('p09.fiyatKutu') : w.t('p09.sonKapanisKutu'), positionText(live ? z.konum : z.sonKonum, w))}
      {row(w.t('p09.trendUst'), priceText(z.trendUst, w))}
      {row(w.t('p09.trendAlt'), priceText(z.trendAlt, w))}
      {live && waiting === 'PUANLANIYOR' && z.k >= z.pencereMum && <p className="text-xs text-gold">{w.t('p09.puanlaniyor')}</p>}
    </section>
  )
}

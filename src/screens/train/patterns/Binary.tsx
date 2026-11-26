// P10 `ikili` «Correlation: moving together» — the web twin of iOS SKKalipIkili + SKP10Parcalari (P10-PLAN §3 I-P10a;
// pilot P10-Y014 frame 1 counter + frame 2 (pair picker · two lines · guess slider · lock) + frame 3 (the measure area)).
// Frames 4–5 (the round card) are I-P10b: SCORECARD_SECTIONS.P10 stays null (the common scorecard) until its own slice.
// Campaign = 1 round = ROUND measured guesses. Before the lock only the two normalised lines (`GET /sefer/:id/onizleme?a=&b=`;
// no measure, §4 S8); LOCK GUESS → `POST /sefer/:id/tur {a, b, pencereMs, tahminAdim}` (one builder, BinaryParts `lockBody`).
// 409 PENCERE_ESKI → one line + the preview is read again (the slider is kept); a 400 refusal → its reason line. After the
// lock everything from `gorunurDurum`. The client computes nothing (KARAR 61) and makes nothing up (KARAR 97): OFFLINE →
// the lock is closed, a price is «—», the open draft is kept.
// RHYTHM (§3 lesson 8 · T12): the preview only while mounted + the tab in front: when the pair changes, after a lock and
// after PENCERE_ESKI, and once past the UTC day edge (`pencereMs + IVMS`). No running event; while a guess waits for its
// record `GET /sefer` every 15 s (iOS the player's `tazelemeRitmi`). Coming back to the tab reads both again.
// IN-BETWEEN STATE 5 (K2): the lock sent → the key busy, its word «LOCKING…» (the catalog's `p10.kilitleniyor`).
import { trainNow } from '../../../core/clock'
import { useEffect, useRef, useState } from 'react'
import { fetchPreview, roundEnded, trainFailure, type Round, type TrainFailure } from '../../../api/train'
import { useTranslation } from '../../../i18n'
import { currentRound, playTrain } from '../../../store/sunucu/train'
import { retryAfterMs } from '../chart/sunum'
import { TwoLines } from '../chart/TwoLines'
import { FailureLine, lang, usePatternBadge, useTrainWords } from '../parts'
import { sentenceText } from '../scorecard/TeacherLine'
import { TrainToast, type TrainToastContent } from '../widgets/TrainToast'
import type { PatternProps } from '.'
import { PatternSkeleton } from '.'
import {
  p10Badge,
  CounterRow,
  GuessRow,
  GuessSlider,
  MeasureArea,
  PairPicker,
  ROLE_TEXT,
  appWords,
  clock,
  focus,
  list,
  lockBody,
  newResults,
  pairText,
  previewQuery,
  readPreview,
  readVisible,
  reason,
  reasonRole,
  reasonText,
  refreshWaitSec,
  refusalText,
  sound,
  trace,
  verticals,
  wholeText,
  windowLine,
  windows,
  type Counter,
  type GuessState,
  type Preview,
  type Visible,
  type Words,
} from './BinaryParts'
import { appWords as regimeWords, serverFailure, serverFailureText, type ServerFailure } from './regime/sunum'

/** iOS: the read rhythm while a guess waits for its record (the player's `tazelemeRitmi`). */
export const WAIT_REFRESH_SEC = 15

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

type Constants = PatternProps['lesson']['constants']
const text = (k: Constants, n: string) => (typeof k[n]?.value === 'string' ? (k[n]!.value as string) : null)
const number = (k: Constants, n: string) => (typeof k[n]?.value === 'number' && Number.isFinite(k[n]!.value) ? (k[n]!.value as number) : null)
const whole = (k: Constants, n: string) => {
  const v = number(k, n)
  return v != null && Number.isInteger(v) ? v : null
}
/** The lesson's playable constants (iOS `body`: STEP · NMAX · IVMS and both coin lists, else the skeleton). */
export function lessonSetup(k: Constants) {
  const step = number(k, 'STEP')
  const nmax = whole(k, 'NMAX')
  const ivms = number(k, 'IVMS')
  const firsts = list(text(k, 'A_SYMS'))
  const seconds = list(text(k, 'B_SYMS'))
  if (step == null || nmax == null || ivms == null || firsts.length === 0 || seconds.length === 0) return null
  return { step, nmax, ivms, firsts, seconds, ws: windows(text(k, 'PENCERELER')), cap: whole(k, 'DENEME_TAVANI'), roundSize: number(k, 'ROUND') ?? 0 }
}
export type Setup = NonNullable<ReturnType<typeof lessonSetup>>

/** The P10 round of the campaign (campaign = 1 round, KARAR 39): the latest. */
const roundOf = (r: Round | null) => (r && r.pattern === 'ikili' ? r : null)

export function Binary({ lesson, campaign, player }: PatternProps) {
  const setup = lessonSetup(lesson.constants)
  if (!setup) return <PatternSkeleton />
  return <Ikili key={campaign.id} lesson={lesson} campaign={campaign} player={player} setup={setup} />
}

function Ikili({ lesson, campaign, player, setup }: PatternProps & { setup: Setup }) {
  const front = useInFront()
  const round = roundOf(currentRound(campaign))
  const g = round ? readVisible(round.visible) : null
  const open = campaign.state === 'ACIK'
  const [a, setA] = useState<string | null>(null)
  const [b, setB] = useState<string | null>(null)
  const [stepValue, setStep] = useState<number | null>(null)
  const [touched, setTouched] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [unreadable, setUnreadable] = useState(false)
  // The server answered but it could not be read (429 · 4xx · 5xx) — not OFFLINE, its own line (P09 d1 Z3).
  const [serverFail, setServerFail] = useState<ServerFailure | null>(null)
  const [tick, setTick] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  // The server's last live prices (coin → price, the preview's `canli`); an unknown coin «—».
  const [prices, setPrices] = useState<Record<string, number>>({})
  const [toast, setToast] = useState<TrainToastContent | null>(null)
  // X252: the badge tells the state of the pair price on screen (BinaryView's own OFFLINE rule).
  usePatternBadge(p10Badge(unreadable || preview?.neden === 'OFFLINE', a, b, prices))
  // The event diff's previous trace (null on opening → no old event plays; KARAR 143).
  const previous = useRef<Record<string, GuessState> | null>(null)

  const previewOn = open && front && a != null && b != null && a !== b
  useEffect(() => {
    if (!previewOn || a == null || b == null) return
    const c = new AbortController()
    let timer: number | null = null
    let tries = 0
    const run = async () => {
      const r = await fetchPreview(campaign.id, previewQuery(a, b), readPreview, c.signal)
      if (c.signal.aborted) return
      let wait: number
      if (r.ok) {
        const o = r.data
        setPreview(o)
        setUnreadable(false)
        setServerFail(null)
        setPrices((p) => ({ ...p, ...(o.canli.a ? { [o.a]: o.canli.a.fiyat } : {}), ...(o.canli.b ? { [o.b]: o.canli.b.fiyat } : {}) }))
        tries = 0
        // The window turns at the day edge: asked once more 2 s after the next edge.
        wait = refreshWaitSec(o.pencereMs, setup.ivms, trainNow()) * 1_000
      } else {
        const f = trainFailure(r)
        if (f === 'account' || f === 'notFound' || f === 'closed' || f === 'CAMPAIGN_CLOSED' || f === 'notReady') return
        setPreview(null)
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
  }, [previewOn, campaign.id, a, b, tick])

  // `GET /sefer` every WAIT_REFRESH_SEC while a guess waits for its record (in front); a failed read ends it.
  const anyWaiting = g?.tahminler.some((t) => t.st === 'bekliyor') ?? false
  useEffect(() => {
    if (!anyWaiting || !front) return
    let stopped = false
    const id = window.setInterval(() => {
      if (stopped) return
      void player.refresh().then((ok) => {
        if (!ok) {
          stopped = true
          window.clearInterval(id)
        }
      })
    }, WAIT_REFRESH_SEC * 1_000)
    return () => {
      stopped = true
      window.clearInterval(id)
    }
  }, [anyWaiting, front, round?.id])
  const wasFront = useRef(front)
  useEffect(() => {
    if (front && !wasFront.current && round != null) void player.refresh()
    if (!front) {
      previous.current = null
      setToast(null)
    }
    wasFront.current = front
  }, [front])

  // Events (KARAR 143): a waiting guess that got measured / VOID → the server's sentence as a toast + the catalog sound,
  // once; the result that closes the round leaves its sound to the player's round sound (no double sound, the P04 rule).
  const ts = g?.tahminler ?? []
  const traceKey = JSON.stringify(g ? trace(ts) : null)
  useEffect(() => {
    const next = g ? trace(ts) : null
    const fresh = newResults(previous.current, ts).reduce<(typeof ts)[number] | null>((m, t) => (m == null || t.n > m.n ? t : m), null)
    previous.current = next
    if (!fresh || !front) return
    const line = fresh.olay ? sentenceText(fresh.olay, lesson.resultSentences) : null
    if (line) setToast({ id: `${fresh.id}·${fresh.st}`, text: line })
    if (round && roundEnded(round.state)) return
    playTrain(sound(fresh))
  }, [traceKey])

  const pairTo = (na: string | null, nb: string | null) => {
    if (na === a && nb === b) return
    setA(na)
    setB(nb)
    setFailure(null)
  }
  const r = reason(a, b, preview, unreadable, anyWaiting, touched)
  const lock = async () => {
    const body = lockBody(a, b, preview, stepValue, r)
    if (busy || !body || serverFail) return
    setBusy(true)
    const f = await player.openRound('ikili', body)
    setFailure(f)
    setBusy(false)
    // Accepted → a new guess needs a new touch; on PENCERE_ESKI the slider is kept (lock again with the new window).
    if (f == null) setTouched(false)
    // S-P10-2 Z1: the lock's 409 CAMPAIGN_CLOSED → the campaign is over: the player reads `GET /sefer` again.
    if (f === 'CAMPAIGN_CLOSED') void player.refresh()
    setTick((n) => n + 1)
  }

  return (
    <BinaryView
      setup={setup}
      campaignOpen={open}
      hasRound={round != null}
      g={g}
      a={a}
      b={b}
      onPair={pairTo}
      stepValue={touched ? stepValue : null}
      onStep={(n) => {
        setStep(n)
        setTouched(true)
      }}
      prices={prices}
      preview={preview}
      unreadable={unreadable}
      serverFail={serverFail}
      busy={busy}
      onLock={() => void lock()}
      failure={failure}
      refusal={player.refusal ?? null}
      toast={toast}
      onToastDone={(id) => setToast((c) => (c?.id === id ? null : c))}
    />
  )
}

export type BinaryViewProps = {
  setup: Setup
  campaignOpen: boolean
  hasRound: boolean
  g: Visible | null
  a: string | null
  b: string | null
  onPair: (a: string | null, b: string | null) => void
  /** The slider's step, null while untouched (the value «—», the lock closed). */
  stepValue: number | null
  onStep: (n: number) => void
  prices: Readonly<Record<string, number>>
  preview: Preview | null
  unreadable: boolean
  serverFail: ServerFailure | null
  busy: boolean
  onLock: () => void
  failure: TrainFailure | null
  refusal: string | null
  toast: TrainToastContent | null
  onToastDone: (id: string) => void
  // The «today?» clock of the lock moments (the vitrin pins it); absent → the device clock.
  nowMs?: number
}

// Frames 1–3 as drawn: what the state says, nothing fetched here (the vitrin and the SSR test draw it from the iOS
// fixture and the Server's own functions).
export function BinaryView(p: BinaryViewProps) {
  const w = useWords()
  const ts = p.g?.tahminler ?? []
  const offline = p.unreadable || p.preview?.neden === 'OFFLINE'
  const r = reason(p.a, p.b, p.preview, p.unreadable, ts.some((t) => t.st === 'bekliyor'), p.stepValue != null)
  const now = p.nowMs ?? trainNow()
  // An open campaign without a round (before the first lock) → zero is an honest count (pilot 0/5); no campaign «—».
  const counter: Counter | null = p.g?.sayac ?? (p.campaignOpen && !p.hasRound ? { olculen: 0, boyu: p.setup.roundSize, isabet: 0, sonCift: null, sonOlcum: null } : null)
  return (
    <div className="flex flex-col gap-3" data-train-p10>
      <CounterRow c={counter} w={w} />
      {p.campaignOpen && (
        <>
          <PairPicker
            firsts={p.setup.firsts}
            seconds={p.setup.seconds}
            a={p.a}
            b={p.b}
            prices={p.prices}
            open={!p.busy}
            w={w}
            onA={(c) => p.onPair(c, p.b)}
            onB={(c) => p.onPair(p.a, c)}
          />
          <div className="relative">
            <Chart {...p} offline={offline} w={w} />
            <div className="pointer-events-none absolute inset-x-0 top-3 z-40">
              <TrainToast content={p.toast} onDone={p.onToastDone} />
            </div>
          </div>
          <LockPanel {...p} r={r} offline={offline} w={w} />
        </>
      )}
      <MeasureArea guess={focus(ts)} ws={p.setup.ws} nmax={p.setup.nmax} ivms={p.setup.ivms} nowMs={now} w={w} />
      <GuessBook {...p} nowMs={now} w={w} />
    </div>
  )
}

// Frame 2 · the chart: the two normalised lines of THIS pair (the server's series), else the honest line (no made-up line).
function Chart(p: BinaryViewProps & { offline: boolean; w: Words }) {
  const { w } = p
  const o = p.preview
  const s = o && o.a === p.a && o.b === p.b ? o.seri : null
  return (
    <div className="flex flex-col gap-1.5" data-p10-chart={s ? 'on' : 'empty'}>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p10.grafik', { p1: wholeText(p.setup.nmax, w.lang) })}</span>
      {o && s ? (
        <>
          <TwoLines data={{ t: s.t, a: s.a, b: s.b, verticals: verticals(s.t, p.setup.ws) }} titleA={o.a} titleB={o.b} offline={p.offline} />
          <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{windowLine(o.pencereMs, p.setup.nmax, p.setup.ivms, w)}</span>
          <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p10.acildi', { p1: pairText(o.a, o.b), p2: clock(o.okunduMs) })}</span>
        </>
      ) : (
        <p className={`flex min-h-[120px] items-center justify-center text-center text-xs ${p.offline ? 'text-gold' : 'text-amber-dim'}`}>
          {p.a == null || p.b == null ? w.t('p10.ciftSec') : p.offline ? w.t('p10.offline') : w.t('p10.yukleniyor')}
        </p>
      )}
    </div>
  )
}

// Frame 2 · the lock panel: the slider · the reason line (or the server-answer line) · the decision's answer ABOVE the key
// (554 · rule 5) · LOCK GUESS.
function LockPanel(p: BinaryViewProps & { r: ReturnType<typeof reason>; offline: boolean; w: Words }) {
  const { w, r } = p
  const answer = p.failure ? refusalText(p.failure, p.refusal, w) : null
  const line = r ? reasonText(r, w) : null
  const on = r == null && p.serverFail == null && !p.busy
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3" data-p10-lock={r == null ? 'open' : r.kind === 'gate' ? r.neden : r.kind}>
      <GuessSlider step={p.setup.step} stepValue={p.stepValue} open={!p.busy && !p.offline} w={w} onStep={p.onStep} />
      {p.serverFail ? (
        <p role="status" className="text-xs text-gold">
          {serverFailureText(p.serverFail, regimeWords(w.lang))}
        </p>
      ) : (
        r &&
        line && (
          <p role="status" className={`text-xs ${ROLE_TEXT[reasonRole(r)]}`}>
            {line}
          </p>
        )
      )}
      {answer ? (
        <p role="status" className={`text-xs ${answer.loss ? 'text-ember' : 'text-amber-dim'}`} data-p10-answer={p.failure}>
          {answer.text}
        </p>
      ) : (
        p.failure && <Failure failure={p.failure} />
      )}
      <button
        type="button"
        disabled={!on}
        aria-busy={p.busy}
        onClick={p.onLock}
        className="flex min-h-11 w-full items-center justify-center rounded-md border border-amber bg-amber/10 px-3 text-xs font-bold tracking-[0.2em] text-amber enabled:hover:bg-amber/20 disabled:opacity-60"
        data-p10-key
      >
        <span className="truncate">{w.t(p.busy ? 'p10.kilitleniyor' : 'p10.kilitle')}</span>
      </button>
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

// The guess book (newest first): empty → the common empty recipe (glyph-less here: title · reason · the PICK A PAIR gate,
// which brings the first list's first coin chosen while the campaign is open; the second coin stays the player's).
function GuessBook(p: BinaryViewProps & { nowMs: number; w: Words }) {
  const { w } = p
  const ts = [...(p.g?.tahminler ?? [])].sort((x, y) => y.n - x.n)
  return (
    <section className="flex flex-col" data-p10-book={ts.length}>
      <span className="truncate text-sm font-bold text-fg">{w.t('p10.defter.baslik')}</span>
      {ts.length === 0 ? (
        <div className="mt-2 flex flex-col items-center gap-2 rounded-lg border border-dashed border-line px-3 py-4 text-center" data-p10-empty>
          <span className="text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p10.tahminYok')}</span>
          <span className="text-xs text-amber-dim">{w.t('p10.defter.bos')}</span>
          {p.campaignOpen && p.a == null && (
            <button type="button" onClick={() => p.onPair(p.setup.firsts[0] ?? null, p.b)} className="min-h-11 rounded-md border border-amber px-3 text-xs font-bold tracking-[0.2em] text-amber hover:bg-amber/10">
              {w.t('p10.ciftSec')}
            </button>
          )}
        </div>
      ) : (
        ts.map((t) => <GuessRow key={t.id} t={t} cap={p.setup.cap} nowMs={p.nowMs} w={w} />)
      )}
    </section>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ApiResult } from '../../api/client'
import { getSession, subscribeSession } from '../../api/session'
import {
  fetchCampaign,
  fetchLesson,
  fetchOpenSignals,
  newRoundKey,
  postCampaign,
  postDecision,
  postRound,
  roundEnded,
  trainFailure,
  type Campaign,
  type LessonDetail,
  type OpenSignal,
  type Pattern,
  type Round,
  type TrainFailure,
} from '../../api/train'
import { play } from '../../fx/audio'
import { answerOf, type Answer } from './ekonomi'

// TRAIN on the web, the game server's only (iOS SKTrainKokDurumu · SKDersOynaticiDurumu · SKKalipSinyal's twin).
// Nothing is asked without a session; a failure clears the old answer (no stale body is drawn). No WS: a screen asks
// when it opens, when the tab comes back to the front and on its own server-given rhythm — never a blind loop.

const SIGNED_OUT: ApiResult<never> = { ok: false, reason: 'signed-out' }

// One read while the screen is up: on open, on the session changing and when the tab comes back to the front.
// undefined = still asking.
export function useTrainRead<T>(run: (signal: AbortSignal) => Promise<ApiResult<T>>, deps: readonly unknown[]): { answer: Answer<T> | undefined; reload: () => void } {
  const [answer, setAnswer] = useState<Answer<T> | undefined>(undefined)
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((n) => n + 1), [])
  useEffect(() => {
    const c = new AbortController()
    void (getSession() ? run(c.signal) : Promise.resolve(SIGNED_OUT as ApiResult<T>)).then((r) => {
      if (!c.signal.aborted) setAnswer(answerOf(r))
    })
    return () => c.abort()
  }, [...deps, tick])
  useEffect(() => {
    const front = () => document.visibilityState === 'visible' && reload()
    // Another session (or none) must not see the last player's answer: forgotten at once, then asked again.
    const stop = subscribeSession(() => {
      setAnswer(undefined)
      reload()
    })
    document.addEventListener('visibilitychange', front)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', front)
    }
  }, [reload])
  return { answer, reload }
}

// ── the lesson player (iOS SKDersOynaticiDurumu) ────────────────────────────────────────────────────────────
export type Player = {
  lesson: Answer<LessonDetail> | undefined
  campaign: Campaign | null
  failure: TrainFailure | null
  // The server's condition sentence for 409 LESSON_LOCKED (details.kosul), when it sent one.
  lockedCondition: string | null
  // The server's machine reason on a 400 INVALID_DECISION (details.neden: P04 MAXZ · FIYATI_KAPSIYOR · FIYATA_YAKIN · TUR_DOLU,
  // ESZAMANLI …), when it sent one — iOS SKTrainHatasi.bolgeReddi; the pattern view says it in its own words. Optional: a
  // stub without it is «no reason».
  refusal?: string | null
  // The server's reason on a 409 MARKET_OFFLINE (details.neden: SAAT_OTURUYOR · FUNDING_BEKLIYOR · CANLI_BAYAT …), when it
  // sent one — iOS SKTrainHatasi.saatOturuyor / .fundingBekliyor (P08 says them in its own lines). Optional as `refusal`.
  marketReason?: string | null
  // The refusal's details (400 INVALID_DECISION · 409 BOX_CHANGED), when sent — P09's SPACE carries `kalanMum` (iOS
  // SKTrainHatasi.rejimReddi(kalanMum:)). Optional as `refusal`.
  refusalDetails?: Record<string, unknown> | null
  // X194: the last answer's refusal reason read NOW (not the render's copy) — the card's retry asks it right after the
  // answer (ESZAMANLI is retried, other refusals are not). Optional as `refusal`.
  refusalNow?: () => string | null
  busy: boolean
  start: () => Promise<void>
  openRound: (pattern: Pattern, decision: Record<string, unknown>) => Promise<TrainFailure | null>
  decide: (roundId: string, decision: Record<string, unknown>) => Promise<TrainFailure | null>
  refresh: () => Promise<boolean>
}

// The latest round (open or last) and the latest closed round with a net (the scorecard's round part).
export const currentRound = (c: Campaign | null): Round | null => c?.rounds.at(-1) ?? null
export const lastClosedRound = (c: Campaign | null): Round | null => [...(c?.rounds ?? [])].reverse().find((r) => r.state === 'KAPANDI' && r.netP1x != null) ?? null
export const roundRunning = (c: Campaign | null) => c?.rounds.some((r) => !roundEnded(r.state)) ?? false

// The sound of the newest round that ended between two reads (one sound: the latest): KAPANDI → the server's net sign
// (win / loss) · VOID and misses → a soft dismiss (not the player's error, KARAR 9b).
export function endedSound(before: Campaign | null, after: Campaign): 'win' | 'loss' | 'dismiss' | null {
  if (!before) return null
  const prev = new Map(before.rounds.map((r) => [r.id, r.state]))
  const ended = after.rounds.filter((r) => roundEnded(r.state) && !(prev.has(r.id) && roundEnded(prev.get(r.id)!))).at(-1)
  if (!ended) return null
  if (ended.state === 'KAPANDI') return ended.netP1x == null ? null : ended.netP1x >= 0 ? 'win' : 'loss'
  return 'dismiss'
}
export function playTrain(s: 'action' | 'open' | 'win' | 'loss' | 'dismiss' | 'error') {
  if (s === 'action') play('click', { gain: 0.5 })
  else if (s === 'open') play('thock', { gain: 0.6 })
  else if (s === 'win') play('chime', { gain: 0.6 })
  else if (s === 'loss') play('hiss', { gain: 0.5 })
  else if (s === 'dismiss') play('whoosh', { gain: 0.4 })
  else play('hiss', { gain: 0.3, rate: 1.4 })
}

// X193 (iOS SKDersOynatici.turAc, I-P18b 535-a): the P18 card the screen opens by itself (`islem: 'kart'` — the player
// pressed nothing) makes no press sound and no accept sound; the player's own pick does. The error sound stays (a
// refusal of the card is still said).
export const silentOpen = (pattern: Pattern, decision: Record<string, unknown>) => pattern === 'akis' && decision.islem === 'kart'

// X194 (iOS SKTrainHatasi.yinelenir, 566): the answers worth asking again soon — no answer (`offline`: iOS `ulasilamadi`
// and `istemde`), 429 (`limited`: `sinirli`), 400 INVALID_DECISION with `neden: 'ESZAMANLI'` (`eszamanli`: the campaign
// changed in the meantime). A 409 refusal, a refused decision and a closed campaign are not (no flood).
export const retryable = (f: TrainFailure | null, refusal: string | null = null) =>
  f === 'offline' || f === 'limited' || (f === 'INVALID_DECISION' && refusal === 'ESZAMANLI')

const lockedSentence = (r: Extract<ApiResult<unknown>, { ok: false }>) => (typeof r.details?.kosul === 'string' ? r.details.kosul : null)
// 400 INVALID_DECISION's (and P09's 409 BOX_CHANGED's) machine reason (details.neden), only on those answers.
const refused = (r: Extract<ApiResult<unknown>, { ok: false }>) => (r.status === 400 && r.code === 'INVALID_DECISION') || (r.status === 409 && r.code === 'BOX_CHANGED')
export const refusalOf = (r: Extract<ApiResult<unknown>, { ok: false }>) => (refused(r) && typeof r.details?.neden === 'string' ? r.details.neden : null)
export const refusalDetailsOf = (r: Extract<ApiResult<unknown>, { ok: false }>) => (refused(r) && r.details ? r.details : null)
// 409 MARKET_OFFLINE's machine reason (details.neden), only on that answer.
export const marketReasonOf = (r: Extract<ApiResult<unknown>, { ok: false }>) => (r.status === 409 && r.code === 'MARKET_OFFLINE' && typeof r.details?.neden === 'string' ? r.details.neden : null)

export function useLessonPlayer(lessonId: string): Player {
  const { answer: lesson } = useTrainRead((s) => fetchLesson(lessonId, s), [lessonId])
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [marketReason, setMarketReason] = useState<string | null>(null)
  const [refusalDetails, setRefusalDetails] = useState<Record<string, unknown> | null>(null)
  const refusalRef = useRef<string | null>(null)
  const refusalNow = useCallback(() => refusalRef.current, [])
  const [lockedCondition, setLocked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ref = useRef<Campaign | null>(null)
  ref.current = campaign
  // A round opening that never reached the server keeps its key: the retry sends the same one (one round, once).
  const pendingKey = useRef<string | null>(null)
  const resumed = useRef(false)
  // Every answer carries the generation it was asked in; a reset (session or lesson change) bumps it and a late
  // answer of the old one is dropped (it would draw the last player's ledger and balance for the new one).
  const gen = useRef(0)
  const reset = useCallback(() => {
    gen.current += 1
    ref.current = null
    pendingKey.current = null
    resumed.current = false
    setCampaign(null)
    setFailure(null)
    setLocked(null)
    setBusy(false)
  }, [])
  useEffect(() => subscribeSession(reset), [reset])
  const firstLesson = useRef(lessonId)
  useEffect(() => {
    if (firstLesson.current === lessonId) return
    firstLesson.current = lessonId
    reset()
  }, [lessonId, reset])

  const show = useCallback((next: Campaign) => {
    const s = endedSound(ref.current, next)
    if (s) playTrain(s)
    ref.current = next
    setCampaign(next)
  }, [])

  const refresh = useCallback(async () => {
    const c = ref.current
    if (!c) return false
    const g = gen.current
    const r = await fetchCampaign(c.id)
    if (g !== gen.current) return false
    if (!r.ok) {
      setFailure(trainFailure(r))
      return false
    }
    show(r.data)
    return true
  }, [show])

  const start = useCallback(async () => {
    if (busy) return
    setBusy(true)
    setFailure(null)
    setLocked(null)
    const g = gen.current
    const r = await postCampaign(lessonId)
    if (g !== gen.current) return
    setBusy(false)
    if (r.ok) return void show(r.data)
    setFailure(trainFailure(r))
    setLocked(lockedSentence(r))
  }, [busy, lessonId, show])

  // A campaign already running (the card says `devam`): the same idempotent POST brings it back without writing.
  useEffect(() => {
    if (resumed.current || lesson?.data?.playerState !== 'devam' || ref.current) return
    resumed.current = true
    void start()
  }, [lesson, start])

  const openRound = useCallback(
    async (pattern: Pattern, decision: Record<string, unknown>) => {
      const c = ref.current
      if (!c) return 'notFound' as const
      setBusy(true)
      setFailure(null)
      setRefusal(null)
      refusalRef.current = null
      setMarketReason(null)
      setRefusalDetails(null)
      const silent = silentOpen(pattern, decision)
      if (!silent) playTrain('action')
      const key = pendingKey.current ?? newRoundKey()
      pendingKey.current = key
      const g = gen.current
      const r = await postRound(c.id, pattern, decision, key)
      if (g !== gen.current) return 'notFound' as const
      setBusy(false)
      if (r.ok) {
        pendingKey.current = null
        if (!silent) playTrain('open')
        await refresh()
        return null
      }
      const f = trainFailure(r)
      // The server answered (a refusal is an answer): the attempt is over; only a lost request keeps the key.
      if (f !== 'offline') pendingKey.current = null
      setFailure(f)
      refusalRef.current = refusalOf(r)
      setRefusal(refusalRef.current)
      setMarketReason(marketReasonOf(r))
      setRefusalDetails(refusalDetailsOf(r))
      if (f === 'INVALID_DECISION') playTrain('error')
      return f
    },
    [refresh],
  )

  const decide = useCallback(
    async (roundId: string, decision: Record<string, unknown>) => {
      setBusy(true)
      setFailure(null)
      setRefusal(null)
      setMarketReason(null)
      setRefusalDetails(null)
      playTrain('action')
      const g = gen.current
      const r = await postDecision(roundId, decision)
      if (g !== gen.current) return 'notFound' as const
      setBusy(false)
      const f = r.ok ? null : trainFailure(r)
      setFailure(f)
      setRefusal(r.ok ? null : refusalOf(r))
      setMarketReason(r.ok ? null : marketReasonOf(r))
      setRefusalDetails(r.ok ? null : refusalDetailsOf(r))
      if (f === 'INVALID_DECISION') playTrain('error')
      await refresh()
      return f
    },
    [refresh],
  )

  // The rhythm (no WS): wait for the server's next round time (1–30 s), or 15 s while a round runs on the server;
  // nothing running or a failed read → it stops (no flood); a new campaign or the tab's return starts it again.
  const [front, setFront] = useState(0)
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') setFront((n) => n + 1)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  const campaignId = campaign?.id ?? null
  useEffect(() => {
    if (!campaignId) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const next = () => {
      const c = ref.current
      if (stopped || !c || c.state !== 'ACIK') return
      const at = c.nextRoundAt ? Date.parse(c.nextRoundAt) : NaN
      const wait = Number.isFinite(at) ? Math.min(30, Math.max(1, (at - Date.now()) / 1000)) : roundRunning(c) ? 15 : null
      if (wait == null) return
      timer = setTimeout(async () => {
        if (stopped) return
        if (await refresh()) next()
      }, wait * 1000)
    }
    if (front > 0) void refresh().then((ok) => ok && next())
    else next()
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
    }
  }, [campaignId, front, refresh])

  return { lesson, campaign, failure, lockedCondition, refusal, marketReason, refusalDetails, refusalNow, busy, start, openRound, decide, refresh }
}

// ── P02 open signals (iOS SKKalipSinyal.dongu) ──────────────────────────────────────────────────────────────
// `GET /sinyaller` stamps an offer "seen": it is asked ONLY while the signal view is on screen and the tab is in front.
// With an offer: every 15 s (or when its window ends); without: at the next candle close; failures back off to 30 s;
// account missing or the module closed → it stops (waiting does not fix them).
// One read of the open signals; the answer goes to `apply`. Account missing or the module closed → 'stop' (waiting does
// not fix them); any other failure → 'retry' (backed off).
export type SignalAnswer = { ok: true; signals: OpenSignal[] } | { ok: false; failure: TrainFailure }
export type SignalOutcome = 'ok' | 'stop' | 'retry'
export const signalOutcome = (f: TrainFailure): SignalOutcome => (f === 'closed' || f === 'account' ? 'stop' : 'retry')
export async function readOpenSignals(apply: (a: SignalAnswer) => void): Promise<SignalOutcome> {
  if (!getSession()) {
    apply({ ok: false, failure: 'account' })
    return 'stop'
  }
  const r = await fetchOpenSignals()
  if (r.ok) {
    apply({ ok: true, signals: r.data })
    return 'ok'
  }
  const f = trainFailure(r)
  apply({ ok: false, failure: f })
  return signalOutcome(f)
}

type VisibleDoc = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>
// The loop while the view is up: asks only while the tab is visible (hidden → the pending wait is cancelled; back to
// visible → one read at once, then the rhythm again). 'stop' ends the loop until the tab comes back; failures back off
// to 30 s. The returned function (unmount) cancels the timer and the listener: no read after it.
export function pollOpenSignals(doc: VisibleDoc, wait: () => number, apply: (a: SignalAnswer) => void): () => void {
  let run = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let tries = 0
  const halt = () => {
    run += 1
    if (timer) clearTimeout(timer)
    timer = null
  }
  const loop = async (mine: number) => {
    if (mine !== run) return
    const r = await readOpenSignals((a) => mine === run && apply(a))
    if (mine !== run || r === 'stop') return
    tries = r === 'ok' ? 0 : tries + 1
    const s = tries === 0 ? wait() : Math.max(wait(), Math.min(30, 2 ** tries))
    timer = setTimeout(() => void loop(mine), s * 1000)
  }
  const begin = () => {
    halt()
    tries = 0
    void loop(run)
  }
  const onVis = () => (doc.visibilityState === 'visible' ? begin() : halt())
  doc.addEventListener('visibilitychange', onVis)
  if (doc.visibilityState === 'visible') begin()
  return () => {
    halt()
    doc.removeEventListener('visibilitychange', onVis)
  }
}

export function useOpenSignals(nextRoundAt: string | null): { signals: OpenSignal[] | null; failure: TrainFailure | null; readAt: number; reload: () => Promise<void> } {
  const [signals, setSignals] = useState<OpenSignal[] | null>(null)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const [readAt, setReadAt] = useState(() => Date.now())
  const nextRef = useRef(nextRoundAt)
  nextRef.current = nextRoundAt
  const signalsRef = useRef<OpenSignal[] | null>(null)

  const apply = useCallback((a: SignalAnswer) => {
    if (a.ok) {
      signalsRef.current = a.signals
      setSignals(a.signals)
      setReadAt(Date.now())
      setFailure(null)
    } else setFailure(a.failure)
  }, [])

  useEffect(() => {
    const wait = () => {
      const offer = signalsRef.current?.[0]
      if (offer) return Math.min(15, Math.max(1, offer.remainingMs / 1000 + 1))
      const at = nextRef.current ? Date.parse(nextRef.current) : NaN
      return Number.isFinite(at) ? Math.min(60, Math.max(5, (at - Date.now()) / 1000 + 5)) : 60
    }
    return pollOpenSignals(document, wait, apply)
  }, [apply])

  const reload = useCallback(async () => void (await readOpenSignals(apply)), [apply])
  return { signals, failure, readAt, reload }
}

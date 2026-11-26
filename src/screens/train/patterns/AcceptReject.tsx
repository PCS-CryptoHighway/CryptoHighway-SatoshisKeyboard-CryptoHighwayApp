import { trainNow } from '../../../core/clock'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtNumber } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../i18n'
import { fetchPreview, roundEnded, trainFailure, type Campaign, type Round, type TrainFailure } from '../../../api/train'
import { readPreview, readVisible } from '../../../api/train/kabul-ret'
import { useFeedStatus } from '../../../store/prices'
import { playTrain } from '../../../store/sunucu/train'
import { palette } from '../../../theme/palette'
import { TrainChart, type Band as ChartBand, type DragEvent, type Point, type TrainChartApi, type TrainLine } from '../chart/TrainChart'
import { EMPTY_LAYERS } from '../chart/layers'
import { CANDLE_COUNT, intervalOf, intervalSeconds, retryAfterMs } from '../chart/sunum'
import { Badge, Card, FailureLine, lang, lessonInfoId, useTrainWords } from '../parts'
import { sentenceText } from '../scorecard/TeacherLine'
import { Gauge } from '../widgets/Gauge'
import { Segments } from '../widgets/Segments'
import { TrainToast, type TrainToastContent } from '../widgets/TrainToast'
import type { PatternProps } from '.'
import { PatternSkeleton } from '.'
import { useSecondClock } from './BreakoutParts'
import { remainingText } from './Zones'
import { P17NameChip, P17StateBadge, ReadRows, TouchRows, sideClass } from './AcceptRejectParts'
import { DRAFT_DASH, PULSE_N, PULSE_S, closeness, moveAway, newEvents, pulseAmber, pulseMode, soundOf, toPlay, toastEvent, touchCandle, windowStartMs, type Trace } from './zones/sunum'
import {
  BUTTONS,
  FILLS,
  active,
  atrHeader,
  atrHeaderText,
  bands,
  buttonsOpen,
  candleOf,
  decisionBody,
  distanceText,
  draftBand,
  draftSide,
  drawLocked,
  focus,
  list,
  lockKey,
  nameOf,
  panel,
  previewQuery,
  priceText,
  rangeText,
  readKey,
  refusalKey,
  rightRole,
  sideKey,
  tailKey,
  tallText,
  zoneOf,
  type BandRole,
  type Draft,
  type Preview,
  type Zone,
} from './accept-reject/sunum'

// P17 `kabul-ret` «Accepted or rejected» — the web twin of iOS SKKalipKabulRet (I-P17a) + SKP17Parcalari (pilot P17-T110).
// The player marks a level price visited in the last 5 days on the live BTC 1h chart (drag, or tap); the draft card comes from
// the SERVER's preview (`GET /sefer/:id/onizleme?a&b&dokunus`: clipped range, side, height, refusal), the player calls it:
// ACCEPTED (price sat there, bodies closed there) or REJECTED (wicks, pushed away) → one request `POST /sefer/:id/tur
// {kalip: "kabul-ret", karar: {cizim: {a, b, dokunus}, okuma}}`. REDRAW is local. The SERVER locks the zone (ATR, the lock
// measures: wick · bodies 1h/4h · visits), watches 72 h and scores on the real record: WAITING · SCORING · TURNED · THROUGH ·
// NO REACTION · NOT TESTED · VOID; whether the read was right is its `dogru`. A round = 3 zones.
// NO MATH (§3.11 · KARAR 61): the client's one product is the drawing's two prices — the pointer's height through the chart's
// OWN scale (`priceAt`, P04's pattern). Range, side, height, refusal (preview), bands, state, distance, move back, thresholds,
// counters, ATR (N1: `gorunurDurum.atr`, else the preview's), the lock measures — the server's. A field absent → «—».
// RHYTHM (P09's pattern): the preview only while open + in front: on opening, every 15 s, on a dropped draft, after a lock and
// after REDRAW; with a draft the query carries its raw drag (the refusal can change with the price).
// SOUND (535-a): ACCEPTED / REJECTED press `action`, the accepted lock `open` once, a refusal `error` — all in the player's
// `openRound` (P04's lock role). Events (toast + pulse + catalog sound) are P04's rule (zones/sunum.ts newEvents); the toast is
// the server's `olay` + the «Your read was right / wrong» tail (from `dogru`, d2 Q5).
// CHART (plan §4 S8): one TrainChart + a 1H / 4H picker (no loss: both visible). Drawing only on the lesson's `IV` (1h);
// 4H is for looking.

export const PREVIEW_SEC = 15
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const strOf = (v: unknown): string | null => (typeof v === 'string' ? v : null)
export const BAND_PAINT: Readonly<Record<BandRole, string>> = { destek: palette.data, direnc: palette.ember, soluk: palette.accentDim, taslak: palette.gold }
const TAP_PX = 6

// The campaign's running P17 round, every P17 zone (flat), the raw zones (for the server's event / end time) and the traces.
export const runningRound = (c: Campaign): Round | null => [...c.rounds].reverse().find((r) => r.pattern === 'kabul-ret' && !roundEnded(r.state)) ?? null
const rawZonesOf = (r: Round) => readVisible(r.visible)?.bolgeler ?? []
export const allRawZones = (c: Campaign) => c.rounds.filter((r) => r.pattern === 'kabul-ret').flatMap(rawZonesOf)
export const allZones = (c: Campaign): Zone[] => allRawZones(c).map(zoneOf)
export const tracesOf = (c: Campaign): Trace[] =>
  c.rounds.filter((r) => r.pattern === 'kabul-ret').flatMap((r) => rawZonesOf(r).map((z) => ({ id: z.id, roundId: r.id, st: String(z.st), touchT: z.touchT, resT: z.resT, roundEnded: roundEnded(r.state) })))

function useInFront(): boolean {
  const [f, setF] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    const on = () => setF(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return f
}
function useReducedMotion(): boolean {
  const [r, setR] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!m) return
    const f = () => setR(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return r
}

export function AcceptReject(props: PatternProps) {
  const k = props.lesson.constants
  const symbol = typeof k.SYM?.value === 'string' ? k.SYM.value : null
  if (!symbol) return <PatternSkeleton />
  return <KabulRet key={props.campaign.id} {...props} symbol={symbol} />
}

type Drag = { start: number; end: number; startPrice: number | null }

function KabulRet({ lesson, campaign, player, symbol }: PatternProps & { symbol: string }) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const k = lesson.constants
  const iv = intervalOf(strOf(k.IV?.value))
  const iv4 = intervalOf(strOf(k.IV4?.value))
  const [interval, setInterval_] = useState<string | null>(iv)
  const shown = interval ?? iv
  const ivSec = shown ? intervalSeconds(shown) : null
  const open = campaign.state === 'ACIK'
  const front = useInFront()
  const running = runningRound(campaign)
  const visible = running ? readVisible(running.visible) : null
  const raw = allRawZones(campaign)
  const zones = useMemo(() => raw.map(zoneOf), [JSON.stringify(raw)])
  const listed = list(zones)
  const feed = useFeedStatus(symbol)

  // The draft (iOS @GestureState + taslak): pointer heights while dragging; the dropped draft = the raw two prices + tap.
  const api = useRef<TrainChartApi | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [liveY, setLiveY] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [drawFailure, setDrawFailure] = useState<TrainFailure | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [unreadable, setUnreadable] = useState(false)
  const [tick, setTick] = useState(0)

  const readFailed = player.failure != null && drawFailure == null
  const chartOffline = feed !== 'live' && feed !== 'lastTrade'
  const offline = readFailed || chartOffline || unreadable || preview?.neden === 'OFFLINE'
  const onDrawInterval = iv != null && shown === iv
  const locked = open && drawLocked(offline, preview?.kilitAcik ?? null, onDrawInterval)
  const live = visible?.canli?.fiyat ?? preview?.canli?.fiyat ?? null

  // The preview rhythm (P09's): open + in front; every PREVIEW_SEC; again on a dropped draft, after a lock, after REDRAW.
  const draftKey = JSON.stringify(draft)
  useEffect(() => {
    if (!open || !front) return
    const c = new AbortController()
    let timer: number | null = null
    let tries = 0
    const run = async () => {
      const r = await fetchPreview(campaign.id, previewQuery(draft), readPreview, c.signal)
      if (c.signal.aborted) return
      let wait: number
      if (r.ok) {
        setPreview(r.data)
        setUnreadable(false)
        tries = 0
        wait = PREVIEW_SEC * 1_000
      } else {
        const f = trainFailure(r)
        if (f === 'account' || f === 'notFound' || f === 'closed' || f === 'CAMPAIGN_CLOSED' || f === 'notReady') return
        // KARAR 97: the server answered (429 · 5xx) → not OFFLINE — the preview drops, the lock stays closed; only an
        // unreached server is OFFLINE.
        setPreview(null)
        setUnreadable(r.status == null)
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
  }, [open, front, campaign.id, draftKey, tick])

  // Events (KARAR 143 · P04's rule): toast (the server's sentence + the right/wrong tail) + pulse + the catalog sound, once.
  const previous = useRef<Trace[] | null>(null)
  const [toast, setToast] = useState<TrainToastContent | null>(null)
  const [pulse, setPulse] = useState<{ id: string; at: number } | null>(null)
  const traces = tracesOf(campaign)
  const traceKey = JSON.stringify(traces)
  useEffect(() => {
    const events = newEvents(previous.current, traces)
    previous.current = traces
    const last = toastEvent(events)
    if (!last) return
    const z = raw.find((x) => x.id === last.zoneId)
    const text = z?.olay ? sentenceText(z.olay, lesson.resultSentences) : null
    const tail = z ? tailKey(z.dogru) : null
    if (text) setToast({ id: `${last.zoneId}·${last.event}`, text: tail ? `${text} ${t(tail)}` : text })
    setPulse({ id: last.zoneId, at: performance.now() })
    const s = toPlay(events)
    if (s) playTrain(webSound(soundOf(s).sound))
  }, [traceKey])
  useEffect(() => {
    if (!front) previous.current = null
  }, [front])

  // The chart: bands (watched .16 · ended .10 in the window · the server's clipped draft .22), edges, TURNS AT, touch points.
  const start = windowStartMs(trainNow(), ivSec, CANDLE_COUNT)
  const zb = bands(zones, start)
  const shownBands = draft && preview?.taslak ? [...zb, draftBand(preview.taslak.y0, preview.taslak.y1)] : zb
  const names = new Map(zones.map((z) => [z.id, nameOf(z.side, z.n)]))
  const lines: TrainLine[] = [
    ...zb.flatMap((b) => [
      { id: `train.p17.${b.id}.ust`, price: b.top, color: BAND_PAINT[b.role], style: 'solid' as const, title: names.get(b.id) ?? '' },
      { id: `train.p17.${b.id}.alt`, price: b.bottom, color: BAND_PAINT[b.role], style: 'solid' as const, title: '' },
    ]),
    ...zones.filter((z) => z.st === 'eval').map((z) => ({ id: `train.p17.${z.id}.esik`, price: z.tutmaEsigi, color: palette.data, style: 'dashed' as const, title: t('p17.donmeEsigi') })),
  ]
  const layerKey = JSON.stringify(shownBands) + JSON.stringify(zones.map((z) => [z.id, z.touchT, z.touchP])) + String(ivSec)
  const layers = useMemo(() => {
    const b: ChartBand[] = shownBands.map((x) => ({ id: x.id, top: x.top, bottom: x.bottom, color: BAND_PAINT[x.role], opacity: x.fill, label: x.role === 'taslak' ? '?' : (names.get(x.id) ?? null) }))
    const p: Point[] = zones.flatMap((z) => {
      const at = z.touchT != null && z.touchP != null ? touchCandle(z.touchT, ivSec, start) : null
      return at == null ? [] : [{ id: `train.p17.${z.id}.degme`, timeSec: at, price: z.touchP!, color: palette.gold }]
    })
    return b.length || p.length ? { ...EMPTY_LAYERS, bands: b, points: p } : EMPTY_LAYERS
  }, [layerKey])

  const onDrag = (e: DragEvent) => {
    if (busy || locked || !open) return
    if (e.phase === 'start') {
      setDrag({ start: e.y, end: e.y, startPrice: e.price })
      setLiveY(live != null ? (api.current?.y(live) ?? null) : null)
    } else if (e.phase === 'move') setDrag((d) => (d ? { ...d, end: e.y } : d))
    else {
      const d = drag ? { ...drag, end: e.y } : null
      setDrag(null)
      if (!d) return
      // Dropped: the two ends through the chart's scale → the draft; the preview is asked with it. NO request (the read sends).
      const tap = Math.abs(d.end - d.start) < TAP_PX
      const a = d.startPrice
      const b = tap ? a : e.price
      if (a == null || a <= 0 || b == null || b <= 0) return
      setDrawFailure(null)
      setDraft({ a, b, tap })
    }
  }
  const call = async (read: 'KABUL' | 'RET') => {
    if (busy || !draft) return
    setBusy(true)
    const f = await player.openRound('kabul-ret', decisionBody(draft, read))
    setBusy(false)
    setDrawFailure(f)
    if (f == null) setDraft(null)
    setTick((x) => x + 1)
  }
  const redraw = () => {
    setDraft(null)
    setDrawFailure(null)
    setTick((x) => x + 1)
  }

  const mode = panel({ readFailed, chartOffline: chartOffline || unreadable, hasPreview: preview != null, previewReason: preview?.neden ?? null, recordPending: visible?.kayitBekleniyor ?? false, hasDraft: draft != null, free: visible?.sayac.serbest ?? preview?.serbest ?? null })
  const f = focus(zones)
  const atr = atrHeader(visible?.atr, preview?.atr)
  const maxz = num(k.MAXZ?.value)
  const kK = num(k.K?.value)
  const far = num(k.FAR?.value)
  const away = num(k.AWAY?.value)
  const minGap = num(k.MINGAP?.value)
  const l = lang()
  const side = drag ? draftSide(drag.start, drag.end, liveY) : null

  return (
    <div className="flex flex-col gap-3" data-train-p17>
      {/* Price + ATR(14) (pilot `fiyat-sat` :104-107) */}
      <div className="flex items-baseline gap-2">
        <span className={`truncate text-lg font-bold tabular-nums ${offline || live == null ? 'text-amber-dim' : 'text-data'}`}>{offline || live == null ? '—' : priceText(live, l)}</span>
        <span className="flex-1" />
        <span className="shrink-0 truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{t('p17.atrBaslik', { p1: atrHeaderText(atr, l) })}</span>
      </div>
      {iv && iv4 && (
        <Segments
          items={[
            { value: iv, label: t('p09.segment.1h') },
            { value: iv4, label: t('p17.segment.4h') },
          ]}
          selected={shown}
          onSelect={(v) => setInterval_(v)}
        />
      )}
      <div className="relative">
        <TrainChart symbol={symbol} interval={shown} lines={lines} layers={layers} onApi={(a) => (api.current = a)} onDrag={open && !locked ? onDrag : undefined} />
        {drag && <DragBand drag={drag} side={side} />}
        {open && offline && <LockVeil />}
        <div className="pointer-events-none absolute inset-x-0 top-3 z-40">
          <TrainToast content={toast} onDone={(id) => setToast((c) => (c?.id === id ? null : c))} />
        </div>
      </div>
      <Card info={lessonInfoId(lesson.id)} badge={<RoundBadge open={open} running={running} />} label={<span aria-hidden />}>
        <div className="flex flex-col gap-3" data-p17-panel={mode.kind}>
          {!readFailed && zones.some((z) => active(z.st)) && <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.izliyor')}</span>}
          {open && <PanelBody mode={mode} preview={preview} busy={busy} offline={offline} maxz={maxz} minGap={minGap} onRead={call} onRedraw={redraw} />}
          {listed.length === 0 && <EmptyList />}
          {listed.map((z) => (
            <PulseEdge key={z.id} on={pulse?.id === z.id ? pulse.at : null}>
              <ZoneRows zone={z} raw={raw.find((x) => x.id === z.id) ?? null} far={far} away={away} sentences={lesson.resultSentences} />
            </PulseEdge>
          ))}
          {drawFailure && <CallFailure failure={drawFailure} reason={player.refusal ?? null} minGap={minGap} words={w} />}
        </div>
      </Card>
      <FocusCard zone={f} far={far} away={away} k={kK} />
    </div>
  )
}

const webSound = (s: 'tradeOpen' | 'win' | 'loss' | 'dismiss') => (s === 'tradeOpen' ? 'open' : s)

function RoundBadge({ open, running }: { open: boolean; running: Round | null }) {
  const { t } = useTranslation('train')
  if (!open) return null
  if (!running) return <Badge tone="dim">{t('durum.bekliyor')}</Badge>
  return (
    <Badge tone="up" dot>
      {t('durum.acik')}
    </Badge>
  )
}

// ── the panel (pilot `renderPanel` :554-566) ─────────────────────────────────────────────────────────────────────────
type PanelProps = { mode: ReturnType<typeof panel>; preview: Preview | null; busy: boolean; offline: boolean; maxz: number | null; minGap: number | null; onRead: (r: 'KABUL' | 'RET') => void; onRedraw: () => void }
export function PanelBody({ mode, preview, busy, offline, maxz, minGap, onRead, onRedraw }: PanelProps) {
  const { t } = useTranslation('train')
  const l = lang()
  const n0 = (x: number) => fmtNumber(x, l, { min: 0, max: 0 })
  switch (mode.kind) {
    case 'offline':
      return <p className="text-xs text-gold">{t('p17.kilit.offlineKorunur')}</p>
    case 'record':
      return <p className="text-xs text-gold">{t('p17.kayitBekleniyor')}</p>
    case 'loading':
      return <p className="truncate text-xs text-amber-dim">{t('p17.baglaniyor')}</p>
    case 'draft':
      return <DraftCard preview={preview} busy={busy} offline={offline} minGap={minGap} onRead={onRead} onRedraw={onRedraw} />
    case 'lock': {
      const key = lockKey(mode.reason)
      // HAZIR_DEGIL's number is the server's `kilitMum` (the gate itself); absent (an older Server) → «—», never made up.
      if (!key) return <p className="text-xs text-amber-dim">—</p>
      return <p className="text-xs text-amber-dim">{mode.reason === 'HAZIR_DEGIL' ? t(key, { p1: preview?.kilitMum != null ? n0(preview.kilitMum) : '—' }) : t(key)}</p>
    }
    case 'empty':
      return (
        <>
          <p className="text-xs text-fg">{t('p17.ciz')}</p>
          <span className="truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{t('p17.yuva', { p1: mode.free != null ? n0(mode.free) : '—', p2: maxz != null ? n0(maxz) : '—' })}</span>
        </>
      )
  }
}

/** The draft card (pilot :558-563): side badge + clipped range + «x ATR tall» + the question or the refusal + ACCEPTED ·
 *  REJECTED · REDRAW one under the other. Range / side / height / refusal from the SERVER's preview; none → «—», buttons off. */
export function DraftCard({ preview, busy, offline, minGap, onRead, onRedraw }: Omit<PanelProps, 'mode' | 'maxz'>) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const l = lang()
  const d = preview?.taslak ?? null
  const ret = d?.ret != null ? String(d.ret) : null
  const on = buttonsOpen(preview?.kilitAcik ?? false, ret, busy, offline)
  const refusalLine = (): string => {
    if (ret == null) return t('p17.taslak.soru')
    const key = refusalKey(ret)
    if (!key) return w.failure('INVALID_DECISION')
    if (ret === 'FIYATA_YAKIN') return minGap == null ? w.failure('INVALID_DECISION') : t(key, { p1: fmtNumber(minGap, l, { min: 0, max: 2 }) })
    return t(key)
  }
  const btn = 'flex min-h-11 w-full items-center justify-center rounded-md border px-3 text-xs font-bold tracking-[0.2em] disabled:opacity-60'
  return (
    <div className="flex flex-col gap-2" data-p17-draft>
      {/* 375 px: the range is never cut — the height wraps to its own line when both do not fit. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {d && <span className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${d.side === 'S' ? 'bg-data' : 'bg-ember'}`}>{t(sideKey(String(d.side)))}</span>}
        <span className="shrink-0 text-xs tabular-nums text-fg">{d ? rangeText(d.y0, d.y1, l) : '—'}</span>
        <span className="ml-auto shrink-0 text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{t('p17.yukseklik', { p1: d ? tallText(d.wAtr, l) : '—' })}</span>
      </div>
      <p className={`text-xs ${ret == null ? 'text-fg' : 'text-ember'}`}>{refusalLine()}</p>
      {BUTTONS.map((b) =>
        b === 'YENIDEN' ? (
          <button key={b} type="button" disabled={busy} onClick={onRedraw} className={`${btn} border-line bg-panel text-amber-dim enabled:hover:bg-line/40`}>
            {t('p17.yeniden')}
          </button>
        ) : (
          <button key={b} type="button" disabled={!on} aria-busy={busy} onClick={() => onRead(b)} className={`${btn} border-amber bg-amber/10 text-amber enabled:hover:bg-amber/20`}>
            {t(`p17.okuma.${b}`)}
          </button>
        ),
      )}
    </div>
  )
}

// The refusal of the call (iOS SKTrainHatasi): P17's reasons in its own words (FIYATA_YAKIN carries the lesson's MINGAP); a
// refused decision is the loss tone; the simultaneous write (ESZAMANLI) is not the player's error → muted; else the one line.
export function CallFailure({ failure, reason, minGap, words }: { failure: TrainFailure; reason: string | null; minGap: number | null; words: ReturnType<typeof useTrainWords> }) {
  const say = (text: string, loss: boolean) => (
    <p role="status" className={`text-xs ${loss ? 'text-ember' : 'text-amber-dim'}`}>
      {text}
    </p>
  )
  const key = failure === 'INVALID_DECISION' && reason ? refusalKey(reason) : null
  if (key) return say(words.t(key, { p1: minGap == null ? '—' : fmtNumber(minGap, lang(), { min: 0, max: 2 }) }), true)
  if (failure === 'INVALID_DECISION' && reason === 'ESZAMANLI') return say(words.t('hata.ESZAMANLI'), false)
  return (
    <FailureLine failure={failure} tone={failure === 'INVALID_DECISION' ? 'loss' : 'dim'}>
      {words.failure(failure)}
    </FailureLine>
  )
}

// ── the zone rows (pilot `renderList` :580-588) ────────────────────────────────────────────────────────────────────────
/** name · call · state; ZONE y0 – y1; waiting: DISTANCE + the bar + TIME LEFT; scoring: SCORING n/K + the move bar; the
 *  server's event sentence; RIGHT / WRONG tail. */
export function ZoneRows({ zone: z, raw, far, away, sentences }: { zone: Zone; raw: { bitisMs: number | null; olay: Parameters<typeof sentenceText>[0] | null } | null; far: number | null; away: number | null; sentences: Readonly<Record<string, string>> }) {
  const { t } = useTranslation('train')
  const l = lang()
  const live = active(z.st)
  const rk = readKey(z.okuma)
  const n = candleOf(z.st, z.closes, z.puanMumu)
  const event = raw?.olay ? sentenceText(raw.olay, sentences) : null
  const tail = tailKey(z.dogru)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <P17NameChip zone={z} muted={!live} />
        <span className="truncate text-xs text-fg">{rk ? t(rk) : '—'}</span>
        <span className="flex-1" />
        <P17StateBadge st={z.st} />
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.bolge', { p1: nameOf(z.side, z.n) })}</span>
        <span className="flex-1" />
        <span className={`shrink-0 text-xs tabular-nums ${sideClass(z.side)}`}>{rangeText(z.y0, z.y1, l)}</span>
      </div>
      {z.st === 'wait' && (
        <>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.uzaklik')}</span>
            <span className="flex-1" />
            <span className="shrink-0 text-xs tabular-nums text-data">{distanceText(z.uzaklikAtr, z.uzaklikFiyat, l)}</span>
          </div>
          <Gauge ratio={closeness(z.uzaklikAtr, far)} role="veri" size="orta" />
          <TimeLeft endMs={raw?.bitisMs ?? null} />
        </>
      )}
      {z.st === 'eval' && (
        <>
          {n != null && <span className="truncate text-[10px] tracking-[0.15em] tabular-nums text-amber-dim">{t('p03.puan', { p1: fmtNumber(n, l, { min: 0, max: 0 }), p2: fmtNumber(z.puanMumu, l, { min: 0, max: 0 }) })}</span>}
          <Gauge ratio={moveAway(z.bestAtr, away)} role="amber" size="orta" />
        </>
      )}
      {event && <p className="text-xs text-fg">{event}</p>}
      {tail && z.dogru != null && <p className={`text-xs ${rightRole(z.dogru) === 'kazanc' ? 'text-amber' : 'text-ember'}`}>{t(tail)}</p>}
    </div>
  )
}

// TIME LEFT to NOT TESTED — the server's `bitisMs`; display only (P04's row, the same key).
function TimeLeft({ endMs }: { endMs: number | null }) {
  const { t } = useTranslation('train')
  const now = useSecondClock()
  if (endMs == null) return null
  const left = (endMs - now) / 1000
  return <span className={`truncate text-xs tabular-nums ${left <= 60 ? 'text-gold' : 'text-fg'}`}>{t('p04.kalanSure', { p1: remainingText(left) })}</span>
}

// ── frame 3 «Your read» (pilot `renderF3` :621-651) ──────────────────────────────────────────────────────────────────
export function FocusCard({ zone: z, far, away, k }: { zone: Zone | null; far: number | null; away: number | null; k: number | null }) {
  const { t } = useTranslation('train')
  const l = lang()
  const kText = k != null ? fmtNumber(k, l, { min: 0, max: 0 }) : '—'
  return (
    <Card label={t('p17.okumanBaslik')} badge={z ? <P17StateBadge st={z.st} /> : <Badge tone="dim">—</Badge>}>
      <div className="flex flex-col gap-2" data-p17-focus={z ? z.st : 'none'}>
        {z ? (
          <>
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{`${nameOf(z.side, z.n)} · ${t(sideKey(z.side))}`}</span>
            <ReadRows zone={z} />
            <TouchRows zone={z} far={far} away={away} />
          </>
        ) : (
          <>
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p17.bolgeYok')}</span>
            <p className="text-xs text-amber-dim">{t('p17.okumaIpucu')}</p>
            <ReadRows zone={null} />
            <EmptyRow label={t('p04.degdi')} />
            <EmptyRow label={t('p16.tablo.mum')} />
            <EmptyRow label={t('p17.donmeEsigi')} />
            <EmptyRow label={t('p17.gecmeKapanisi')} />
          </>
        )}
        <p className="text-xs text-amber-dim">{t('p17.donmeNotu', { p1: kText })}</p>
      </div>
    </Card>
  )
}
function EmptyRow({ label }: { label: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className="flex-1" />
      <span className="shrink-0 text-xs text-amber-dim">—</span>
    </div>
  )
}

// Pilot `.bos` (:582): dashed frame, P04's title + P17's line.
function EmptyList() {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line px-3 py-4 text-center" data-p17-empty>
      <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.bos.baslik')}</span>
      <span className="text-xs text-amber-dim">{t('p17.bos.metin')}</span>
    </div>
  )
}

// The dragged draft (pilot `plot`): amber .22, dashed [4,3] edges, «SUPPORT?» / «RESISTANCE?» by the Server's rule.
function DragBand({ drag, side }: { drag: Drag; side: 'S' | 'R' | null }) {
  const { t } = useTranslation('train')
  const top = Math.min(drag.start, drag.end)
  const h = Math.max(2, Math.abs(drag.end - drag.start))
  const dash = `repeating-linear-gradient(90deg, ${palette.gold} 0 ${DRAFT_DASH[0]}px, transparent ${DRAFT_DASH[0]}px ${DRAFT_DASH[0]! + DRAFT_DASH[1]!}px)`
  return (
    <div className="pointer-events-none absolute inset-x-0 z-30" style={{ top, height: h }} data-p17-drag>
      <div className="absolute inset-0" style={{ background: palette.gold, opacity: FILLS.draft }} />
      <div className="absolute inset-x-0 top-0 h-px" style={{ background: dash }} />
      <div className="absolute inset-x-0 bottom-0 h-px" style={{ background: dash }} />
      {side && (
        <span className="absolute left-1 text-[10px] font-bold tracking-[0.12em] text-gold" style={{ top: top >= 14 ? -14 : 2 }}>
          {t(sideKey(side))}?
        </span>
      )}
    </div>
  )
}

// Pilot `gOrtu` + `gOrtuT` (:108-109 · :542-544): a half veil + one line.
function LockVeil() {
  const { t } = useTranslation('train')
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-4" data-p17-lock>
      <div className="absolute inset-0 bg-ink/50" />
      <p className="relative text-center text-xs text-fg">{t('p17.kilit.OFFLINE')}</p>
    </div>
  )
}

// The zone row's edge (line, corner 8) — the event's amber pulse (P04's rule).
function PulseEdge({ on, children }: { on: number | null; children: React.ReactNode }) {
  const reduce = useReducedMotion()
  const [share, setShare] = useState<number | null>(null)
  useEffect(() => {
    if (on == null) return setShare(null)
    if (pulseMode(true, reduce) === 'oneChange') {
      setShare(1)
      const id = setTimeout(() => setShare(null), PULSE_S * PULSE_N * 1000)
      return () => clearTimeout(id)
    }
    let raf = 0
    const step = () => {
      const p = pulseAmber((performance.now() - on) / 1000)
      setShare(p)
      if (p != null) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [on, reduce])
  return (
    <div className="relative rounded-lg border border-line px-2.5 py-1.5" data-p17-zone>
      {share != null && <div aria-hidden className="pointer-events-none absolute -inset-px rounded-lg border border-gold" style={{ opacity: share }} />}
      {children}
    </div>
  )
}

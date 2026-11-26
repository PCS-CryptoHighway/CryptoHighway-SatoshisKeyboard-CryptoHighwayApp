import { trainNow } from '../../../core/clock'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtNumber, fmtMultiplier, priceDigits } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../i18n'
import { roundEnded, type Campaign, type Round, type TrainFailure } from '../../../api/train'
import { readVisible } from '../../../api/train/bolge'
import { useFeedStatus } from '../../../store/prices'
import { playTrain } from '../../../store/sunucu/train'
import { palette } from '../../../theme/palette'
import { TrainChart, type Band, type DragEvent, type Point, type TrainChartApi, type TrainLine } from '../chart/TrainChart'
import { EMPTY_LAYERS } from '../chart/layers'
import { CANDLE_COUNT, intervalOf, intervalSeconds } from '../chart/sunum'
import { Badge, Card, FailureLine, Row, lang, lessonInfoId, useTrainWords } from '../parts'
import { CharacterLine, sentenceRows, sentenceText } from '../scorecard/TeacherLine'
import { Gauge } from '../widgets/Gauge'
import { TrainToast, type TrainToastContent } from '../widgets/TrainToast'
import type { PatternProps } from '.'
import { useSecondClock } from './BreakoutParts'
import { NoLivePrice, priceText } from './tp-sl-tur/P01Parts'
import { DRAFT_DASH, FILL_DRAFT, PULSE_N, PULSE_S, STATE_WORD, TAP_PX, active, bands, closeness, draftSideY, drawLocked, focus, moveAway, newEvents, pulseAmber, pulseMode, soundOf, stateRole, toPlay, toastEvent, touchCandle, windowStartMs, zoneName, type BandRole, type Trace, type Zone, type ZoneRole, type ZoneState } from './zones/sunum'

// P04 `bolge` — the web twin of iOS SKKalipBolge (TI-3d · R3 I3 · Brif 545; pilot P04-T013 «support and resistance»).
// The player draws a support / resistance zone on the live BTC chart — drags up or down (two ends) or taps once (the server
// builds a TAPH-ATR zone). One request `POST /sefer/:id/tur {kalip: "bolge", karar: {cizim: {a, b, dokunus}}}`; the SERVER
// locks the zone (closed 5m candle ATR, turns, side), watches it 24 h and scores it on real candles: WAITING · SCORING · HELD ·
// BROKEN · NO REACTION · NOT TESTED · VOID (KARAR 140). A round = 3 zones; the server picks the round.
// NO MATH (§3.11 · KARAR 61): the client's one product is the drawing's two prices — the pointer's height turned into a price
// by the chart's OWN scale (`priceAt`, lightweight-charts `coordinateToPrice`). Band, side, state, turns, closes, countdown
// (`bitisMs`), scorecard — the server's (`gorunurDurum.bolgeler` · `sonuc.bolgeler`). A refusal's reason is `details.neden`
// → `p04.ret.*`. A field absent → its row is not drawn. NO REQUEST of its own: the player's read rhythm brings the states.
// EVENTS (KARAR 143, zones/sunum.ts): toast (the server's `olay` sentence, 4.5 s) + a pulse on the zone row + the catalog
// sound, once: no old event on opening, a second read does not repeat, the read that closes the round leaves its sound to
// the player's round sound. Sound: the drawing press and the accepted lock / refusal play in the player's `openRound`.

const P04_REASONS = ['MAXZ', 'FIYATI_KAPSIYOR', 'FIYATA_YAKIN', 'TUR_DOLU'] as const
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const constNum = (c: PatternProps['lesson']['constants'], k: string) => num(c[k]?.value)
const two = (n: number) => fmtNumber(n, lang(), { min: 2, max: 2 })
// A distance in dollars carries the ZONE's price digits (the W-3 / iOS P03 rule `fiyatBasamagi(referans)`): BTC's $900 is
// «$900.00» · TR «$900,00» — its own size would give TR «$900,000», read as nine hundred thousand.
const distanceText = (d: number, reference: number) => `$${fmtNumber(Math.abs(d), lang(), { min: priceDigits(reference), max: priceDigits(reference) })}`

// The campaign's running P04 round (zones not full or being scored), and every P04 round's zones (bands, events).
export const runningZoneRound = (c: Campaign): Round | null => [...c.rounds].reverse().find((r) => r.pattern === 'bolge' && !roundEnded(r.state)) ?? null
export const zonesOf = (r: Round | null): Zone[] => (r ? (readVisible(r.visible)?.bolgeler ?? []) : [])
export const allZones = (c: Campaign): Zone[] => c.rounds.filter((r) => r.pattern === 'bolge').flatMap((r) => zonesOf(r))
export const tracesOf = (c: Campaign): Trace[] =>
  c.rounds.filter((r) => r.pattern === 'bolge').flatMap((r) => zonesOf(r).map((z) => ({ id: z.id, roundId: r.id, st: String(z.st), touchT: z.touchT, resT: z.resT, roundEnded: roundEnded(r.state) })))

// Role → class / paint (plan §0.3; iOS SKDefterRol.renk · bantHex), written out so the CSS build sees them.
const ROLE_BADGE: Readonly<Record<ZoneRole, 'dim' | 'amber' | 'up' | 'loss'>> = { soluk: 'dim', amber: 'amber', veri: 'up', zarar: 'loss' }
export const BAND_PAINT: Readonly<Record<BandRole, string>> = { destek: palette.data, direnc: palette.ember, soluk: palette.accentDim, taslak: palette.gold }
const sideText = (side: string) => (side === 'S' ? 'p04.taraf.S' : 'p04.taraf.R')
const sideClass = (side: string) => (side === 'S' ? 'text-data' : 'text-ember')
// m:ss, h:mm:ss above an hour — rounded UP (iOS SKM3Bicim.kalan / sure: it ends without showing zero) · stays at 0:00.
export function remainingText(sec: number): string {
  const s = Math.max(0, Math.ceil(sec))
  const p = (n: number) => String(n).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`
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

type Draft = { start: number; end: number; startPrice: number | null }

export function Zones({ lesson, campaign, player }: PatternProps) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const k = lesson.constants
  const symbol = typeof k.SYM?.value === 'string' ? k.SYM.value : null
  const iv = intervalOf(typeof k.IV?.value === 'string' ? k.IV.value : null)
  const ivSec = iv ? intervalSeconds(iv) : null
  const open = campaign.state === 'ACIK'
  const running = runningZoneRound(campaign)
  const visible = running ? readVisible(running.visible) : null
  const zones = visible?.bolgeler ?? []
  const every = allZones(campaign)
  const live = visible?.canli?.fiyat ?? null
  const feed = useFeedStatus(symbol ?? '')
  const locked = open && drawLocked(running == null || live != null, feed !== 'live' && feed !== 'lastTrade')

  // The drawing (iOS @GestureState taslak + gonderilen): pointer heights on the chart, never a price sent from here.
  const api = useRef<TrainChartApi | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [sent, setSent] = useState<Draft | null>(null)
  const [liveY, setLiveY] = useState<number | null>(null)
  const [drawFailure, setDrawFailure] = useState<TrainFailure | null>(null)
  const busy = useRef(false)
  // Events (KARAR 143): the previous read's traces (this view's; null on opening → no old event plays).
  const previous = useRef<Trace[] | null>(null)
  const [toast, setToast] = useState<TrainToastContent | null>(null)
  const [pulse, setPulse] = useState<{ id: string; at: number } | null>(null)
  useEffect(() => {
    setDraft(null)
    setSent(null)
    setDrawFailure(null)
    setToast(null)
    setPulse(null)
    previous.current = null
  }, [campaign.id])

  const traces = tracesOf(campaign)
  const traceKey = JSON.stringify(traces)
  useEffect(() => {
    const events = newEvents(previous.current, traces)
    previous.current = traces
    const last = toastEvent(events)
    if (!last) return
    const z = every.find((x) => x.id === last.zoneId)
    const text = z?.olay ? sentenceText(z.olay, lesson.resultSentences) : null
    if (text) setToast({ id: `${last.zoneId}·${last.event}`, text })
    setPulse({ id: last.zoneId, at: performance.now() })
    const s = toPlay(events)
    if (s) playTrain(webSound(soundOf(s).sound))
  }, [traceKey])
  // 545 d1 K3 · «only fresh events»: leaving the tab = reopening — the first read after it only builds the trace.
  useEffect(() => {
    const f = () => {
      if (document.visibilityState === 'hidden') previous.current = null
    }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])

  // The chart: bands (watched .16 side colour · ended .10 muted, in the window), edges, the threshold, the touch points.
  const start = windowStartMs(trainNow(), ivSec, CANDLE_COUNT)
  const zb = bands(every, start)
  const names = new Map(every.map((z) => [z.id, zoneName(z)]))
  const lines: TrainLine[] = [
    ...zb.flatMap((b) => [
      { id: `train.bolge.${b.id}.ust`, price: b.top, color: BAND_PAINT[b.role], style: 'solid' as const, title: names.get(b.id) ?? '' },
      { id: `train.bolge.${b.id}.alt`, price: b.bottom, color: BAND_PAINT[b.role], style: 'solid' as const, title: '' },
    ]),
    ...zones.filter((z) => z.st === 'eval').map((z) => ({ id: `train.bolge.${z.id}.esik`, price: z.tutmaEsigi, color: palette.data, style: 'dashed' as const, title: t('p04.tutmaEsigi') })),
  ]
  const bandKey = JSON.stringify(zb) + JSON.stringify(every.map((z) => [z.id, z.touchT, z.touchP]))
  const layers = useMemo(() => {
    const b: Band[] = zb.map((x) => ({ id: x.id, top: x.top, bottom: x.bottom, color: BAND_PAINT[x.role], opacity: x.fill, label: names.get(x.id) ?? null }))
    const p: Point[] = every.flatMap((z) => {
      const at = z.touchT != null && z.touchP != null ? touchCandle(z.touchT, ivSec, start) : null
      return at == null ? [] : [{ id: `train.bolge.${z.id}.degme`, timeSec: at, price: z.touchP!, color: palette.gold }]
    })
    return b.length || p.length ? { ...EMPTY_LAYERS, bands: b, points: p } : EMPTY_LAYERS
  }, [bandKey])

  const onDrag = (e: DragEvent) => {
    if (busy.current || locked || !open) return
    if (e.phase === 'start') {
      setDraft({ start: e.y, end: e.y, startPrice: e.price })
      setLiveY(live != null ? (api.current?.y(live) ?? null) : null)
    } else if (e.phase === 'move') setDraft((d) => (d ? { ...d, end: e.y } : d))
    else {
      const d = draft ? { ...draft, end: e.y } : null
      setDraft(null)
      if (d) void draw(d, e.price)
    }
  }
  const draw = async (d: Draft, endPrice: number | null) => {
    const tap = Math.abs(d.end - d.start) < TAP_PX
    const a = d.startPrice
    const b = tap ? a : endPrice
    if (a == null || a <= 0 || b == null || b <= 0) return
    busy.current = true
    setSent(d)
    setDrawFailure(null)
    const f = await player.openRound('bolge', { cizim: { a, b, dokunus: tap } })
    busy.current = false
    setSent(null)
    setDrawFailure(f)
  }
  const shownDraft = draft ?? sent
  const side = shownDraft ? draftSideY(shownDraft.start, shownDraft.end, liveY) : null
  const sentences = sentenceRows(campaign.scorecard ?? campaign.interimScorecard, lesson.pattern)
  const tested = every.filter((z) => z.st === 'held' || z.st === 'broken' || z.st === 'flat').length
  const f = focus(zones)
  const info = lessonInfoId(lesson.id)
  const taph = constNum(k, 'TAPH')

  return (
    <div className="flex flex-col gap-3" data-train-p04>
      {symbol && (
        <div className="relative">
          <TrainChart symbol={symbol} interval={iv} lines={lines} layers={layers} onApi={(a) => (api.current = a)} onDrag={open && !locked ? onDrag : undefined} />
          {shownDraft && <DraftBand draft={shownDraft} side={side} />}
          {locked && <LockVeil />}
          <div className="pointer-events-none absolute inset-x-0 top-3 z-40">
            <TrainToast content={toast} onDone={(id) => setToast((c) => (c?.id === id ? null : c))} />
          </div>
        </div>
      )}
      {f && <FocusCard zone={f} far={constNum(k, 'FAR')} away={constNum(k, 'AWAY')} />}
      <Card info={info} badge={<RoundBadge open={open} running={running} />} label={<span aria-hidden />}>
        <div className="flex flex-col gap-3">
          {player.failure == null && zones.some((z) => active(String(z.st))) && <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.izliyor')}</span>}
          {zones.length === 0 && open && <EmptyList />}
          {zones.map((z) => (
            <PulseEdge key={z.id} on={pulse?.id === z.id ? pulse.at : null}>
              <ZoneRows zone={z} live={visible?.canli ?? null} far={constNum(k, 'FAR')} away={constNum(k, 'AWAY')} closesOf={constNum(k, 'K')} sentences={lesson.resultSentences} />
            </PulseEdge>
          ))}
          {/* KARAR 141 · pilot :689: the waiting character line, the count = the server's tested zones; the sentence drops it. */}
          {open && sentences.length === 0 && <CharacterLine>{t('p04.karakter.bekliyor', { p1: fmtNumber(tested, lang(), { min: 0, max: 0 }) })}</CharacterLine>}
          {open && (
            <>
              <p className="text-xs text-fg">{t('p04.ciz')}</p>
              {taph != null && <p className="text-xs text-amber-dim">{t('p04.dokun', { p1: fmtNumber(taph, lang(), { min: 0, max: 2 }) })}</p>}
            </>
          )}
          {drawFailure && <DrawFailure failure={drawFailure} reason={player.refusal ?? null} minGap={constNum(k, 'MINGAP')} words={w} />}
        </div>
      </Card>
    </div>
  )
}

const webSound = (s: 'tradeOpen' | 'win' | 'loss' | 'dismiss') => (s === 'tradeOpen' ? 'open' : s)

// The refusal (iOS SKTrainHatasi): P04's four reasons in its own words (FIYATA_YAKIN carries the lesson's MINGAP) — a
// refused decision is the loss tone; the simultaneous write (ESZAMANLI) is not the player's error → muted; else the one line.
export function DrawFailure({ failure, reason, minGap, words }: { failure: TrainFailure; reason: string | null; minGap: number | null; words: ReturnType<typeof useTrainWords> }) {
  // A whole sentence: it wraps (the one-line `Line` cut it at 375 px).
  const say = (text: string, loss: boolean) => (
    <p role="status" className={`text-xs ${loss ? 'text-ember' : 'text-amber-dim'}`}>
      {text}
    </p>
  )
  if (failure === 'INVALID_DECISION' && reason && (P04_REASONS as readonly string[]).includes(reason))
    return say(words.t(`p04.ret.${reason}`, { p1: minGap == null ? '—' : fmtNumber(minGap, lang(), { min: 0, max: 2 }) }), true)
  if (failure === 'INVALID_DECISION' && reason === 'ESZAMANLI') return say(words.t('hata.ESZAMANLI'), false)
  return (
    <FailureLine failure={failure} tone={failure === 'INVALID_DECISION' ? 'loss' : 'dim'}>
      {words.failure(failure)}
    </FailureLine>
  )
}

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

export function StateBadge({ st }: { st: string }) {
  const { t } = useTranslation('train')
  const word = (STATE_WORD as Record<string, string>)[st]
  return (
    <Badge tone={ROLE_BADGE[stateRole(st)]} dot={active(st)}>
      {word ? t(word) : '—'}
    </Badge>
  )
}
export function NameBadge({ zone }: { zone: Pick<Zone, 'side' | 'n'> }) {
  return <span className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${zone.side === 'S' ? 'bg-data' : 'bg-ember'}`}>{zoneName(zone)}</span>
}

// The draft (pilot `plot` :487): amber .22 fill, dashed [4,3] edges, «SUPPORT?» / «RESISTANCE?» by the server's rule.
function DraftBand({ draft, side }: { draft: Draft; side: 'S' | 'R' | null }) {
  const { t } = useTranslation('train')
  const top = Math.min(draft.start, draft.end)
  const h = Math.max(2, Math.abs(draft.end - draft.start))
  const dash = `repeating-linear-gradient(90deg, ${palette.gold} 0 ${DRAFT_DASH[0]}px, transparent ${DRAFT_DASH[0]}px ${DRAFT_DASH[0]! + DRAFT_DASH[1]!}px)`
  return (
    <div className="pointer-events-none absolute inset-x-0 z-30" style={{ top, height: h }} data-p04-draft>
      <div className="absolute inset-0" style={{ background: palette.gold, opacity: FILL_DRAFT }} />
      <div className="absolute inset-x-0 top-0 h-px" style={{ background: dash }} />
      <div className="absolute inset-x-0 bottom-0 h-px" style={{ background: dash }} />
      {side && (
        <span className="absolute left-1 text-[10px] font-bold tracking-[0.12em] text-gold" style={{ top: top >= 14 ? -14 : 2 }}>
          {t(sideText(side))}?
        </span>
      )}
    </div>
  )
}

// Pilot `.tel .perde` + `gOrtuT` (P04-T013:528-531): a half veil + one line; the drawing surface is off underneath.
function LockVeil() {
  const { t } = useTranslation('train')
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-4" data-p04-lock>
      <div className="absolute inset-0 bg-ink/50" />
      <p className="relative text-center text-xs text-fg">{t('p04.kilit')}</p>
    </div>
  )
}

// Pilot `.zr` edge (line, corner 8) — the event's amber pulse: two eased pulses, or one colour change with reduced motion.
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
    <div className="relative rounded-lg border border-line px-2.5 py-1.5" data-p04-zone>
      {share != null && <div aria-hidden className="pointer-events-none absolute -inset-px rounded-lg border border-gold" style={{ opacity: share }} />}
      {children}
    </div>
  )
}

// One zone (iOS bolgeSatirlari): name · side · state · ZONE y0 – y1 · EARLIER TURNS · the live rows · the event sentence ·
// the countdown (waiting) or SCORING n/K (being scored).
export function ZoneRows({ zone: z, live, far, away, closesOf, sentences }: { zone: Zone; live: { fiyat: number } | null; far: number | null; away: number | null; closesOf: number | null; sentences: Readonly<Record<string, string>> }) {
  const { t } = useTranslation('train')
  const l = lang()
  const st = String(z.st)
  const event = z.olay ? sentenceText(z.olay, sentences) : null
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <NameBadge zone={z} />
        <span className="truncate text-xs text-fg">{t(sideText(String(z.side)))}</span>
        <span className="flex-1" />
        <StateBadge st={st} />
      </div>
      <Row label={t('p04.bolge', { p1: zoneName(z) })} value={`${priceText(z.y0)} – ${priceText(z.y1)}`} valueClass={sideClass(String(z.side))} />
      <span className="truncate text-[10px] tracking-[0.15em] tabular-nums text-amber-dim">{t('p04.donus', { p1: fmtNumber(z.turns, l, { min: 0, max: 0 }) })}</span>
      {st === 'wait' &&
        (z.uzaklik ? (
          <>
            {/* the longest label of the row set: it wraps instead of cutting at 375 px */}
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.uzaklik')}</span>
              <span className="flex-1" />
              <span className="shrink-0 text-xs tabular-nums text-data">{`${distanceText(z.uzaklik.fiyat, z.y0)} · ${fmtMultiplier(z.uzaklik.atr, l)} ATR`}</span>
            </div>
            <Gauge ratio={closeness(z.uzaklik.atr, far)} role="veri" size="orta" />
          </>
        ) : live == null ? (
          <NoLivePrice />
        ) : null)}
      {st === 'eval' && (
        <>
          <Row label={t('p04.degdi')} value={z.touchP != null ? priceText(z.touchP) : '—'} />
          {away != null && (
            <>
              <Row label={t('p04.uzaklasma')} value={`${z.bestAtr != null ? two(z.bestAtr) : '—'} / ${two(away)} ATR`} valueClass="text-gold" />
              <Gauge ratio={moveAway(z.bestAtr, away)} role="amber" size="orta" />
            </>
          )}
        </>
      )}
      {active(st) && (
        <>
          <Row label={t('p04.tutmaEsigi')} value={priceText(z.tutmaEsigi)} />
          <Row label={t('p04.kirilmaKapanisi')} value={priceText(z.kirilmaKapanisi)} />
        </>
      )}
      {event && <p className="text-xs text-fg">{event}</p>}
      {st === 'wait' && <TimeLeft endMs={z.bitisMs} />}
      {st === 'eval' && z.closes != null && closesOf != null && (
        <span className="truncate text-[10px] tracking-[0.15em] tabular-nums text-amber-dim">{t('p03.puan', { p1: fmtNumber(z.closes, l, { min: 0, max: 0 }), p2: fmtNumber(closesOf, l, { min: 0, max: 0 }) })}</span>
      )}
    </div>
  )
}

// TIME LEFT to NOT TESTED — the server's `bitisMs` (the client adds no time); display only. Blok 535-a: a value, one threshold.
function TimeLeft({ endMs }: { endMs: number | null }) {
  const { t } = useTranslation('train')
  const now = useSecondClock()
  const left = endMs == null ? null : (endMs - now) / 1000
  return <span className={`truncate text-xs tabular-nums ${left != null && left <= 60 ? 'text-gold' : 'text-fg'}`}>{t('p04.kalanSure', { p1: left == null ? '—' : remainingText(left) })}</span>
}

// K3 focus card (pilot `renderF3` :589-612): scored → last tested → nearest waiting; a big value + the big bar.
export function FocusCard({ zone: z, far, away }: { zone: Zone; far: number | null; away: number | null }) {
  const { t } = useTranslation('train')
  const st = String(z.st)
  const held = st === 'held'
  return (
    <Card label={`${zoneName(z)} · ${t(sideText(String(z.side)))}`} badge={<StateBadge st={st} />}>
      <div className="flex flex-col gap-2" data-p04-focus>
        {st === 'wait' ? (
          <>
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.uzaklik')}</span>
            <span className="truncate text-lg font-bold tabular-nums text-data">{z.uzaklik ? `${two(z.uzaklik.atr)} ATR · ${distanceText(z.uzaklik.fiyat, z.y0)}` : '—'}</span>
            <Gauge ratio={closeness(z.uzaklik?.atr ?? null, far)} role="veri" size="buyuk" />
          </>
        ) : (
          <>
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.uzaklasma')}</span>
            <span className={`truncate text-lg font-bold tabular-nums ${held ? 'text-data' : 'text-gold'}`}>{`${z.bestAtr != null ? two(z.bestAtr) : '—'} / ${away != null ? two(away) : '—'} ATR`}</span>
            <Gauge ratio={moveAway(z.bestAtr, away)} role={held ? 'veri' : 'amber'} size="buyuk" />
            <Row label={t('p04.degdi')} value={z.touchP != null ? priceText(z.touchP) : '—'} />
          </>
        )}
        <Row label={t('p04.tutmaEsigi')} value={priceText(z.tutmaEsigi)} />
        <Row label={t('p04.kirilmaKapanisi')} value={priceText(z.kirilmaKapanisi)} />
      </div>
    </Card>
  )
}

// Pilot `.bos` (P04-T013:39, :552): dashed frame, a title + one line.
function EmptyList() {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line px-3 py-4 text-center" data-p04-empty>
      <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.bos.baslik')}</span>
      <span className="text-xs text-amber-dim">{t('p04.bos.metin')}</span>
    </div>
  )
}

// The closed P04 round's zones — the server's `sonuc.bolgeler` (`bolgeTurKarnesi`): pilot K4 table (P04-T013:653-656) ZONE ·
// TALL · GAP · TURNS · RESULT; tall / gap the ATR multiple at the lock (`wAtr` / `dAtr`, the server's). In the scorecard's
// round part (iOS SKKarne › SKBolgeKarnesi). A row of the wrong shape drops; no tall / gap → «—».
type TableRow = { name: string; side: string; st: ZoneState; turns: number; wAtr: number | null; dAtr: number | null }
export function tableRows(round: Round): TableRow[] {
  const raw = round.result?.bolgeler
  if (!Array.isArray(raw)) return []
  return raw.flatMap((h) => {
    const o = h && typeof h === 'object' ? (h as Record<string, unknown>) : null
    const st = o?.st
    if (typeof o?.ad !== 'string' || (o.side !== 'S' && o.side !== 'R') || typeof st !== 'string' || !(st in STATE_WORD) || num(o.turns) == null) return []
    return [{ name: o.ad, side: o.side, st: st as ZoneState, turns: num(o.turns)!, wAtr: num(o.wAtr), dAtr: num(o.dAtr) }]
  })
}
export function ZoneRoundTable({ round }: { round: Round }) {
  const { t } = useTranslation('train')
  const rows = tableRows(round)
  if (rows.length === 0) return null
  const l = lang()
  const cell = 'w-12 shrink-0 text-right tabular-nums'
  return (
    <div className="flex flex-col gap-1.5" data-p04-table>
      <div className="flex items-baseline gap-1.5 text-[10px] tracking-[0.15em] text-amber-dim">
        <span className="min-w-0 flex-1 truncate">{t('p04.tablo.bolge')}</span>
        <span className={cell}>{t('p04.tablo.boy')}</span>
        <span className={cell}>{t('p04.tablo.ara')}</span>
        <span className={cell}>{t('p04.tablo.donus')}</span>
        <span className="w-24 shrink-0 text-right">{t('p04.tablo.sonuc')}</span>
      </div>
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-1.5 text-xs text-fg">
          <span className="min-w-0 flex-1">
            <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${r.side === 'S' ? 'bg-data' : 'bg-ember'}`}>{r.name}</span>
          </span>
          <span className={cell}>{r.wAtr != null ? fmtNumber(r.wAtr, l, { min: 2, max: 2 }) : '—'}</span>
          <span className={cell}>{r.dAtr != null ? fmtNumber(r.dAtr, l, { min: 1, max: 1 }) : '—'}</span>
          <span className={cell}>{fmtNumber(r.turns, l, { min: 0, max: 0 })}</span>
          <span className="flex w-24 shrink-0 justify-end">
            <Badge tone={ROLE_BADGE[stateRole(r.st)]}>{t(STATE_WORD[r.st])}</Badge>
          </span>
        </div>
      ))}
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.tablo.not')}</span>
    </div>
  )
}

// P18 `akis` «Delta reading» — the web twin of iOS SKKalipAkis + SKP18Parcalari · SKP18PiyasaTablosu · SKP18Karnesi (I-P18b;
// pilot P18-T095). The Server's card machine (kalip/akis.ts): PENCERE → KAYIT → CAGRI → KILITLI · SECILMEDI · VOID (nodata ·
// offline). The engine keeps the round ACIK; the cards live in `gorunurDurum.kartlar`. Both player actions are
// `POST /sefer/:id/tur` (flow/sunum `cardBody` · `pickBody`): open a card `{islem:'kart', sym}` · pick `{islem:'sec', okuma}`.
// THE CARD OPENS BY ITSELF (pilot H:558-570 · d1 E2): the screen open, the campaign open, no active card and no card for this
// window → the view opens it for the chosen symbol; the SERVER picks W by its own clock. A lasting answer is not repeated
// in the same window (no flood) — one muted line under the card (in-between state 12); a lost request is tried again in the
// same window after 2 · 4 · 8 s, at most 4 tries (566). The gate is read from the effect's OWN key (566 diagnosis).
// RHYTHM (§3 lesson 8 · d1 K5): while the window runs / its record is awaited `GET /sefer` at the close (1…15 s) and every
// 2 s for the 30 s after it; else every 15 s (in front). The market table: on opening, then 20 s after each window close.
// NO MATH (§3.11 · KARAR 61 · KARAR 146): every measure, reading, hit, try and band is the server's. The countdown is drawn
// from `sonKararMs` (stays at 0:00). issue 433 (iOS issue 432 decision A, the P03 role): when the call's countdown reaches 0 the
// reading keys leave and «Decision window closed.» takes their place — the server's 409 rule `now ≥ sonKararMs` on the Train
// clock (`windowShut` · useSecondClock = the server's wall instant, iOS issue 500); the server's 409 WINDOW_CLOSED opens the same
// line. issue 435: the badge and the book row of a shut call say muted WAITING, not CALL OPEN · issue 437: no «Pick one…».
import { trainNow } from '../../../core/clock'
import { useEffect, useRef, useState } from 'react'
import { fmtCount, type MoneyLang } from '@ch/sk-core/core/format'
import { fetchPreview, trainFailure, type Round, type TrainFailure } from '../../../api/train'
import { currentRound, retryable } from '../../../store/sunucu/train'
import { useQuote } from '../../../store/prices'
import { palette } from '../../../theme/palette'
import { TrainChart } from '../chart/TrainChart'
import { EMPTY_LAYERS, type LayerData } from '../chart/layers'
import { retryAfterMs } from '../chart/sunum'
import { Badge, Card, lessonInfoId, useTrainWords } from '../parts'
import { Chip } from '../widgets/Chips'
import { Gauge } from '../widgets/Gauge'
import type { PatternProps } from '.'
import { useSecondClock } from './BreakoutParts'
import { countdownClass, leftSpoken, leftText, windowShut } from './Breakout'
import { DeltaStrip, MarketTable, ROLE_TEXT, Row, useWords } from './FlowParts'
import { dollars, gapText } from './impulse/sunum'
import {
  DASH,
  LONG_RHYTHM_S,
  READINGS,
  badgeOf,
  bandText,
  bookText,
  callRatio,
  cardBackoff,
  cardBody,
  cardOpens,
  chipLine,
  currentWindow,
  windowRows,
  type WindowMeasure,
  measureRows,
  pickBody,
  readPreview,
  readVisible,
  readWatch,
  readingName,
  rhythm,
  short,
  stripAxis,
  stripPoints,
  thisWindowShown,
  voidNote,
  windowStart,
  wholeText,
  windowText,
  type ActiveCard,
  type AnyReading,
  type Last,
  type Preview,
  type Visible,
  type WatchRow,
  type Words,
} from './flow/sunum'
import { clearChoice, readChoice, writeChoice } from './flow/secim'
import { FitValue } from '../../../components/layout/FitValue'

function useInFront(): boolean {
  const [f, setF] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    const on = () => setF(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return f
}

type Constants = PatternProps['lesson']['constants']
const numberOf = (k: Constants, n: string) => (typeof k[n]?.value === 'number' && Number.isFinite(k[n]!.value) ? (k[n]!.value as number) : null)
/** The lesson's constants the view reads (iOS: `SYMS` the server's form `BTCUSDT`, `WIN_MS`, `CALL_S`, `P_FLAT`, `D_FLAT`). */
export function lessonSetup(k: Constants) {
  const syms = typeof k.SYMS?.value === 'string' ? k.SYMS.value.split(',').map((s) => s.trim()).filter((s) => s !== '') : []
  const win = numberOf(k, 'WIN_MS')
  return { symbols: syms, winMs: win == null ? null : Math.trunc(win), callS: numberOf(k, 'CALL_S'), pFlat: numberOf(k, 'P_FLAT'), dFlat: numberOf(k, 'D_FLAT') }
}
export type Setup = ReturnType<typeof lessonSetup>

/** The P18 round of the campaign (the engine keeps one ACIK round): the latest. */
const roundOf = (r: Round | null) => (r && r.pattern === 'akis' ? r : null)
/** X194: the transient answers = iOS `SKTrainHatasi.yinelenir` (store `retryable`): no answer · 429 · ESZAMANLI. */
export const transient = (f: TrainFailure | null, refusal: string | null = null) => retryable(f, refusal)

export function Flow(props: PatternProps) {
  return <Akis key={props.campaign.id} {...props} />
}

function Akis({ lesson, campaign, player }: PatternProps) {
  const setup = lessonSetup(lesson.constants)
  const front = useInFront()
  const round = roundOf(currentRound(campaign))
  const g = round ? readVisible(round.visible) : null
  const watch = readWatch(campaign.watch?.p18Izleme)
  const open = campaign.state === 'ACIK'
  const active = g?.etkinKart ?? null
  // X210: the NEXT choice comes back from this run's local record on a reload (before the first card by itself).
  const [selected, setSelected] = useState<string | null>(() => readChoice(campaign.id, open, setup.symbols))
  const [busy, setBusy] = useState(false)
  const [openFailure, setOpenFailure] = useState<TrainFailure | null>(null)
  const [pickFailure, setPickFailure] = useState<TrainFailure | null>(null)
  const [closedW, setClosedW] = useState<number | null>(null)
  const [readFailed, setReadFailed] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [win, setWin] = useState(0)
  const [retry, setRetry] = useState(0)
  const tried = useRef(new Set<number>())
  const tries = useRef(new Map<number, number>())
  const busyRef = useRef(false)

  // X210: written as the choice changes while the run is open; removed once this run is no longer open.
  useEffect(() => {
    if (selected != null && open) writeChoice(campaign.id, selected)
  }, [selected, open, campaign.id])
  useEffect(() => clearChoice(campaign.id, open), [campaign.id, open])

  // The window clock: `win` turns at each window start (sleeps to the next one, at most 60 s).
  useEffect(() => {
    const winMs = setup.winMs
    if (winMs == null || winMs <= 0) return
    let t: number | null = null
    const step = () => {
      const now = trainNow()
      const w0 = windowStart(now, winMs)
      setWin(w0)
      t = window.setTimeout(step, Math.min(60, Math.max(1, (w0 + winMs - now) / 1_000 + 0.5)) * 1_000)
    }
    step()
    return () => {
      if (t != null) window.clearTimeout(t)
    }
  }, [setup.winMs])

  // The card by itself — the gate from this effect's own key (an old effect never tries the new window).
  const sym = selected ?? setup.symbols[0] ?? null
  const cardsW = g?.kartlar.map((k) => k.W) ?? []
  const key = [open, readFailed, active != null, cardsW.join(','), win, sym, retry].join('|')
  useEffect(() => {
    const body = sym ? cardBody(sym) : null
    if (!body || busyRef.current || !cardOpens(open, readFailed, active != null, cardsW, win, tried.current)) return
    const w0 = win
    tried.current.add(w0)
    busyRef.current = true
    setBusy(true)
    void player.openRound('akis', body).then((f) => {
      busyRef.current = false
      setBusy(false)
      setOpenFailure(f)
      if (f === 'CAMPAIGN_CLOSED') void player.refresh()
      const n = (tries.current.get(w0) ?? 0) + 1
      tries.current.set(w0, n)
      const wait = cardBackoff(transient(f, player.refusalNow?.() ?? null), n)
      if (wait == null) return
      window.setTimeout(() => {
        tried.current.delete(w0)
        setRetry((r) => r + 1)
      }, wait * 1_000)
    })
  }, [key])

  // The rhythm: the short one while the window runs / its record is awaited, else 15 s; only open and in front.
  const rhythmKey = `${open}|${front}|${active?.durum ?? ''}|${active?.W ?? ''}|${round?.id ?? ''}`
  useEffect(() => {
    if (!open || !front) return
    let t: number | null = null
    let stop = false
    const arm = () => {
      const s = rhythm(active?.durum ?? null, active?.W ?? null, setup.winMs, trainNow()) ?? LONG_RHYTHM_S
      t = window.setTimeout(() => {
        void player.refresh().then((ok) => {
          setReadFailed(!ok)
          if (!stop) arm()
        })
      }, s * 1_000)
    }
    arm()
    return () => {
      stop = true
      if (t != null) window.clearTimeout(t)
    }
  }, [rhythmKey])

  // The market table: on opening, then 20 s after each window close; an error → backoff; a lasting one ends it.
  useEffect(() => {
    const c = new AbortController()
    let t: number | null = null
    let n = 0
    const run = async () => {
      const r = await fetchPreview(campaign.id, {}, readPreview, c.signal)
      if (c.signal.aborted) return
      let wait: number
      if (r.ok) {
        setPreview(r.data)
        n = 0
        const winMs = setup.winMs
        if (winMs == null || winMs <= 0) return
        const now = trainNow()
        wait = Math.max(5_000, windowStart(now, winMs) + winMs + 20_000 - now)
      } else {
        const f = trainFailure(r)
        if (f === 'account' || f === 'notFound' || f === 'closed' || f === 'CAMPAIGN_CLOSED' || f === 'notReady') return
        setPreview(null)
        n += 1
        wait = retryAfterMs(r.status === 429 ? 'limited' : 'error', n) ?? 30_000
      }
      t = window.setTimeout(() => void run(), wait)
    }
    void run()
    return () => {
      c.abort()
      if (t != null) window.clearTimeout(t)
    }
  }, [campaign.id])

  const pick = async (k: ActiveCard, o: AnyReading) => {
    const body = pickBody(o)
    if (busyRef.current || !body) return
    busyRef.current = true
    setBusy(true)
    const f = await player.openRound('akis', body)
    setPickFailure(f)
    if (f === 'WINDOW_CLOSED') setClosedW(k.W)
    if (f === 'CAMPAIGN_CLOSED') void player.refresh()
    busyRef.current = false
    setBusy(false)
  }

  return (
    <FlowView
      setup={setup}
      campaignOpen={open}
      g={g}
      watch={watch}
      selected={selected}
      onSelect={(s) => setSelected(s)}
      readFailed={readFailed}
      openFailure={openFailure}
      busy={busy}
      onPick={(k, o) => void pick(k, o)}
      pickFailure={pickFailure}
      closedW={closedW}
      preview={preview}
      info={lessonInfoId(lesson.id)}
    />
  )
}

export type FlowViewProps = {
  setup: Setup
  campaignOpen: boolean
  g: Visible | null
  watch: WatchRow[] | null
  /** The chosen symbol (`BTCUSDT`); null = the first. */
  selected: string | null
  onSelect: (sym: string) => void
  /** The last `GET /sefer` failed (iOS `okumaHatasi`): the card does not open, the OFFLINE card. */
  readFailed: boolean
  openFailure: TrainFailure | null
  busy: boolean
  onPick: (k: ActiveCard, o: AnyReading) => void
  pickFailure: TrainFailure | null
  closedW: number | null
  preview: Preview | null
  info?: ReturnType<typeof lessonInfoId>
  // The countdowns' and the window gate's clock (the vitrin pins it); absent → the Train clock (useSecondClock).
  nowMs?: number
  // The chart is the real TrainChart (the vitrin and the app); the SSR test may leave it out.
  chart?: boolean
}

/** iOS SKKalipAkis.cagriKapandi (issue 433 · 435, the one gate `windowShut`): a CALL card is shut when the server closed it
 *  with 409 (`closedW`) or the Train clock reached its `sonKararMs`; no `sonKararMs` → not shut. */
export const callClosed = (k: ActiveCard, closedW: number | null, nowMs: number) => k.durum === 'CAGRI' && (closedW === k.W || windowShut(k.sonKararMs, nowMs))

/** X200 (KARAR 155) = iOS `SKP18Kapi.cipHali`: with an active card its coin is filled and the player's different pick wears
 *  NEXT; without one the pick (else the first coin) is filled. No pick → no NEXT. The tap itself always writes the pick. */
export type ChipState = 'bos' | 'secili' | 'siradaki'
export function chipState(sym: string, activeSym: string | null, selected: string | null, first: string | null): ChipState {
  if (activeSym == null) return sym === (selected ?? first) ? 'secili' : 'bos'
  if (sym === activeSym) return 'secili'
  return selected === sym ? 'siradaki' : 'bos'
}

// Frames 1–5 as drawn: what the state says, nothing fetched here.
export function FlowView(p: FlowViewProps) {
  const w = useWords()
  const active = p.g?.etkinKart ?? null
  const chartSym = active?.sym ?? p.selected ?? p.setup.symbols[0] ?? null
  const row = (s: string | null) => (s == null ? null : (p.watch?.find((r) => r.sembol === s) ?? null))
  const counted = p.g?.kartlar.filter((k) => k.durum === 'KILITLI').length ?? 0
  // X195: one rule (iOS SKP18Kapi.seritNoktalari) — the card's series; in its WINDOW (series still empty) its symbol's watch
  // strip filtered to the window; no card → the watch strip.
  const points = stripPoints(active ? { W: active.W, durum: active.durum, seri: active.seri } : null, p.setup.winMs, row(chartSym)?.serit ?? [], row(chartSym)?.olusan ?? null)
  const layers: LayerData =
    active && p.setup.winMs != null
      ? {
          ...EMPTY_LAYERS,
          bands: active.bant ? [{ id: 'train.p18.fiyatBandi', top: Math.max(active.bant.fiyatAlt, active.bant.fiyatUst), bottom: Math.min(active.bant.fiyatAlt, active.bant.fiyatUst), color: palette.accentDim, opacity: 0.1 }] : [],
          verticals: [
            { id: 'train.p18.pencereBasi', timeSec: active.W / 1_000, color: palette.accentDim },
            { id: 'train.p18.pencereSonu', timeSec: (active.W + p.setup.winMs) / 1_000, color: palette.accentDim },
          ],
        }
      : active?.bant
        ? { ...EMPTY_LAYERS, bands: [{ id: 'train.p18.fiyatBandi', top: Math.max(active.bant.fiyatAlt, active.bant.fiyatUst), bottom: Math.min(active.bant.fiyatAlt, active.bant.fiyatUst), color: palette.accentDim, opacity: 0.1 }] }
        : EMPTY_LAYERS
  const son = p.g?.son ?? null
  // X224 (iOS d2cb76cb): PRICE = the live tick (the chart's own source); before a tick «—». The window measure only while it is
  // the current window's (the clock divides now into windows; iOS `pencereGecerli`).
  const quote = useQuote(chartSym ?? '')
  const livePrice = quote && quote.status === 'live' && quote.price > 0 ? quote.price : null
  const clockNow = useSecondClock()
  const now = p.nowMs ?? clockNow
  const nowW = p.setup.winMs ? windowStart(now, p.setup.winMs) : 0
  // issue 435: the keys, the badge and the book row read one decision.
  const shut = active != null && callClosed(active, p.closedW, now)
  return (
    <div className="flex flex-col gap-3" data-train-p18>
      <div className="flex items-baseline gap-2" data-p18-head>
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p18.nobet')}</span>
        <span className="flex-1" />
        <span className="shrink-0 text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{w.plural('p18.sayac', counted, { p1: wholeText(counted, w.lang) })}</span>
      </div>
      {p.campaignOpen && (
        // pt-1: the NEXT badge's room above the row, always kept (12 + 4 = iOS 16 pt; a tap does not move the layout).
        <div className="flex gap-2 pt-1" data-p18-chips>
          {p.setup.symbols.map((s) => {
            const hal = chipState(s, active?.sym ?? null, p.selected, p.setup.symbols[0] ?? null)
            return <Chip key={s} label={short(s)} selected={hal === 'secili'} note={hal === 'siradaki' ? w.t('p18.siradaki') : null} line={chipLine(s, currentWindow(row(s), nowW), active, w)} onSelect={() => p.onSelect(s)} />
          })}
        </div>
      )}
      {chartSym && (
        <>
          <WindowCellsRow cells={windowCells(row(chartSym)?.atr ?? null, currentWindow(row(chartSym), nowW), livePrice, w.lang)} w={w} />
          {p.chart !== false && <TrainChart symbol={chartSym} interval="1m" candleCount={60} layers={layers} />}
          <DeltaStrip
            points={points}
            band={active?.bant ? { alt: active.bant.farkAlt, ust: active.bant.farkUst } : null}
            axis={active ? stripAxis(active.W, p.setup.winMs) : null}
            winMs={p.setup.winMs}
            state={active?.durum === 'PENCERE' ? w.t('p18.doluyor') : null}
            w={w}
          />
          {thisWindowShown(active?.durum ?? null) && p.campaignOpen && row(chartSym) && <WindowCard p={currentWindow(row(chartSym), nowW)} w={w} />}
        </>
      )}
      {p.campaignOpen && (
        <>
          <ModeCard {...p} nowMs={now} active={active} shut={shut} row={row(chartSym)} w={w} />
          {p.openFailure && <OpenLine failure={p.openFailure} />}
        </>
      )}
      {son && (active == null || active.W !== son.W) && <LastCard son={son} info={p.info} w={w} />}
      <Book g={p.g} shutW={shut ? active!.W : null} w={w} />
      <MarketTable preview={p.preview} w={w} />
    </div>
  )
}

/** X224 (KARAR 158 b · pilot `:118-124` · iOS `SKP18Uclusu`): RANGE UNIT = the server's `atr` in the price's digits (the P16
 *  way, `gapText`) · PRICE = the live tick · WINDOW VOL. = the current window's `hacim` (the count look); nothing → «—». */
export function windowCells(atr: number | null, p: WindowMeasure | null, price: number | null, lang: MoneyLang): { unit: string | null; price: string | null; volume: string | null } {
  return {
    unit: atr != null ? gapText(atr, price, lang) : null,
    price: price != null && price > 0 ? dollars(price, lang) : null,
    volume: p ? fmtCount(p.hacim, lang) : null,
  }
}

// Three cells above the chart, the P16 triple's look (one role: the watch's three numbers).
function WindowCellsRow({ cells: v, w }: { cells: ReturnType<typeof windowCells>; w: Words }) {
  const col = (label: string, value: string | null, cls: string) => (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <FitValue className={`text-lg font-bold tabular-nums ${value == null ? 'text-amber-dim' : cls}`}>{value ?? '—'}</FitValue>
    </div>
  )
  return (
    <div className="flex items-start gap-3" data-p18-cells>
      {col(w.t('p16.aralikBirim'), v.unit, 'text-data')}
      {col(w.t('p15.fiyat'), v.price, 'text-fg')}
      {col(w.t('p18.pencereHacmi'), v.volume, 'text-data')}
    </div>
  )
}

/** X224 (KARAR 158 d · pilot `:127-133` · iOS `buPencereBolumu`, a plain block under the strip, no frame): «This window» and
 *  its three rows in pilot order; no current
 *  measure → «—» each. X216's raw cumulative value left with the single row (iOS d2cb76cb: the forming minute stays on the
 *  strip; the pilot writes no raw cumulative number). */
function WindowCard({ p, w }: { p: WindowMeasure | null; w: Words }) {
  const r = windowRows(p, w.lang)
  return (
    <div className="flex flex-col gap-1" data-p18-window-card={p ? 'on' : 'empty'}>
      <span className="truncate text-xs text-fg">{w.t('p18.buPencere')}</span>
      <Row label={w.t('p18.olcu.fiyat')} value={r.fiyat} />
      <Row label={w.t('p18.olcu.fark')} value={r.fark} />
      <Row label={w.t('p18.olcu.alinanSatilan')} value={r.alinanSatilan} />
    </div>
  )
}

function OpenLine({ failure }: { failure: TrainFailure }) {
  const tw = useTrainWords()
  return (
    <p role="status" className="text-xs text-amber-dim" data-p18-open-answer={failure}>
      {tw.failure(failure)}
    </p>
  )
}

const BADGE_TONE = { soluk: 'dim', amber: 'amber', vurgu: 'on', veri: 'up', zarar: 'loss', metin: 'dim', kazanc: 'on' } as const

// The mode card: (2) OFFLINE · (5–7) the active card · (1) loading · (3) no full window · (4) no call yet.
function ModeCard(p: FlowViewProps & { active: ActiveCard | null; shut: boolean; row: WatchRow | null; w: Words }) {
  const { w, active } = p
  const line = (s: string, k: string) => (
    <p className="text-xs text-amber-dim" data-p18-mode={k}>
      {s}
    </p>
  )
  if (p.readFailed)
    return (
      <Card info={p.info} badge={<Badge tone="on">{w.t('p07.cevrimdisiKisa')}</Badge>}>
        <p className="text-xs text-fg" data-p18-mode="offline">
          {w.t('p18.cevrimdisi')}
        </p>
      </Card>
    )
  if (active) {
    const b = badgeOf(active.durum, w, p.shut)
    return (
      <Card info={p.info} badge={b ? <Badge tone={BADGE_TONE[b.role]} dot={b.dot}>{b.text}</Badge> : undefined} className={active.durum === 'CAGRI' ? 'border-gold' : ''}>
        <ActiveBody {...p} k={active} />
      </Card>
    )
  }
  if (p.watch == null)
    return (
      <Card label={w.t('p18.yukleniyor')} info={p.info}>
        {line(w.t('p18.farkNotu'), 'loading')}
      </Card>
    )
  if (p.row?.atr == null) return line(w.t('p18.pencereYok'), 'noWindow')
  if (p.g?.son == null) return line(w.t('p18.cagriYok'), 'noCall')
  return null
}

// (5) the window runs · (6) the record awaited · (7) the call open.
function ActiveBody(p: FlowViewProps & { k: ActiveCard; shut: boolean; w: Words }) {
  const { w, k } = p
  const clockNow = useSecondClock()
  const now = p.nowMs ?? clockNow
  const end = k.durum === 'PENCERE' && p.setup.winMs != null ? k.W + p.setup.winMs : k.durum === 'CAGRI' ? k.sonKararMs : null
  const left = end == null ? null : (end - now) / 1_000
  return (
    <div className="flex flex-col gap-2" data-p18-active={k.durum}>
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 truncate text-xs text-fg">{k.durum === 'CAGRI' ? w.t('p18.cagri.baslik') : windowText(k.W, k.sym, w)}</span>
        <span className="flex-1" />
        {/* X347 (iOS SKM3Bicim.kalan → TimeWindow.sayac, the P03 / P16 one gate): «m:ss» in the last 5 minutes, before that
            the far form; the screen reader hears it unabbreviated (kalanSesli). Stays at 0:00. */}
        {end != null && (
          <span className={`shrink-0 text-lg font-bold tabular-nums ${countdownClass(left)}`} data-p18-countdown aria-label={leftSpoken(left ?? 0)}>
            {leftText(left ?? 0)}
          </span>
        )}
      </div>
      {k.durum === 'PENCERE' && <p className="text-xs text-amber-dim">{w.t('p18.olcuNotu')}</p>}
      {k.durum === 'KAYIT' && k.deneme && <p className="text-xs text-amber-dim">{w.t('p18.deneme', { p1: wholeText(k.deneme.n, w.lang), p2: wholeText(k.deneme.tavan, w.lang) })}</p>}
      {k.durum === 'CAGRI' && <Call {...p} left={left} />}
    </div>
  )
}

function Call(p: FlowViewProps & { k: ActiveCard; shut: boolean; w: Words; left: number | null }) {
  const { w, k } = p
  const tw = useTrainWords()
  const band = bandText(p.setup.pFlat, p.setup.dFlat, w)
  return (
    <>
      <p className="text-xs text-fg">{windowText(k.W, k.sym, w)}</p>
      <Gauge ratio={callRatio(p.left, p.setup.callS)} role="amber" size="ince" />
      <p className="text-xs text-fg">{w.t('p18.cagriSoru')}</p>
      {band && <p className="text-xs text-amber-dim">{band}</p>}
      {p.shut ? (
        <p role="status" className="text-xs text-amber-dim" data-p18-closed>
          {tw.failure('WINDOW_CLOSED')}
        </p>
      ) : (
        <>
          {p.pickFailure && p.pickFailure !== 'WINDOW_CLOSED' && (
            <p role="status" className={`text-xs ${p.pickFailure === 'INVALID_DECISION' ? 'text-ember' : 'text-amber-dim'}`} data-p18-pick-answer={p.pickFailure}>
              {tw.failure(p.pickFailure)}
            </p>
          )}
          <div className="flex flex-col gap-2" data-p18-keys>
            {READINGS.map((o) => (
              <button
                key={o}
                type="button"
                disabled={p.busy}
                onClick={() => p.onPick(k, o)}
                className="flex min-h-11 w-full items-center justify-center rounded-md border border-amber bg-amber/10 px-3 text-xs font-bold tracking-[0.2em] text-amber enabled:hover:bg-amber/20 disabled:opacity-60"
                data-p18-read={o}
              >
                <span className="truncate">{readingName(o, w)}</span>
              </button>
            ))}
          </div>
          {/* issue 437: the pick instruction only while the window is open — a shut call does not say «Pick one». */}
          <p className="text-xs text-amber-dim">{w.t('p18.secTalimat')}</p>
        </>
      )}
    </>
  )
}

// (8) The last locked card: HIT / MISS · your read · the market's reading · price · delta · bought / sold · ATR(14).
function LastCard({ son, info, w }: { son: Last; info?: ReturnType<typeof lessonInfoId>; w: Words }) {
  const o = measureRows(son.ol, w.lang)
  return (
    <Card info={info} badge={<Badge tone={son.isabet ? 'on' : 'loss'}>{w.t(son.isabet ? 'p10.isabet' : 'p10.iska')}</Badge>}>
      <div className="flex flex-col gap-1.5" data-p18-last={son.isabet ? 'hit' : 'miss'}>
        <span className="truncate text-xs text-fg">{windowText(son.W, son.sym, w)}</span>
        <Row label={w.t('p18.defter.okuma')} value={readingName(son.secim, w)} />
        <Row label={w.t('p18.tablo.okuma')} value={readingName(son.ol.okuma, w)} />
        <Row label={w.t('p18.olcu.fiyat')} value={o.fiyat} />
        <Row label={w.t('p18.olcu.fark')} value={o.fark} />
        <Row label={w.t('p18.olcu.alinanSatilan')} value={o.alinanSatilan} />
        <p className="text-xs text-amber-dim">{w.t('p17.atrBaslik', { p1: o.atr })}</p>
      </div>
    </Card>
  )
}

// The book (the last 6 windows, newest first) + one footnote per VOID reason.
function Book({ g, shutW, w }: { g: Visible | null; shutW: number | null; w: Words }) {
  const ks = [...(g?.kartlar ?? [])].sort((a, b) => b.W - a.W).slice(0, 6)
  if (ks.length === 0) return null
  const reasons = [...new Set(ks.filter((k) => k.durum === 'VOID').map((k) => k.voidNeden ?? ''))].sort()
  return (
    <section className="flex flex-col gap-1.5" data-p18-book={ks.length}>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p18.sonPencereler')}</span>
      {/* issue 445 (iOS SKBirimListesi): «WINDOW 18:00 · ETH» is one reading unit, never split; the list keeps ONE layout —
          one grid, the unit at its natural width, the word right-aligned and wrapping in its own column. */}
      <div className="grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-2 gap-y-1.5">
        {ks.map((k) => {
          const s = bookText(k, w, k.W === shutW)
          return (
            <div key={k.W} className="contents" data-p18-book-row={k.durum}>
              <span className="whitespace-nowrap text-[10px] tracking-[0.15em] text-amber-dim">{windowText(k.W, k.sym, w)}</span>
              <span className={`break-words text-right text-xs ${s.text === DASH ? 'text-amber-dim' : ROLE_TEXT[s.role]}`}>{s.text}</span>
            </div>
          )
        })}
      </div>
      {reasons.map((n) => (
        <p key={n || 'none'} className="text-xs text-amber-dim" data-p18-void-note={n || 'none'}>
          {voidNote(n === 'nodata' || n === 'offline' ? n : n === 'unknown' ? 'unknown' : null, w)}
        </p>
      ))}
    </section>
  )
}

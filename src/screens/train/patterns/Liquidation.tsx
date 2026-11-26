// P08 `tasfiye` — the web twin of iOS SKKalipTasfiye + SKP08Parcalari (P08-PLAN §3 I-P08a; pilot P08-T004 frames 1–3).
//   · No position: the NEW POSITION box. Side · margin · leverage only from the lesson constants (`TEMINATLAR` ·
//     `KALDIRAC_MIN/MAX/ADIM` · defaults `KALDIRAC_VARSAYILAN` / `TEMINAT_VARSAYILAN`; no list in the code). SIZE · LIQ ·
//     FEE from the server's preview (S-P08 (b) open branch), only when the pick changes (400 ms debounce). OPEN's gate:
//     preview → live (KARAR 97) → RED → the hour-settling 409 → balance. OPEN → `POST /sefer/:id/tur {yon, kaldirac, teminat}`.
//   · A position open: the row only from `gorunurDurum` (S-P08 (a)): P/L · distance · band · fee · ATR (cut → said) ·
//     FUNDING + countdown. `GET /sefer` once a second (in front, a failed read ends it). The slider: while dragging a
//     leverage preview at most 4 a second (cut · RED), on release `{islem:'kaldirac'}`; RED → no decision. CLOSE one tap.
//   · In-between states (§3 lesson 4) from the start: «LIQUIDATING…» (`tasfiyeBekliyor`) · funding record pending · the
//     hour-settling 409 (OPEN waits `HOUR_SETTLE_SEC` + the line) · the button busy.
//   · Chart: 1h candles (KARAR 142) from the PERP MARK source (`/market/mark-klines`), the live point = `markFiyat` (never
//     the spot feed). ENTRY data solid + LIQ loss dashed (KARAR 145); in the box the preview's LIQ dotted.
// The web reads the device clock for the funding countdown (as every web Train view; iOS reads SKTrainZaman).
import { trainNow } from '../../../core/clock'
import { useEffect, useRef, useState } from 'react'
import { fetchPreview, trainFailure, type Round, type TrainFailure } from '../../../api/train'
import { Info } from '../../../components/info/Info'
import { useTranslation } from '../../../i18n'
import { currentRound } from '../../../store/sunucu/train'
import { palette } from '../../../theme/palette'
import { TrainChart, type TrainLine } from '../chart/TrainChart'
import { retryAfterMs } from '../chart/sunum'
import { FailureLine, dollarsOf, lang, pnlClass, usePatternBadge, useTrainWords } from '../parts'
import { Segments } from '../widgets/Segments'
import { Slider } from '../widgets/Slider'
import type { PatternProps } from '.'
import { PatternSkeleton } from '.'
import { DASH, durationText, pnlText, priceAt, usdText } from './zamana-yayma/sunum'
import {
  HOUR_SETTLE_SEC,
  POSITION_REFRESH_SEC,
  PREVIEW_DEBOUNCE_MS,
  SIDES,
  SLIDER_PREVIEW_SEC,
  appWords,
  atrLabel,
  atrText,
  bandTone,
  boxLiqText,
  closeBody,
  entryText,
  failureTone,
  feeLabelOf,
  feeText,
  fundingText,
  gaugeShare,
  leverageBody,
  leverageNote,
  leverageSends,
  levText,
  lineText,
  liveOf,
  p08Badge,
  matches,
  midState,
  notchShare,
  notchText,
  noteText,
  offlineReasonOf,
  offlineText,
  openBody,
  openLiveTitle,
  openWait,
  openWaitText,
  pct,
  readPreview,
  readVisible,
  secondLayerOpen,
  secondLayerPosition,
  setupOf,
  sideText,
  sizeText,
  stateLine,
  type LeverageNote,
  type LeveragePreview,
  type OpenPreview,
  type OpenWait,
  type Setup,
  type Side,
  type Visible,
  type Words,
} from './liquidation/sunum'

const INFO = 'train.ders.p08' as const
const TONE: Record<'data' | 'gold' | 'ember' | 'dim', string> = { data: 'text-data', gold: 'text-gold', ember: 'text-ember', dim: 'text-amber-dim' }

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

// The failure line under a decision: P08's own words for a 409 MARKET_OFFLINE (hour · funding · no feed), else the player's.
function Failure({ failure, reason }: { failure: TrainFailure; reason: string | null | undefined }) {
  const w = useWords()
  const tw = useTrainWords()
  const r = failure === 'MARKET_OFFLINE' ? offlineReasonOf(reason) : null
  const tone = failureTone(failure, r)
  const text = r != null ? offlineText(r, w) : tw.failure(failure)
  return tone === 'gold' ? (
    <p role="status" className="text-xs text-gold" data-p08-failure={failure}>
      {text}
    </p>
  ) : (
    <FailureLine failure={failure} tone={tone === 'loss' ? 'loss' : 'dim'}>
      <span data-p08-failure={failure}>{text}</span>
    </FailureLine>
  )
}

export function Liquidation({ lesson, campaign, player }: PatternProps) {
  const k = setupOf(lesson.constants)
  if (!k) return <PatternSkeleton />
  const round = currentRound(campaign)
  const open = round && (round.state === 'ACIK' || round.state === 'BEKLIYOR') ? round : null
  return <Tasfiye key={open?.id ?? 'box'} k={k} round={open} campaignId={campaign.id} campaignOpen={campaign.state === 'ACIK'} player={player} />
}

function Tasfiye({ k, round, campaignId, campaignOpen, player }: { k: Setup; round: Round | null; campaignId: string; campaignOpen: boolean; player: PatternProps['player'] }) {
  const front = useInFront()
  const g = round ? readVisible(round.visible) : null
  // The box's pick (no pick → the lesson defaults).
  const [side, setSide] = useState<Side>('long')
  const [lev, setLev] = useState(k.levDefault)
  const [margin, setMargin] = useState(k.marginDefault)
  const [preview, setPreview] = useState<OpenPreview | null>(null)
  const [previewFailure, setPreviewFailure] = useState<TrainFailure | null>(null)
  const [hourSettling, setHourSettling] = useState(false)
  // The open position's slider: the draft while dragging (until the decision answers), its preview, the note after release.
  const [draft, setDraft] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const [levPreview, setLevPreview] = useState<LeveragePreview | null>(null)
  const [lastNote, setLastNote] = useState<LeverageNote | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const draftRef = useRef<number | null>(null)
  draftRef.current = draft

  // The open preview: once per pick (debounced); coming back to the tab re-asks. Only without a position.
  const previewOn = round == null && campaignOpen && front
  useEffect(() => {
    if (!previewOn) return
    const c = new AbortController()
    const id = window.setTimeout(() => {
      void fetchPreview(campaignId, { yon: side, kaldirac: lev, teminat: margin }, readPreview, c.signal).then((r) => {
        if (c.signal.aborted) return
        if (r.ok) {
          setPreview(r.data.dal === 'acilis' ? r.data : null)
          setPreviewFailure(null)
        } else {
          setPreview(null)
          setPreviewFailure(trainFailure(r))
        }
      })
    }, PREVIEW_DEBOUNCE_MS)
    return () => {
      c.abort()
      window.clearTimeout(id)
    }
  }, [previewOn, campaignId, side, lev, margin])

  // The hour-settling 409: OPEN waits HOUR_SETTLE_SEC.
  useEffect(() => {
    if (!hourSettling) return
    const id = window.setTimeout(() => setHourSettling(false), HOUR_SETTLE_SEC * 1_000)
    return () => window.clearTimeout(id)
  }, [hourSettling])

  // §3 lesson 5: a position open → `GET /sefer` every POSITION_REFRESH_SEC (in front); a failed read ends it.
  const refreshOn = round != null && g != null && front
  useEffect(() => {
    if (!refreshOn) return
    let stopped = false
    const id = window.setInterval(() => {
      if (stopped) return
      void player.refresh().then((ok) => {
        if (!ok) {
          stopped = true
          window.clearInterval(id)
        }
      })
    }, POSITION_REFRESH_SEC * 1_000)
    return () => {
      stopped = true
      window.clearInterval(id)
    }
  }, [refreshOn, round?.id])
  // Coming back to the tab reads again (K/P · distance · funding).
  const wasFront = useRef(front)
  useEffect(() => {
    if (front && !wasFront.current && round != null) void player.refresh()
    wasFront.current = front
  }, [front])

  // §4 S4: while dragging, the leverage preview at most 4 a second — only when the draft changed; errors space out.
  useEffect(() => {
    if (!dragging || round == null) return
    const c = new AbortController()
    let asked: number | null = null
    let tries = 0
    let timer: number | null = null
    const run = async () => {
      const d = draftRef.current
      if (d != null && d !== asked) {
        const r = await fetchPreview(campaignId, { kaldirac: d }, readPreview, c.signal)
        if (c.signal.aborted) return
        if (r.ok) {
          if (r.data.dal === 'kaldirac') setLevPreview(r.data)
          asked = d
          tries = 0
        } else {
          setLevPreview(null)
          const f = trainFailure(r)
          if (f === 'account' || f === 'notFound' || f === 'closed' || f === 'CAMPAIGN_CLOSED') return
          tries = r.status === 429 ? 0 : tries + 1
        }
      }
      const wait = tries === 0 ? SLIDER_PREVIEW_SEC * 1_000 : Math.max(SLIDER_PREVIEW_SEC * 1_000, retryAfterMs('error', tries) ?? SLIDER_PREVIEW_SEC * 1_000)
      timer = window.setTimeout(() => void run(), wait)
    }
    void run()
    return () => {
      c.abort()
      if (timer != null) window.clearTimeout(timer)
    }
  }, [dragging, campaignId, round?.id])

  const doOpen = async () => {
    if (busy) return
    setBusy(true)
    const f = await player.openRound('tasfiye', openBody(side, lev, margin))
    setBusy(false)
    setFailure(f)
  }
  const doClose = async () => {
    if (!round || busy) return
    setBusy(true)
    setFailure(await player.decide(round.id, closeBody()))
    setBusy(false)
  }
  const release = async (l: number) => {
    setDragging(false)
    setLastNote(leverageNote(levPreview, l))
    if (!round || !g || busy || !leverageSends(levPreview, l, g.kaldirac)) {
      setDraft(null)
      return
    }
    setBusy(true)
    setFailure(await player.decide(round.id, leverageBody(l)))
    setBusy(false)
    setDraft(null)
  }
  // The hour-settling 409 is said by the box's reason line (OPEN waits), not as a failure.
  const reason = player.marketReason ?? null
  useEffect(() => {
    if (failure === 'MARKET_OFFLINE' && round == null && offlineReasonOf(reason) === 'hourSettling') {
      setHourSettling(true)
      setFailure(null)
    }
  }, [failure, reason, round])

  const matched = preview && matches(preview, side, lev, margin) ? preview : null
  // X252: the badge tells the state of the number on screen (the strip's source).
  usePatternBadge(p08Badge({ g, readFailed: player.failure != null && round != null, matched, previewFailed: previewFailure != null, requestable: campaignOpen }))
  const note = dragging ? leverageNote(levPreview, draft) : lastNote
  const previewLine = dragging && levPreview && levPreview.istenen === draft ? levPreview.tasfiyeFiyati : null
  return (
    <LiquidationView
      k={k}
      round={round}
      g={g}
      campaignOpen={campaignOpen}
      box={{ side, lev, margin, preview: matched, wait: openWait(matched, hourSettling), previewFailure, onSide: setSide, onMargin: setMargin, onLev: setLev, onOpen: () => void doOpen() }}
      row={{
        draft,
        note,
        previewLine,
        onDrag: (l) => {
          if (!dragging) setLastNote(null)
          setDragging(true)
          setDraft(l)
        },
        onRelease: (l) => void release(l),
        onClose: () => void doClose(),
      }}
      busy={busy || player.busy}
      failure={failure}
      reason={reason}
      readFailed={player.failure != null && round != null}
    />
  )
}

type BoxState = { side: Side; lev: number; margin: number; preview: OpenPreview | null; wait: OpenWait | null; previewFailure: TrainFailure | null; onSide: (s: Side) => void; onMargin: (m: number) => void; onLev: (l: number) => void; onOpen: () => void }
type RowState = { draft: number | null; note: LeverageNote | null; previewLine: number | null; onDrag: (l: number) => void; onRelease: (l: number) => void; onClose: () => void }

// Frames 1–3 as drawn: what the state says, nothing fetched here (the vitrin draws it from the iOS fixture and the
// Server's own functions). `nowMs` only for the funding countdown (the vitrin pins it).
export function LiquidationView({ k, round, g, campaignOpen, box, row, busy, failure, reason, readFailed, nowMs }: { k: Setup; round: Round | null; g: Visible | null; campaignOpen: boolean; box: BoxState; row: RowState; busy: boolean; failure: TrainFailure | null; reason: string | null; readFailed: boolean; nowMs?: number }) {
  const w = useWords()
  const lines: TrainLine[] = []
  if (g) {
    lines.push({ id: 'train.giris', price: g.giris, color: palette.data, style: 'solid', title: entryText(w) })
    if (g.tasfiyeFiyati > 0) lines.push({ id: 'train.liq', price: g.tasfiyeFiyati, color: palette.ember, style: 'dashed', title: w.t('p08.liq') })
  } else if (box.preview?.tasfiyeFiyati != null && box.preview.tasfiyeFiyati > 0) {
    lines.push({ id: 'train.liq.onizleme', price: box.preview.tasfiyeFiyati, color: palette.ember, style: 'dotted', title: w.t('p08.liq') })
  }
  const fail = failure && <Failure failure={failure} reason={reason} />
  return (
    <div className="flex flex-col gap-3" data-train-p08={round ? (g ? 'position' : 'unread') : campaignOpen ? 'box' : 'over'}>
      <Strip k={k} g={g} preview={round ? null : box.preview} readFailed={readFailed} w={w} />
      <TrainChart symbol={k.symbol} interval={k.atrInterval} lines={lines} source={{ kind: 'perpMark', live: g?.markFiyat ?? null }} />
      {round ? g ? <PositionRow k={k} g={g} live={liveOf(g) && !readFailed} row={row} busy={busy} failure={fail} nowMs={nowMs} w={w} /> : (
        <>
          {/* iOS d1 Z1: an open round whose state cannot be read (contract drift) → no NEW POSITION box (OPEN would say
              «already open»); the skeleton. */}
          <PatternSkeleton />
          {fail}
        </>
      ) : campaignOpen ? <PositionBox k={k} s={box} busy={busy} failure={fail} w={w} /> : fail}
    </div>
  )
}

// Pilot `strip`: LAST + ATR 14 · 1H. A position: from the 1 s `gorunurDurum`, data colour when live. No position: only
// from the preview matching the CURRENT pick, FADED (a snapshot, not live).
function Strip({ k, g, preview, readFailed = false, w }: { k: Setup; g: Visible | null; preview: OpenPreview | null; readFailed?: boolean; w: Words }) {
  // X252 (iOS 30561428): a failed read never prints the last value in the live colour (same gate as the row and badge).
  const liveLast = g && liveOf(g) && !readFailed ? g.sonIslem : null
  const last = g == null ? (preview?.canli?.sonIslem ?? null) : liveLast
  const atr = g?.atr.deger ?? preview?.atr ?? null
  return (
    <div className="flex flex-col gap-1" data-p08-strip>
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p08.son', { p1: k.base })}</span>
        <span className={`truncate text-lg font-bold tabular-nums ${liveLast == null ? 'text-amber-dim' : 'text-data'}`} data-p08-last>
          {last == null ? DASH : priceAt(last, w.lang, 2)}
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{atrLabel(k, w)}</span>
        <span className="truncate text-xs tabular-nums text-fg">{atr == null ? DASH : usdText(atr, w.lang)}</span>
      </div>
      {g?.atr.kesik && <p className="text-xs text-gold">{w.t('p08.atrKesik')}</p>}
    </div>
  )
}

function Cell({ label, value, tone = 'text-fg', id }: { label: string; value: string; tone?: string; id?: string }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-2" data-p08-cell={id}>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className={`truncate text-xs tabular-nums ${tone}`}>{value}</span>
    </div>
  )
}

function Primary({ children, on, busy, onClick, reason, id }: { children: React.ReactNode; on: boolean; busy: boolean; onClick: () => void; reason?: string | null; id: string }) {
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={!on}
        aria-busy={busy}
        onClick={onClick}
        className="flex min-h-11 items-center justify-center rounded-md border border-amber bg-amber/10 px-3 text-xs font-bold tracking-[0.2em] text-amber enabled:hover:bg-amber/20 disabled:opacity-60"
        data-p08-primary={id}
      >
        {children}
      </button>
      {reason && (
        <p className="text-xs text-amber-dim" data-p08-reason>
          {reason}
        </p>
      )}
    </div>
  )
}

// Frame 1 · NEW POSITION (pilot `liveOrder`, P08-T004:327-335).
function PositionBox({ k, s, busy, failure, w }: { k: Setup; s: BoxState; busy: boolean; failure: React.ReactNode; w: Words }) {
  const o = s.preview
  const rows = o ? secondLayerOpen(o, k, w) : []
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3" data-p08-box>
      <div className="flex items-center gap-2">
        <p className="truncate text-sm font-bold text-fg">{w.t('p08.yeniPozisyon')}</p>
        <Info id={INFO} live={rows.length ? () => rows : undefined} liveTitle={openLiveTitle(rows, w)} />
        <span className="ml-auto truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p08.izole')}</span>
      </div>
      <Segments items={SIDES.map((v) => ({ value: v, label: sideText(v, w) }))} selected={s.side} onSelect={s.onSide} open={!busy} />
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p08.teminat')}</span>
        <div className="min-w-0 flex-1">
          <Segments items={k.margins.map((m) => ({ value: m, label: usdText(m, w.lang) }))} selected={s.margin} onSelect={s.onMargin} open={!busy} />
        </div>
      </div>
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p08.kaldirac')}</span>
        <span className="text-lg font-bold tabular-nums text-fg" data-p08-lev>
          {levText(s.lev, w.lang)}
        </span>
      </div>
      <Slider value={s.lev} min={k.levMin} max={k.levMax} step={k.levStep} label={w.t('p08.kaldirac')} valueText={levText(s.lev, w.lang)} open={!busy} onChange={s.onLev} onRelease={s.onLev} />
      <Cell id="size" label={w.t('p08.buyukluk')} value={sizeText(o, k.base, w)} />
      <Cell id="liq" label={w.t('p08.liq')} value={boxLiqText(o, w)} />
      <Cell id="fee" label={feeLabelOf(k, w)} value={o?.acilisUcretiP1x != null ? feeText(o.acilisUcretiP1x, w.lang) : DASH} tone="text-ember" />
      {s.previewFailure && <PreviewNote failure={s.previewFailure} />}
      {failure}
      <Primary id="open" on={s.wait == null && !busy} busy={busy} onClick={s.onOpen} reason={openWaitText(s.wait, w)}>
        {w.t('p08.ac', { p1: sideText(s.side, w), p2: levText(s.lev, w.lang) })}
      </Primary>
    </div>
  )
}

function PreviewNote({ failure }: { failure: TrainFailure }) {
  const tw = useTrainWords()
  return (
    <FailureLine failure={failure} tone="dim">
      {tw.failure(failure)}
    </FailureLine>
  )
}

function useNow(on: boolean, pinned?: number): number {
  const [now, setNow] = useState(() => pinned ?? trainNow())
  useEffect(() => {
    if (!on || pinned != null) return
    const id = window.setInterval(() => setNow(trainNow()), 1_000)
    return () => window.clearInterval(id)
  }, [on, pinned])
  return pinned ?? now
}

// Frames 1–3 · the open position (pilot `livePos` + `posCard`, P08-T004:262-264, :336-343). Every number from
// `gorunurDurum`; live fields missing → «—» + «Price feed offline» (KARAR 97).
function PositionRow({ k, g, live, row, busy, failure, nowMs, w }: { k: Setup; g: Visible; live: boolean; row: RowState; busy: boolean; failure: React.ReactNode; nowMs?: number; w: Words }) {
  const now = useNow(true, nowMs)
  const mid = midState(g, now)
  const locked = busy || mid === 'liquidating'
  const m = live ? g.mesafe : null
  const tone = live ? bandTone(g.bant) : 'dim'
  const kz = live && g.kzNetP1x != null ? g.kzNetP1x : null
  const shownLev = row.draft ?? g.kaldirac
  const st = stateLine(g, live, mid, w)
  const n = noteText(row.note, w)
  const rows = secondLayerPosition(g, live, k, w)
  return (
    <div className={`flex flex-col gap-2 rounded-lg border bg-panel p-3 ${live && g.uyari === true ? 'border-ember' : 'border-line'}`} data-p08-row data-p08-live={live ? 'yes' : 'no'}>
      <div className="flex items-center gap-2">
        <span className={`rounded border px-1.5 text-[10px] font-bold tracking-[0.15em] ${g.yon === 'long' ? 'border-data text-data' : 'border-ember text-ember'}`}>{sideText(g.yon, w)}</span>
        <span className="truncate text-sm font-bold text-fg">{`${k.base} ${levText(g.kaldirac, w.lang)}`}</span>
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p08.izole')}</span>
        <Info id={INFO} live={rows.length ? () => rows : undefined} />
        <span className={`ml-auto truncate text-lg font-bold tabular-nums ${kz == null ? 'text-amber-dim' : pnlClass(kz)}`} data-p08-pnl>
          {kz == null ? DASH : pnlText(dollarsOf(kz), w.lang)}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-2">
        <Cell id="entry" label={entryText(w)} value={priceAt(g.giris, w.lang, 2)} />
        <Cell id="liq" label={w.t('p08.liq')} value={lineText(row.previewLine ?? g.tasfiyeFiyati, w)} tone={row.previewLine == null ? 'text-ember' : 'text-gold'} />
        <Cell id="mark" label={w.t('p08.mark')} value={live && g.markFiyat != null ? priceAt(g.markFiyat, w.lang, 2) : DASH} tone={live ? 'text-data' : 'text-amber-dim'} />
        <Cell id="margin" label={w.t('p08.teminat')} value={usdText(dollarsOf(g.teminatP1x), w.lang)} />
      </div>
      <Cell id="fee" label={feeLabelOf(k, w)} value={live && g.ucretP1x != null ? feeText(g.ucretP1x, w.lang) : DASH} tone="text-ember" />
      <div className="flex items-baseline gap-2">
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p08.tasfiyeye')}</span>
        <span className={`ml-auto truncate text-lg font-bold tabular-nums ${TONE[tone]}`} data-p08-distance>
          {m ? pct(m.yuzde, w.lang) : DASH}
        </span>
        <span className={`truncate text-xs tabular-nums ${TONE[tone]}`}>{m ? atrText(m.atr, w) : ''}</span>
      </div>
      <DistanceGauge distance={m?.atr ?? null} tone={tone} scale={g.olcekAtr} notches={[g.esikAtr.uyari, g.esikAtr.veri]} w={w} />
      {st && (
        <p role="status" className={`text-xs ${TONE[st.tone]}`} data-p08-state>
          {st.text}
        </p>
      )}
      <div className="flex items-baseline justify-between gap-2">
        <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{w.t('etiket.funding')}</span>
        {mid === 'fundingPending' ? (
          <span className="truncate text-xs text-gold" data-p08-funding="pending">
            {w.t('tasfiye.fundingBekliyor')}
          </span>
        ) : (
          <span className={`truncate text-xs tabular-nums ${pnlClass(g.funding.netP1x)}`} data-p08-funding="next">
            {fundingText(g, now, w, (ms) => durationText(ms, w))}
          </span>
        )}
      </div>
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p08.kaldirac')}</span>
        <span className="text-lg font-bold tabular-nums text-fg" data-p08-lev>
          {levText(shownLev, w.lang)}
        </span>
      </div>
      <Slider value={shownLev} min={k.levMin} max={k.levMax} step={k.levStep} label={w.t('p08.kaldirac')} valueText={levText(shownLev, w.lang)} open={!locked && live} onChange={row.onDrag} onRelease={row.onRelease} />
      <p role="status" className={`text-xs ${n.tone === 'gold' ? 'text-gold' : 'text-amber-dim'}`} data-p08-note>
        {n.text}
      </p>
      {failure}
      <Primary id="close" on={!locked && live} busy={busy} onClick={row.onClose} reason={live || mid === 'liquidating' ? null : w.t('p08.akisYok')}>
        {mid === 'liquidating' ? w.t('tasfiye.tasfiyeEdiliyor') : w.t('p08.kapat')}
      </Primary>
    </div>
  )
}

// Pilot `gauge` (P08-T004:27-32): the left end = the liquidation line, the right end = `SCALE` ATR and beyond; notches at
// the server's warn and data thresholds. The colour is the server's band (data · gold · ember — no new role).
function DistanceGauge({ distance, tone, scale, notches, w }: { distance: number | null; tone: 'data' | 'gold' | 'ember' | 'dim'; scale: number; notches: number[]; w: Words }) {
  const fillClass = tone === 'data' ? 'bg-data' : tone === 'gold' ? 'bg-gold' : tone === 'ember' ? 'bg-ember' : 'bg-amber-dim'
  const marks = notches.map((c) => [c, notchShare(c, scale)] as const).filter((x): x is readonly [number, number] => x[1] != null)
  return (
    <div className="flex flex-col gap-1" aria-label={w.t('p08.tasfiyeye')} aria-valuetext={atrText(distance, w)} role="meter" data-p08-gauge={gaugeShare(distance, scale)}>
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full ${fillClass}`} style={{ width: `calc(100% * ${gaugeShare(distance, scale)})` }} />
        {marks.map(([c, o]) => (
          <div key={c} className="absolute top-0 h-full w-[1.5px] bg-ink" style={{ left: `calc(100% * ${o})` }} />
        ))}
      </div>
      <div className="relative h-3 text-[10px] text-amber-dim">
        <span className="absolute left-0">{w.t('p08.liq')}</span>
        {marks.map(([c, o]) => (
          <span key={c} className="absolute -translate-x-1/2 tabular-nums" style={{ left: `calc(100% * ${o})` }}>
            {notchText(c, w.lang)}
          </span>
        ))}
        <span className="absolute right-0 tabular-nums">{w.t('p08.olcekUcu', { p1: notchText(scale, w.lang) })}</span>
      </div>
    </div>
  )
}

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ApiResult } from '../../../../api/client'
import { fetchPreview, trainFailure, type Round, type TrainFailure } from '../../../../api/train'
import type { P14GorunurDurum, P14OnizlemeDto } from '../../../../api/train-sozlesme'
import { readPreview, readScorecard, readVisible } from '../../../../api/train/zamana-yayma'
import { useFeedStatus } from '../../../../store/prices'
import { palette } from '../../../../theme/palette'
import { TrainChart, type Point, type TrainLine } from '../../chart/TrainChart'
import { intervalOf, retryAfterMs } from '../../chart/sunum'
import { Badge, Card, FailureLine, intervalLabel, lang, lessonInfoId, useTrainWords } from '../../parts'
import type { PatternScorecardProps } from '../../scorecard/byPattern'
import { CharacterLine } from '../../scorecard/TeacherLine'
import { Segments } from '../../widgets/Segments'
import type { PatternProps } from '..'
import { countdownClass } from '../Breakout'
import { useSecondClock } from '../BreakoutParts'
import { useOnScreen } from '../tp-sl-tur/shared'
import { leaveStep, runningSpread } from './P06'
import {
  GaugeStrip,
  P14Table,
  P14_PICKS,
  ROLE_CLASS,
  cardNotes,
  coinLive,
  counterWords,
  feePercent,
  gapCell,
  liveRows,
  lockText,
  logCounter,
  logLine,
  noteOf,
  offlineStepLine,
  p14Card,
  p14Counter,
  p14Lock,
  p14Summary,
  pickName,
  runHead,
  sameP14Plan,
  setupBadge,
  spentText,
  startName,
  startRefusal,
  type P14Pick,
  type P14Plan,
  type P14Setup,
} from './P14Parts'
import { DASH, appWords, baseSymbol, durationText, marketPrice, momentText, usdText, type Words } from './sunum'

// P14 `zamana-yayma` «Valuation pace» (the P14 kip, its own file — TRAIN-ESLIK K2 · KARAR 149) — the web twin of iOS
// SKKalipZamanaYaymaP14 (I-P14a/b, origin/sk c8a314fe; pilot P14-Y032). Kare 2: the setup from the lesson's constants only
// (`SEMBOLLER` · `TUTARLAR` · `ADIMLAR` · `ARALIKLAR` · `BASLANGICLAR`, defaults `CFG_*`) + the server's preview (`p14Onizlemesi`:
// gauge · flat step amount · fees · live prices · end); the pick (FLAT / PACED) has no default, START is locked until it is made.
// START → `POST /sefer/:id/tur {sembol, tutar, adim, aralik, baslangic, secim}` opens BOTH plans. Kare 3: the running campaign
// from the server's `gorunurDurum` (S-P14-2b): counter · LIVE · gauge · the two plans' table · PACED VS FLAT · SINCE START ·
// FILL LOG · LEAVE CAMPAIGN (two taps → VOID). Kare 4: P14Scorecard (byPattern P14). NO MATH (T1 · KARAR 61) — P14Parts.tsx.
// K3: Server `denetimli` → not in PLAYABLE (kip.ts gate unchanged); the view is written, tested and registered.

const PREVIEW_S = 15
const PREVIEW_DEBOUNCE_MS = 400
const LEAVE_CONFIRM_MS = 3_000

// One preview answer → what comes next (iOS onizlemeDongusu): an answer → drawn, the next tick · 429 → the next tick (iOS
// `.sinirli`: deneme 0) · a lasting failure (module · account · not found · campaign closed) → stop · any other → backs off.
// Every failure leaves no old preview and marks the preview failed (the lock says OFFLINE, never «no gauge»; I-P14a E1).
export function p14PreviewNext(r: ApiResult<P14OnizlemeDto>): { preview: P14OnizlemeDto | null; failed: boolean; next: 'tick' | 'backoff' | 'stop' } {
  if (r.ok) return { preview: r.data, failed: false, next: 'tick' }
  if (r.status === 429) return { preview: null, failed: true, next: 'tick' }
  const f = trainFailure(r)
  const lasting = f === 'account' || f === 'closed' || f === 'notFound' || f === 'CAMPAIGN_CLOSED'
  return { preview: null, failed: true, next: lasting ? 'stop' : 'backoff' }
}
export const p14PreviewWaitMs = (tries: number) => (tries === 0 ? PREVIEW_S * 1000 : Math.max(PREVIEW_S * 1000, retryAfterMs('error', tries) ?? PREVIEW_S * 1000))

export function P14(props: PatternProps & { setup: P14Setup }) {
  const running = runningSpread(props.campaign)
  const g = running ? readVisible.P14(running.visible) : null
  return running && g ? <LiveRun {...props} round={running} g={g} /> : <SetupCard {...props} running={running != null} />
}

// ── kare 2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export type SetupViewProps = {
  setup: P14Setup
  plan: P14Plan
  preview: P14OnizlemeDto | null
  previewFailed: boolean
  feedLive: boolean
  pick: P14Pick | null
  running: boolean
  busy: boolean
  refusal: ReactNode | null
  infoId?: ReturnType<typeof lessonInfoId>
  onSymbol: (v: string) => void
  onAmount: (v: number) => void
  onSteps: (v: number) => void
  onInterval: (v: string) => void
  onStart: (v: string) => void
  onPick: (v: P14Pick) => void
  onGo: () => void
}
export function SetupView(p: SetupViewProps) {
  const w = appWords(lang())
  const k = p.setup
  const o = p.preview && sameP14Plan(p.preview.plan, p.plan) ? p.preview : null
  const lock = p14Lock(p.running, p.feedLive, p.previewFailed, o, p.plan.sembol, p.pick)
  const open = !p.running
  const field = (label: string, body: ReactNode) => (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      {body}
    </div>
  )
  return (
    <Card info={p.infoId} label={w.t('yayma.kur')} badge={p.running ? <Badge tone="up">{w.t('yayma.suruyor')}</Badge> : <Badge>{setupBadge(p.plan, w)}</Badge>}>
      <div className="flex flex-col gap-3" data-p14-setup>
        {field(
          w.t('yayma.coin'),
          <Segments items={k.symbols.map((y) => ({ value: y, label: baseSymbol(y), sub: p.feedLive ? coinLive(p.preview, y, w.lang) : DASH }))} selected={p.plan.sembol} open={open} onSelect={p.onSymbol} />,
        )}
        <GaugeStrip title={w.t('p14.gosterge.baslik')} gauge={o?.gosterge} buyZone={k.buyZone} start={p.plan.baslangic} w={w} />
        {field(w.t('p14.nakit'), <Segments items={k.amounts.map((x) => ({ value: x, label: usdText(x, w.lang) }))} selected={p.plan.tutar} open={open} onSelect={p.onAmount} />)}
        <div className="flex gap-3">
          {field(w.t('p14.adim'), <Segments items={k.steps.map((x) => ({ value: x, label: String(x) }))} selected={p.plan.adim} open={open} onSelect={p.onSteps} />)}
          {field(w.t('yayma.aralik'), <Segments items={k.intervals.map((x) => ({ value: x, label: intervalLabel(x) }))} selected={p.plan.aralik} open={open} onSelect={p.onInterval} />)}
        </div>
        {field(w.t('p14.baslangic'), <Segments items={k.starts.map((x) => ({ value: x, label: startName(x, w) }))} selected={p.plan.baslangic} open={open} onSelect={p.onStart} />)}
        <div className="flex flex-col gap-1 rounded bg-panel2 p-3" data-p14-summary>
          {/* a summary row wraps at phone width: label and value both stay whole (the TR FEE label + its long value) */}
          {p14Summary(o, w).map((r) => (
            <div key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="min-w-0 break-words text-[10px] tracking-[0.15em] text-amber-dim">{r.label}</span>
              <span className={`min-w-0 break-words text-right text-xs tabular-nums ${r.value === DASH ? 'text-amber-dim' : 'text-fg'}`}>{r.value}</span>
            </div>
          ))}
        </div>
        {field(w.t('yayma.secim'), <Segments items={P14_PICKS.map((x) => ({ value: x, label: pickName(x, w)! }))} selected={p.pick} open={open} onSelect={p.onPick} />)}
        <button
          type="button"
          disabled={lock != null || p.busy}
          onClick={p.onGo}
          data-p14-start
          className="flex min-h-11 items-center justify-center rounded-md border border-data bg-data/10 px-3 text-xs font-bold tracking-[0.2em] text-data shadow-[0_4px_0_var(--color-key-shadow)] enabled:hover:bg-data/20 disabled:border-line disabled:bg-transparent disabled:text-amber-dim disabled:shadow-none"
        >
          <span className="truncate">{w.t('yayma.baslat')}</span>
        </button>
        {lock != null ? (
          <p role="status" className="text-xs text-amber-dim" data-p14-lock={lock}>
            {lock === 'bekleniyor' ? DASH : lockText(lock, w)}
          </p>
        ) : p.busy ? (
          <p role="status" className="text-xs text-amber-dim">
            {w.t('p14.kur.aliniyor')}
          </p>
        ) : (
          (p.refusal ?? <p className="text-xs text-amber-dim">{w.t('yayma.bilinmez')}</p>)
        )}
      </div>
    </Card>
  )
}
function SetupCard({ lesson, campaign, player, setup: k, running }: PatternProps & { setup: P14Setup; running: boolean }) {
  const tw = useTrainWords()
  const w = appWords(lang())
  const root = useRef<HTMLDivElement>(null)
  const onScreen = useOnScreen(root)
  const [symbol, setSymbol] = useState<string | null>(null)
  const [amount, setAmount] = useState<number | null>(null)
  const [steps, setSteps] = useState<number | null>(null)
  const [interval, setIntervalChoice] = useState<string | null>(null)
  const [start, setStart] = useState<string | null>(null)
  const [pick, setPick] = useState<P14Pick | null>(null)
  const [preview, setPreview] = useState<P14OnizlemeDto | null>(null)
  const [failed, setFailed] = useState(false)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const plan: P14Plan = { sembol: symbol ?? k.defaultSymbol, tutar: amount ?? k.defaultAmount, adim: steps ?? k.defaultSteps, aralik: interval ?? k.defaultInterval, baslangic: start ?? k.starts[0] ?? '' }
  const planKey = `${plan.sembol}|${plan.tutar}|${plan.adim}|${plan.aralik}|${plan.baslangic}`
  const choice = useRef(plan)
  choice.current = plan

  // Another campaign: the old choice and preview go (iOS `onChange(sefer.id)`).
  useEffect(() => {
    setSymbol(null)
    setAmount(null)
    setSteps(null)
    setIntervalChoice(null)
    setStart(null)
    setPick(null)
    setPreview(null)
    setFailed(false)
    setFailure(null)
  }, [campaign.id])

  // The preview (iOS onizlemeDongusu, P06 rhythm): open campaign · no round · on screen; a choice change asks once after 400 ms,
  // then every 15 s; failing on, the chart's back-off; a lasting failure ends it.
  const asking = campaign.state === 'ACIK' && !running && onScreen
  useEffect(() => {
    if (!asking) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let tries = 0
    const ctl = new AbortController()
    const ask = async () => {
      const p = choice.current
      const r = await fetchPreview(campaign.id, { sembol: p.sembol, tutar: p.tutar, adim: p.adim, aralik: p.aralik, baslangic: p.baslangic }, readPreview.P14, ctl.signal)
      if (stopped) return
      const o = p14PreviewNext(r)
      setPreview(o.preview)
      setFailed(o.failed)
      if (o.next === 'stop') return
      tries = o.next === 'tick' ? 0 : tries + 1
      timer = setTimeout(() => void ask(), p14PreviewWaitMs(tries))
    }
    timer = setTimeout(() => void ask(), PREVIEW_DEBOUNCE_MS)
    return () => {
      stopped = true
      ctl.abort()
      if (timer) clearTimeout(timer)
    }
  }, [asking, campaign.id, planKey])

  const feed = useFeedStatus(plan.sembol)
  const feedLive = feed === 'live' || feed === 'lastTrade'
  const go = async () => {
    if (player.busy || pick == null) return
    setFailure(await player.openRound('zamana-yayma', { ...plan, secim: pick }))
  }
  const said = failure ? startRefusal(failure, player.marketReason, w) : null
  const refusal = failure ? (
    said != null ? (
      <p role="status" className="text-xs text-ember">
        {said}
      </p>
    ) : (
      <FailureLine failure={failure} tone="loss">
        {tw.failure(failure, player.lockedCondition)}
      </FailureLine>
    )
  ) : null
  return (
    <div ref={root} data-p14>
      <SetupView
        setup={k}
        plan={plan}
        preview={preview}
        previewFailed={failed}
        feedLive={feedLive}
        pick={pick}
        running={running}
        busy={player.busy}
        refusal={refusal}
        infoId={lessonInfoId(lesson.id)}
        onSymbol={setSymbol}
        onAmount={setAmount}
        onSteps={setSteps}
        onInterval={setIntervalChoice}
        onStart={setStart}
        onPick={setPick}
        onGo={() => void go()}
      />
    </div>
  )
}

// ── kare 3 ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export type RunViewProps = {
  g: P14GorunurDurum
  buyZone: number
  feeRate: number | null
  live: boolean
  nowMs: number
  busy: boolean
  confirm: boolean
  failure: ReactNode | null
  infoId?: ReturnType<typeof lessonInfoId>
  chart?: boolean
  onLeave: () => void
}
export function RunView({ g, buyZone, feeRate, live, nowMs, busy, confirm, failure, infoId, chart = true, onLeave }: RunViewProps) {
  const w: Words = appWords(lang())
  const l = w.lang
  const symbol = baseSymbol(g.plan.sembol)
  const fee = w.t('etiket.ucret', { p1: feeRate == null ? DASH : feePercent(feeRate, l) })
  const c = counterWords(p14Counter(g.siradakiAdimMs, g.planBitisMs, g.turBitisMs, nowMs), live, w, (ms) => durationText(ms, w))
  const gap = gapCell(g, live, l)
  const pick: P14Pick | null = g.plan.secim === 'flat' ? 'flat' : g.plan.secim === 'paced' ? 'paced' : null
  const last = g.adimlar[g.adimlar.length - 1]
  const stepLine = offlineStepLine(g.cevrimdisiSatirMs, nowMs, live) ? w.t('p14.kosu.cevrimdisiAdim') : last ? logLine(last, true, w) : DASH
  const lines: TrainLine[] = [
    ...(g.planlar.flat.ort != null ? [{ id: 'p14.duz', price: g.planlar.flat.ort, color: palette.compare, title: w.t('p14.plan.duz'), style: 'solid' as const }] : []),
    ...(g.planlar.paced.ort != null ? [{ id: 'p14.hizli', price: g.planlar.paced.ort, color: palette.data, title: w.t('p14.plan.hizli'), style: 'dashed' as const }] : []),
  ]
  const points: Point[] = g.adimlar.filter((a) => a.bP1x > 0 && a.fiyat != null).map((a) => ({ id: `p14.hizli.${a.k}`, timeSec: (a.zamanMs ?? a.planMs) / 1000, price: a.fiyat!, color: palette.data }))
  const box = 'flex flex-col gap-2 rounded bg-panel2 p-3'
  const head = 'min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim'
  return (
    <Card info={infoId} label={<span aria-hidden />} badge={<Badge tone="up">{w.t('p14.kosu.adimNN', { p1: String(g.adim), p2: String(g.toplamAdim) })}</Badge>}>
      <div className="flex flex-col gap-3" data-p14-live>
        <p className="text-[10px] tracking-[0.15em] text-amber-dim" data-p14-head>
          {runHead(g, w)}
        </p>
        <div className={box}>
          <div className="flex items-start gap-2">
            <div className="flex min-w-0 flex-col gap-1">
              <span className={head}>{c.label}</span>
              <span className={`truncate text-lg font-bold tabular-nums ${countdownClass(c.leftS > 0 ? c.leftS : null)}`} data-p14-counter>
                {c.value}
              </span>
            </div>
            <span className="flex-1" />
            <div className="flex min-w-0 flex-col items-end gap-1">
              <span className={head}>{w.t('ikiplan.canli', { p1: symbol })}</span>
              <span className={`truncate text-lg font-bold tabular-nums ${live ? 'text-data' : 'text-amber-dim'}`}>{live && g.canli ? marketPrice(g.canli.fiyat, l) : DASH}</span>
            </div>
          </div>
          <p className="text-xs tabular-nums text-amber-dim" data-p14-stepline>
            {stepLine}
          </p>
        </div>
        <GaugeStrip title={w.t('p14.gosterge.kisa')} gauge={g.gosterge} buyZone={buyZone} start={g.plan.baslangic} labels={false} w={w} />
        <div className={box}>
          <P14Table rows={liveRows(g, live, fee, w)} pick={pick} w={w} />
        </div>
        <div className={`${box} !flex-row items-baseline`}>
          <span className={head}>{w.t('p14.kosu.fark')}</span>
          <span className="flex-1" />
          <span className={`shrink-0 text-lg font-bold tabular-nums ${ROLE_CLASS[gap.role]}`} data-p14-gap>
            {gap.text}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className={head}>{w.t('ikiplan.bastanBeri')}</span>
            <span className="flex-1" />
            {P14_PICKS.map((p) => (
              <span key={p} className="flex items-center gap-1 text-[10px] tracking-[0.12em] text-amber-dim">
                <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${p === 'flat' ? 'bg-compare' : 'bg-data'}`} />
                {pickName(p, w)}
              </span>
            ))}
          </div>
          {chart && <TrainChart symbol={g.plan.sembol} interval={intervalOf(String(g.grafik.aralik))} series="line" candleCount={500} startMs={g.grafik.baslangicMs} lines={lines} layers={{ bands: [], points, verticals: [], markers: [] }} />}
        </div>
        <div className={box} data-p14-log>
          <div className="flex items-center gap-2">
            <span className={head}>{w.t('p14.defter.baslik')}</span>
            <span className="flex-1" />
            <span className="shrink-0 text-[10px] tracking-[0.12em] text-amber-dim" data-p14-log-count>
              {logCounter(g, w)}
            </span>
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-baseline gap-x-2 gap-y-1">
            {[...g.adimlar].reverse().map((a) => (
              <div key={a.k} className="contents" data-p14-log-row={a.k}>
                <span className="text-[10px] tabular-nums text-amber-dim">{a.k + 1}</span>
                <span className={`line-clamp-2 text-xs tabular-nums ${noteOf(a.not) ? 'text-amber-dim' : 'text-fg'}`}>{logLine(a, false, w)}</span>
                <span className={`whitespace-nowrap text-right text-xs tabular-nums ${ROLE_CLASS.simdi}`}>{spentText(a.aP1x, l)}</span>
                <span className={`whitespace-nowrap text-right text-xs tabular-nums ${ROLE_CLASS.parcali}`}>{spentText(a.bP1x, l)}</span>
              </div>
            ))}
          </div>
        </div>
        {failure}
        <div className="flex items-center gap-2">
          <span className="min-w-0 break-words text-xs text-amber-dim">{`${w.t('ikiplan.biter', { p1: momentText(g.planBitisMs, l) })} · ${startName(g.plan.baslangic, w)}`}</span>
          <span className="flex-1" />
          <button
            type="button"
            disabled={busy}
            onClick={onLeave}
            data-p14-leave={confirm ? 'confirm' : 'first'}
            className="shrink-0 rounded-md border border-ember px-3 py-2 text-[10px] font-bold tracking-[0.2em] text-ember enabled:hover:bg-ember/10 disabled:opacity-55"
          >
            {confirm ? w.t('ikiplan.tekrarBas') : w.t('ikiplan.birak')}
          </button>
        </div>
        <CharacterLine>{w.t('ikiplan.bekleyenCumle')}</CharacterLine>
      </div>
    </Card>
  )
}

function LiveRun({ lesson, player, round, g }: PatternProps & { setup: P14Setup; round: Round; g: P14GorunurDurum }) {
  const tw = useTrainWords()
  const now = useSecondClock()
  const [confirm, setConfirm] = useState(false)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
  const rate = lesson.constants.FEE?.value
  const buyZone = lesson.constants.ALIM_BOLGESI?.value
  // KARAR 97 (P06 d1 D2): no live price from the server, or the client's last read failed → the live cells «—»; the fills stay.
  const live = g.canli != null && player.failure == null
  const leave = async () => {
    if (player.busy) return
    if (leaveStep(confirm) === 'ask') {
      setConfirm(true)
      timer.current = setTimeout(() => setConfirm(false), LEAVE_CONFIRM_MS)
      return
    }
    if (timer.current) clearTimeout(timer.current)
    setConfirm(false)
    setFailure(await player.decide(round.id, { eylem: 'birak' }))
  }
  return (
    <div data-p14>
      <RunView
        g={g}
        buyZone={typeof buyZone === 'number' ? buyZone : 0}
        feeRate={typeof rate === 'number' && Number.isFinite(rate) ? rate : null}
        live={live}
        nowMs={now}
        busy={player.busy}
        confirm={confirm}
        failure={
          failure ? (
            <FailureLine failure={failure} tone="loss">
              {tw.failure(failure, player.lockedCondition)}
            </FailureLine>
          ) : null
        }
        infoId={lessonInfoId(lesson.id)}
        onLeave={() => void leave()}
      />
    </div>
  )
}

// ── kare 4 (byPattern P14) ───────────────────────────────────────────────────────────────────────────────────────────
// iOS SKP14Karnesi: AHEAD AT THE FINISH + the plan + the gap (the ledger's `defterFarki`) · «on $x · end price $y» (Onay 233) ·
// the table (FLAT · PACED) + WORST / BEST + CHEAP STEPS · VOID STEPS · YOUR PICK · the server's `not[]` + the fixed note. The
// teacher's sentence is the common scorecard's (Scorecard › TeacherLine): never drawn twice. An open campaign with no scorecard
// yet → «No campaign finished yet.».
export function P14Scorecard({ lesson, campaign, scorecard }: PatternScorecardProps) {
  const w = appWords(lang())
  const k = readScorecard.P14(scorecard)
  if (!k) return campaign.state === 'ACIK' ? <p className="text-xs text-amber-dim">{w.t('p14.karne.bos')}</p> : null
  const rate = lesson.constants.FEE?.value
  const c = p14Card(k, typeof rate === 'number' && Number.isFinite(rate) ? rate : null, w)
  return (
    <div className="flex flex-col gap-1.5" data-p14-scorecard>
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{c.aheadLabel}</span>
        <span className="flex-1" />
        <Badge>{c.badge}</Badge>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2">
        {c.ahead && <span className={`text-lg font-bold ${ROLE_CLASS[c.ahead.role]}`}>{c.ahead.text}</span>}
        <span className="text-lg font-bold tabular-nums text-fg">{c.gap}</span>
      </div>
      <p className="text-xs tabular-nums text-amber-dim">{c.sub}</p>
      <div className="pt-1">
        <P14Table rows={c.top} extra={c.bottom} full={c.full} w={w} />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('ikiplan.secimin')}</span>
        <span className="flex-1" />
        <Badge tone="amber">{c.pick}</Badge>
      </div>
      {cardNotes(k, lesson.resultSentences, w).map((m, i) => (
        <p key={i} className="text-xs text-amber-dim">
          {m}
        </p>
      ))}
    </div>
  )
}

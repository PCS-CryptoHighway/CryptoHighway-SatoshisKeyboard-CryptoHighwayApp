import { useEffect, useRef, useState } from 'react'
import type { ApiResult } from '../../../../api/client'
import { fetchPreview, roundEnded, trainFailure, type Campaign, type Round, type TrainFailure } from '../../../../api/train'
import type { ZamanaYaymaGorunurDurum, ZamanaYaymaOnizlemeDto } from '../../../../api/train-sozlesme'
import { readPreview, readVisible } from '../../../../api/train/zamana-yayma'
import { useFeedStatus } from '../../../../store/prices'
import { palette } from '../../../../theme/palette'
import { TrainChart, type Point, type TrainLine } from '../../chart/TrainChart'
import { intervalOf, retryAfterMs } from '../../chart/sunum'
import { Badge, Card, FailureLine, Row, intervalLabel, lang, lessonInfoId, useTrainWords } from '../../parts'
import { CharacterLine } from '../../scorecard/TeacherLine'
import { Segments } from '../../widgets/Segments'
import type { PatternProps } from '..'
import { countdownClass } from '../Breakout'
import { useSecondClock } from '../BreakoutParts'
import { useOnScreen } from '../tp-sl-tur/shared'
import { IkiPlanTablosu, ROLE_CLASS } from './IkiPlanTablosu'
import {
  DASH,
  PLAN_KEYS,
  appWords,
  baseSymbol,
  coinPrice,
  counter,
  counterText,
  feeLabel,
  liveRows,
  lockReason,
  marketPrice,
  momentText,
  planName,
  previewOffline,
  runHead,
  spreadGap,
  summaryRows,
  usdText,
  type PlanKey,
  type Setup,
} from './sunum'

// P06 `zamana-yayma` (the P06 kip; P14 is its own file, KARAR 149) — the web twin of iOS SKKalipZamanaYayma (I-P06a/b;
// pilot P06-Y012 «spread it over time»). Kare 2: the player sets up the campaign from the lesson's constants only
// (`SEMBOLLER` · `TUTARLAR` · `PARCALAR` · `ARALIKLAR`, defaults `CFG_*`, setup chart `KUR_MUM_IV`/`_N`) and MUST pick the plan
// they would commit to (no default): START → `POST /sefer/:id/tur {sembol, tutar, parca, aralik, secim}` opens BOTH plans.
// The feed not live, or the server's preview saying the chosen coin has no live price → START waits (KARAR 97).
// Kare 3: the running campaign from the server's `gorunurDurum` (S-P06): SLICE n/N · the counter (`siradakiParcaMs` /
// `planBitisMs`) · LIVE price · the two plans' table · SPREAD VS ALL NOW · SINCE START (the close line from the server's start,
// the two averages, the slices) · LEAVE CAMPAIGN (two taps: `POST /tur/:id/karar {eylem: "birak"}` → VOID).
// Kare 4 is the scorecard's (IkiPlanTablosu.tsx P06Scorecard, byPattern P06).
// NO MATH (§3.11 · KARAR 61): the summary values, the live price under each coin, the table, the gap and the counter's moments
// are the server's; this file picks, formats and draws (sunum.ts).

const PREVIEW_S = 15
const PREVIEW_DEBOUNCE_MS = 400
const LEAVE_CONFIRM_MS = 3_000

export const runningSpread = (c: Campaign): Round | null => [...c.rounds].reverse().find((r) => r.pattern === 'zamana-yayma' && !roundEnded(r.state)) ?? null

// One preview answer → what comes next (iOS onizlemeDongusu): an answer → drawn, the next tick · 429 → the next tick ·
// a lasting failure (module · account · not found · campaign closed) → stop · any other → backs off. A failed answer leaves no old preview.
export function previewNext(r: ApiResult<ZamanaYaymaOnizlemeDto>): { preview: ZamanaYaymaOnizlemeDto | null; next: 'tick' | 'backoff' | 'stop' } {
  if (r.ok) return { preview: r.data, next: 'tick' }
  if (r.status === 429) return { preview: null, next: 'tick' }
  const f = trainFailure(r)
  const lasting = f === 'account' || f === 'closed' || f === 'notFound' || f === 'notReady' || f === 'CAMPAIGN_CLOSED'
  return { preview: null, next: lasting ? 'stop' : 'backoff' }
}
export const previewWaitMs = (tries: number) => (tries === 0 ? PREVIEW_S * 1000 : Math.max(PREVIEW_S * 1000, retryAfterMs('error', tries) ?? PREVIEW_S * 1000))

// The pilot's `run-birak` (iOS birak): the first tap asks again, a second within the window sends the leave.
export const leaveStep = (confirming: boolean): 'ask' | 'send' => (confirming ? 'send' : 'ask')

export function P06(props: PatternProps & { setup: Setup }) {
  const running = runningSpread(props.campaign)
  const g = running ? readVisible.P06(running.visible) : null
  return running && g ? <LiveCampaign {...props} round={running} g={g} /> : <SetupCard {...props} running={running != null} />
}

// ── kare 2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────
function SetupCard({ lesson, campaign, player, setup: k, running }: PatternProps & { setup: Setup; running: boolean }) {
  const w = useTrainWords()
  const words = appWords(lang())
  const root = useRef<HTMLDivElement>(null)
  const onScreen = useOnScreen(root)
  const [symbol, setSymbol] = useState<string | null>(null)
  const [amount, setAmount] = useState<number | null>(null)
  const [slices, setSlices] = useState<number | null>(null)
  const [interval, setIntervalChoice] = useState<string | null>(null)
  const [pick, setPick] = useState<PlanKey | null>(null)
  const [preview, setPreview] = useState<ZamanaYaymaOnizlemeDto | null>(null)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const plan = { sembol: symbol ?? k.defaultSymbol, tutar: amount ?? k.defaultAmount, parca: slices ?? k.defaultSlices, aralik: interval ?? k.defaultInterval }
  const planKey = `${plan.sembol}|${plan.tutar}|${plan.parca}|${plan.aralik}`
  const choice = useRef(plan)
  choice.current = plan

  // Another campaign: the old choice and preview go (iOS `onChange(sefer.id)`).
  useEffect(() => {
    setSymbol(null)
    setAmount(null)
    setSlices(null)
    setIntervalChoice(null)
    setPick(null)
    setPreview(null)
    setFailure(null)
  }, [campaign.id])

  // The preview (iOS onizlemeDongusu): asked only while the campaign is open, no round runs, the view is on screen and the tab
  // in front; a choice change asks once after 400 ms (taps in a row → one request), then every 15 s (under the Server's limit).
  const asking = campaign.state === 'ACIK' && !running && onScreen
  useEffect(() => {
    if (!asking) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let tries = 0
    const ctl = new AbortController()
    const ask = async () => {
      const p = choice.current
      const r = await fetchPreview(campaign.id, { sembol: p.sembol, tutar: p.tutar, parca: p.parca, aralik: p.aralik }, readPreview.P06, ctl.signal)
      if (stopped) return
      const o = previewNext(r)
      setPreview(o.preview)
      if (o.next === 'stop') return
      tries = o.next === 'tick' ? 0 : tries + 1
      timer = setTimeout(() => void ask(), previewWaitMs(tries))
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
  const lock = lockReason(running, feedLive, previewOffline(preview, plan.sembol), pick)
  const open = !running
  const start = async () => {
    if (player.busy || pick == null || lock != null) return
    setFailure(await player.openRound('zamana-yayma', { sembol: plan.sembol, tutar: plan.tutar, parca: plan.parca, aralik: plan.aralik, secim: pick }))
  }
  const field = (label: string, body: React.ReactNode) => (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      {body}
    </div>
  )
  return (
    <div ref={root} data-p06-setup>
      <Card
        info={lessonInfoId(lesson.id)}
        label={w.t('yayma.kur')}
        badge={running ? <Badge tone="up">{w.t('yayma.suruyor')}</Badge> : <Badge>{`${plan.parca} × ${intervalLabel(plan.aralik)}`}</Badge>}
      >
        <div className="flex flex-col gap-3">
          {field(
            w.t('yayma.coin'),
            <Segments
              items={k.symbols.map((y) => ({ value: y, label: baseSymbol(y), sub: feedLive ? coinPrice(preview, y, lang()) : DASH }))}
              selected={plan.sembol}
              open={open}
              onSelect={setSymbol}
            />,
          )}
          <div className="flex flex-col gap-1">
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('yayma.mum24')}</span>
            <TrainChart symbol={plan.sembol} interval={intervalOf(k.setupInterval)} candleCount={k.setupCandles} />
          </div>
          {field(w.t('yayma.tutar'), <Segments items={k.amounts.map((x) => ({ value: x, label: usdText(x, lang()) }))} selected={plan.tutar} open={open} onSelect={setAmount} />)}
          <div className="flex gap-3">
            {field(w.t('yayma.parca'), <Segments items={k.slices.map((x) => ({ value: x, label: String(x) }))} selected={plan.parca} open={open} onSelect={setSlices} />)}
            {field(w.t('yayma.aralik'), <Segments items={k.intervals.map((x) => ({ value: x, label: intervalLabel(x) }))} selected={plan.aralik} open={open} onSelect={setIntervalChoice} />)}
          </div>
          <div className="flex flex-col gap-1 rounded bg-panel2 p-3" data-p06-summary>
            {summaryRows(preview, plan, words).map((r) => (
              <Row key={r.label} label={r.label} value={r.value} valueClass={r.value === DASH ? 'text-amber-dim' : 'text-fg'} />
            ))}
          </div>
          {field(
            w.t('yayma.secim'),
            <Segments items={PLAN_KEYS.map((p) => ({ value: p, label: planName(p, words)! }))} selected={pick} open={open} onSelect={setPick} />,
          )}
          <button
            type="button"
            disabled={lock != null || player.busy}
            onClick={() => void start()}
            data-p06-start
            className="flex min-h-11 items-center justify-center rounded-md border border-data bg-data/10 px-3 text-xs font-bold tracking-[0.2em] text-data shadow-[0_4px_0_var(--color-key-shadow)] enabled:hover:bg-data/20 disabled:border-line disabled:bg-transparent disabled:text-amber-dim disabled:shadow-none"
          >
            <span className="truncate">{w.t('yayma.baslat')}</span>
          </button>
          {lock != null ? (
            <p role="status" className="text-xs text-amber-dim" data-p06-lock={lock}>
              {w.t(`yayma.${lock}`)}
            </p>
          ) : failure ? (
            <FailureLine failure={failure} tone="loss">
              {w.failure(failure, player.lockedCondition)}
            </FailureLine>
          ) : (
            <p className="text-xs text-amber-dim">{w.t('yayma.bilinmez')}</p>
          )}
        </div>
      </Card>
    </div>
  )
}

// ── kare 3 ──────────────────────────────────────────────────────────────────────────────────────────────────────────
function LiveCampaign({ lesson, player, round, g }: PatternProps & { round: Round; g: ZamanaYaymaGorunurDurum }) {
  const w = useTrainWords()
  const words = appWords(lang())
  const now = useSecondClock()
  const l = lang()
  const [confirm, setConfirm] = useState(false)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
  // KARAR 97 (iOS d1 D2): the server gave no live price, or the client cannot read → the live cells «—» dim; the fills stay.
  const live = g.canli != null && player.failure == null
  const rate = lesson.constants.FEE?.value
  const fee = feeLabel(typeof rate === 'number' && Number.isFinite(rate) ? rate : null, words)
  const symbol = baseSymbol(g.plan.sembol)
  const c = counter(g, words)
  const left = c.targetMs - now
  const pick: PlanKey | null = g.plan.secim === 'now' ? 'now' : g.plan.secim === 'spread' ? 'spread' : null
  const gap = spreadGap(g, live, l)
  // The pilot's `run-birak`: the first tap asks again; a second within 3 s sends the leave (the server VOIDs, the setup returns).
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
  const lines: TrainLine[] = [
    ...(g.planlar.now ? [{ id: 'ikiplan.simdi', price: g.planlar.now.ort, color: palette.compare, title: w.t('ikiplan.simdi'), style: 'solid' as const }] : []),
    ...(g.planlar.spread ? [{ id: 'ikiplan.parcali', price: g.planlar.spread.ort, color: palette.data, title: w.t('ikiplan.parcaliOrt'), style: 'dashed' as const }] : []),
  ]
  const points: Point[] = g.dolumlar.spread.map((d, i) => ({ id: `ikiplan.parca.${i}`, timeSec: d.zamanMs / 1000, price: d.fiyat, color: palette.data }))
  return (
    <div data-p06-live>
      <Card info={lessonInfoId(lesson.id)} label={<span aria-hidden />} badge={<Badge tone="up">{w.t('ikiplan.parcaNN', { p1: String(g.parca), p2: String(g.toplamParca) })}</Badge>}>
        <div className="flex flex-col gap-3">
          {/* the plan line wraps at phone width (iOS shrinks it on one line; the web wraps, nothing is cut) */}
          <p className="text-[10px] tracking-[0.15em] text-amber-dim" data-p06-head>
            {runHead(g, words)}
          </p>
          <div className="flex items-start gap-2">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{c.label}</span>
              <span className={`truncate text-lg font-bold tabular-nums ${countdownClass(left / 1000)}`} data-p06-counter>
                {counterText(g, now, words)}
              </span>
            </div>
            <span className="flex-1" />
            <div className="flex min-w-0 flex-col items-end gap-1">
              <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('ikiplan.canli', { p1: symbol })}</span>
              <span className={`truncate text-lg font-bold tabular-nums ${live ? 'text-data' : 'text-amber-dim'}`}>{live && g.canli ? marketPrice(g.canli.fiyat, l) : DASH}</span>
            </div>
          </div>
          <IkiPlanTablosu rows={liveRows(g, live, fee, words)} pick={pick} />
          <div className="flex items-baseline gap-2">
            <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('ikiplan.fark')}</span>
            <span className="flex-1" />
            <span className={`shrink-0 text-lg font-bold tabular-nums ${ROLE_CLASS[gap.role]}`}>{gap.text}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('ikiplan.bastanBeri')}</span>
            <TrainChart symbol={g.plan.sembol} interval={intervalOf(String(g.grafik.aralik))} series="line" candleCount={500} startMs={g.grafik.baslangicMs} lines={lines} layers={{ bands: [], points, verticals: [], markers: [] }} />
          </div>
          {failure && (
            <FailureLine failure={failure} tone="loss">
              {w.failure(failure, player.lockedCondition)}
            </FailureLine>
          )}
          <div className="flex items-center gap-2">
            <span className="min-w-0 truncate text-xs text-amber-dim">{w.t('ikiplan.biter', { p1: momentText(g.planBitisMs, l) })}</span>
            <span className="flex-1" />
            <button
              type="button"
              disabled={player.busy}
              onClick={() => void leave()}
              data-p06-leave={confirm ? 'confirm' : 'first'}
              className="shrink-0 rounded-md border border-ember px-3 py-2 text-[10px] font-bold tracking-[0.2em] text-ember enabled:hover:bg-ember/10 disabled:opacity-55"
            >
              {confirm ? w.t('ikiplan.tekrarBas') : w.t('ikiplan.birak')}
            </button>
          </div>
          <CharacterLine>{w.t('ikiplan.bekleyenCumle')}</CharacterLine>
        </div>
      </Card>
    </div>
  )
}


import { useEffect, useRef, useState } from 'react'
import { fmtDecimalString, fmtNumber } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../../i18n'
import { upper } from '../../../../i18n/caps'
import type { ApiResult } from '../../../../api/client'
import { fetchPreview, roundEnded, trainFailure, type Campaign, type Round, type TrainFailure } from '../../../../api/train'
import type { CumleSatiri, P01OnizlemeDto, TpSlGorunurDurum } from '../../../../api/train-sozlesme'
import { readPreview, readVisible } from '../../../../api/train/tp-sl-tur'
import { useFeedStatus } from '../../../../store/prices'
import { palette } from '../../../../theme/palette'
import { TrainChart, type TrainLine } from '../../chart/TrainChart'
import { intervalOf, retryAfterMs } from '../../chart/sunum'
import { Badge, Card, FailureLine, Line, Row, lang, lessonInfoId, pnlOf, usdOf, useTrainWords } from '../../parts'
import { CharacterLine, sentenceRows, sentenceText } from '../../scorecard/TeacherLine'
import { Stepper } from '../../widgets/Stepper'
import { TrainToast, type TrainToastContent } from '../../widgets/TrainToast'
import type { PatternProps } from '..'
import { sameStep, type Grid } from './kip'
import { LiveResultRows, P01Key, PlanRows, RoundTrail, TicketBar, p01Button, priceText, roundTrail, ticket, timesAtr, type PreviewState, type Ticket } from './P01Parts'

// P01 `tp-sl-tur` (kip by the constants `TP_SL_*`, kip.ts) — the web twin of iOS SKKalipTpSlTur's P01 kip (TI-3a · Brif 547;
// pilot P01-T024). The player OPENS the round: TP and SL as ATR multiples on the server's grid (`TP_SL_MIN…MAX by ADIM`),
// `POST /sefer/:id/tur {tpAtr, slAtr}`. The client never sends ATR (the server measures it on the closed 15m candle,
// §3.11). Inside the round there is no decision (the ticket is locked); TP, SL and the exit are the server's.
//
// NO MATH (§3.11 · KARAR 61): TP/SL PRICE, size, fee, net — the server's. Before a round the server's preview (`fetchPreview`) brings
// ENTRY (`canli.fiyat`) and, for every step of the grid, its TP and SL price (`secenekler`): the line is PICKED by step,
// not computed; − / + asks nothing (the line moves from `secenekler` at once); the stop/target net rows (`plan`) are drawn
// only when the answer's `tpAtr/slAtr` are the choice (otherwise they come on the next tick). `canli`/`atr` null → the
// OFFLINE line, no lines. Every preview pulls candles on the Server: asked only while the view is on screen and the tab in
// front, every 5 s; the endpoint is limited to 20/min per player (528-d1): 429 → the next tick. A running round draws
// `gorunurDurum` (giris · tp · sl · canli); a closed one its `sonuc` (entry · tp · sl · cikis). The result is the scorecard's.
// Sound: the step key is silent here; open / win / loss are the player's (store/sunucu/train.ts, one sound point).

const PREVIEW_MS = 5_000

// One preview answer → what is drawn and what comes next (iOS onizlemeYukle + onizlemeDongusu): an answer → drawn, next tick ·
// 429 → no price, the next tick (the limit is per minute; no back-off loop) · a lasting failure (account · module ·
// campaign · not found) → stop (waiting does not fix it) · any other → backs off. A failed answer leaves no old price.
export type PreviewFailure = { state: PreviewState; failure: TrainFailure | null }
export function previewStep(r: ApiResult<P01OnizlemeDto>): { preview: P01OnizlemeDto | null; failure: PreviewFailure | null; next: 'tick' | 'backoff' | 'stop' } {
  if (r.ok) return { preview: r.data, failure: null, next: 'tick' }
  if (r.status === 429) return { preview: null, failure: { state: 'sinirli', failure: null }, next: 'tick' }
  const f = trainFailure(r)
  const lasting = f === 'account' || f === 'closed' || f === 'notFound' || f === 'notReady' || f === 'CAMPAIGN_CLOSED'
  return { preview: null, failure: { state: lasting ? 'kalici' : 'ulasilamadi', failure: f }, next: lasting ? 'stop' : 'backoff' }
}
// Every 5 s (the Server's 20/min is under it); failing on, the chart's back-off, never under 5 s.
export const previewWaitMs = (tries: number) => (tries === 0 ? PREVIEW_MS : Math.max(PREVIEW_MS, retryAfterMs('error', tries) ?? PREVIEW_MS))

const runningRound = (c: Campaign): Round | null => [...c.rounds].reverse().find((r) => r.pattern === 'tp-sl-tur' && !roundEnded(r.state)) ?? null
const visibleOf = (r: Round | null): TpSlGorunurDurum | null => (r ? readVisible(r.visible) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

// The level lines (iOS SKTrainRolSunum.tpSlCizgileri · Blok 535-a role table): ENTRY solid data · TP dashed gold · SL dotted loss.
type Level = 'entry' | 'tp' | 'sl'
// The label is the Terminal chart's own line key (`terminalScreen:chart.line.<id>`, KARAR 122: one byte, no fixed EN title).
const LEVEL: Readonly<Record<Level, { color: string; style: TrainLine['style']; lineKey: 'ENTRY' | 'TP' | 'SL' }>> = {
  entry: { color: palette.data, style: 'solid', lineKey: 'ENTRY' },
  tp: { color: palette.gold, style: 'dashed', lineKey: 'TP' },
  sl: { color: palette.ember, style: 'dotted', lineKey: 'SL' },
}

// The server's tp-sl event trail (X56, `gorunurDurum.olay`): round id + its sentence row (none → null).
type Trail = { id: string; event: CumleSatiri | null }
const eventTrail = (c: Campaign): Trail[] => c.rounds.filter((r) => r.pattern === 'tp-sl-tur').map((r) => ({ id: r.id, event: visibleOf(r)?.olay ?? null }))
// The toast's event: the LAST round whose sentence is new since the previous trail; no previous trail (first read, back from
// the background, a new campaign) → none (KARAR 143: only a fresh event; iOS SKTpSlOlay.tazeOlay).
export function freshEvent(before: readonly Trail[] | null, after: readonly Trail[]): Trail | null {
  if (!before) return null
  const had = new Map(before.map((x) => [x.id, x.event != null]))
  return [...after].reverse().find((x) => x.event != null && had.get(x.id) !== true) ?? null
}

// On screen + the tab in front (iOS `gorunur && onde`): the preview is asked only then.
function useOnScreen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false)
  const [front, setFront] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    const el = ref.current
    const onVis = () => setFront(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVis)
    let io: IntersectionObserver | null = null
    if (el && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((es) => setSeen(es.some((e) => e.isIntersecting)), { threshold: 0.05 })
      io.observe(el)
    } else setSeen(true)
    return () => {
      io?.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
  return seen && front
}

export function P01({ lesson, campaign, player, grid }: PatternProps & { grid: Grid }) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const root = useRef<HTMLDivElement>(null)
  const onScreen = useOnScreen(root)
  // The choice is the INDEX on the server's grid; null = the server's default.
  const [tpIdx, setTpIdx] = useState<number | null>(null)
  const [slIdx, setSlIdx] = useState<number | null>(null)
  const [preview, setPreview] = useState<P01OnizlemeDto | null>(null)
  const [previewFailure, setPreviewFailure] = useState<PreviewFailure | null>(null)
  const [decisionFailure, setDecisionFailure] = useState<TrainFailure | null>(null)
  const [toast, setToast] = useState<TrainToastContent | null>(null)
  const tpKat = grid.values[tpIdx ?? grid.defaultIndex]
  const slKat = grid.values[slIdx ?? grid.defaultIndex]
  const choice = useRef({ tpKat, slKat })
  choice.current = { tpKat, slKat }

  // Another campaign (another account, a new campaign): the old choice, preview and lines go (iOS `onChange(sefer.id)`).
  useEffect(() => {
    setTpIdx(null)
    setSlIdx(null)
    setPreview(null)
    setPreviewFailure(null)
    setDecisionFailure(null)
    setToast(null)
  }, [campaign.id])

  const running = runningRound(campaign)
  const g = visibleOf(running)
  const open = campaign.state === 'ACIK'
  const asking = open && running == null && onScreen

  // The preview loop: every 5 s while asking; 429 → the next tick; a lasting failure (account · module · campaign · not
  // found) stops (waiting does not fix it); any other backs off. A failed answer leaves no old price on screen.
  useEffect(() => {
    if (!asking) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let tries = 0
    const ctl = new AbortController()
    const ask = async () => {
      const r = await fetchPreview(campaign.id, { tpAtr: choice.current.tpKat, slAtr: choice.current.slKat }, readPreview.P01, ctl.signal)
      if (stopped) return
      const o = previewStep(r)
      setPreview(o.preview)
      setPreviewFailure(o.failure)
      if (o.next === 'stop') return
      tries = o.next === 'tick' ? 0 : tries + 1
      timer = setTimeout(() => void ask(), previewWaitMs(tries))
    }
    void ask()
    return () => {
      stopped = true
      ctl.abort()
      if (timer) clearTimeout(timer)
    }
  }, [asking, campaign.id])

  // X56 · the round event toast (KARAR 143): the trail is set on first sight; leaving the tab drops it, so the first read back
  // only sets it (a round that closed meanwhile brings no toast). The sound is the player's round sound, not here.
  const trail = eventTrail(campaign)
  const trailKey = trail.map((x) => `${x.id}:${x.event?.anahtar ?? ''}`).join('|')
  const before = useRef<Trail[] | null>(null)
  useEffect(() => {
    const fresh = freshEvent(before.current, trail)
    before.current = trail
    const text = fresh?.event ? sentenceText(fresh.event, lesson.resultSentences) : null
    if (fresh && text) setToast({ id: `${fresh.id}·${fresh.event!.anahtar}`, text })
  }, [trailKey])
  useEffect(() => {
    const onVis = () => document.visibilityState !== 'visible' && (before.current = null)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // The preview's state → the pure table's input.
  const previewState: PreviewState = preview ? (preview.canli == null || preview.atr == null ? 'fiyatYok' : 'canli') : (previewFailure?.state ?? 'bekleniyor')
  const key = p01Button({ campaignOpen: open, roundsDone: campaign.roundsDone, targetRounds: campaign.targetRounds, running: running != null, entryMs: g?.girisMs ?? null, preview: previewState })

  // Picked by step from the server's grid (not computed).
  const option = (side: 'tp' | 'sl', kat: number) => preview?.secenekler?.[side].find((o) => sameStep(o.kat, kat, grid.step))?.fiyat ?? null

  // 1.6 · running → `gorunurDurum` + live price · before a round → the preview's live price + the chosen steps (no price
  // mark) · otherwise the last closed round → `sonuc` + exit.
  const bar: Ticket | null = (() => {
    if (running) return ticket(g?.giris, g?.tp, g?.sl, g?.canli?.fiyat)
    if (open && preview) return ticket(preview.canli?.fiyat, option('tp', tpKat), option('sl', slKat), null)
    const s = [...campaign.rounds].reverse().find((r) => r.pattern === 'tp-sl-tur' && r.state === 'KAPANDI')?.result
    return s ? ticket(num(s.entry), num(s.tp), num(s.sl), num(s.cikis)) : null
  })()

  // Only the server's prices (T14): running → `gorunurDurum` (an older server: the entry fill) · before → the preview.
  const lines: TrainLine[] = (() => {
    const line = (lv: Level, price: number | null | undefined): TrainLine[] =>
      price == null || !Number.isFinite(price) ? [] : [{ id: `train.${lv}`, price, color: LEVEL[lv].color, style: LEVEL[lv].style, title: t(`terminalScreen:chart.line.${LEVEL[lv].lineKey}`) }]
    if (running) {
      if (g) return [...line('entry', g.giris), ...line('tp', g.tp), ...line('sl', g.sl)]
      const f = running.fills[0] ? Number(running.fills[0].price) : null
      return line('entry', f)
    }
    if (!open || !preview) return []
    return [...line('entry', preview.canli?.fiyat), ...line('tp', option('tp', tpKat)), ...line('sl', option('sl', slKat))]
  })()

  // 1.4 · the big live price (pilot `.big.ekran` :85): the server's last fresh price; none → a dim «—» (no made-up number).
  const big = running ? (g?.canli?.fiyat ?? null) : (preview?.canli?.fiyat ?? null)
  const symbol = running?.symbol ?? (typeof lesson.constants.SEMBOL?.value === 'string' ? lesson.constants.SEMBOL.value : null)
  const atrN = num(lesson.constants.ATRN?.value)

  const badge = open && running ? running.state === 'BEKLIYOR' ? <Badge tone="amber" dot>{t('durum.bekliyor')}</Badge> : <Badge tone="up" dot>{t('durum.acik')}</Badge> : null

  const start = async () => {
    setDecisionFailure(null)
    setDecisionFailure(await player.openRound('tp-sl-tur', { tpAtr: tpKat, slAtr: slKat }))
  }
  const step = (set: (i: number) => void) => (i: number) => {
    setDecisionFailure(null)
    set(i)
  }

  // The character line waiting for the sentence (pilot P01-T024:188-189 · :721-722; KARAR 141 one component): while the
  // campaign is open and the server's scorecard carries no sentence yet; once it does, the scorecard draws it.
  const sentences = sentenceRows(campaign.scorecard ?? campaign.interimScorecard, lesson.pattern)
  const target = campaign.targetRounds

  return (
    <div ref={root} className="flex flex-col gap-3" data-train-p01>
      <p className={`truncate text-lg font-bold tabular-nums ${big == null ? 'text-amber-dim' : 'text-fg'}`} data-p01-price>
        {big == null ? '—' : priceText(big)}
      </p>
      {symbol && (
        <div className="relative">
          <TrainChart symbol={symbol} interval={intervalOf(typeof lesson.constants.IV?.value === 'string' ? lesson.constants.IV.value : null)} lines={lines} />
          <div className="absolute inset-x-0 top-3">
            <TrainToast content={toast} onDone={(id) => setToast((x) => (x?.id === id ? null : x))} />
          </div>
        </div>
      )}
      {/* iOS SKYuzeyKarti(bilgi:, rozet:): no title of its own (the lesson card above has it); the ⓘ and the badge. */}
      <Card info={lessonInfoId(lesson.id)} badge={badge} label={<span aria-hidden />}>
        <div className="flex flex-col gap-3">
          {target != null && <RoundTrail trail={roundTrail(target, closedNets(campaign), running != null)} />}
          {running ? (
            <>
              <OpenRound round={running} visible={g} atrN={atrN} />
              {bar && <TicketBar ticket={bar} />}
            </>
          ) : (
            <>
              <Stepper label={t('trainScreen:tp')} values={grid.values.map(timesAtr)} index={tpIdx ?? grid.defaultIndex} onIndex={step(setTpIdx)} valueClass="text-gold" open={!player.busy} />
              <Stepper label={t('trainScreen:sl')} values={grid.values.map(timesAtr)} index={slIdx ?? grid.defaultIndex} onIndex={step(setSlIdx)} valueClass="text-ember" open={!player.busy} />
              <PreviewRows preview={preview} failure={previewFailure?.failure ?? null} tpKat={tpKat} slKat={slKat} step={grid.step} atrN={atrN} />
              {bar && <TicketBar ticket={bar} />}
            </>
          )}
          {/* 554 · role 5: the decision's answer sits ABOVE the key. */}
          {decisionFailure && <FailureLine failure={decisionFailure} tone={decisionFailure === 'INVALID_DECISION' ? 'loss' : 'dim'}>{w.failure(decisionFailure)}</FailureLine>}
          <P01Key state={key} busy={player.busy} onPress={() => void start()} />
        </div>
      </Card>
      {open && sentences.length === 0 && target != null && (
        <CharacterLine>{`${t('p01.karakter.bekliyor', { p1: count(target) })}\n${t(target === 1 ? 'p01.karakter.sayacBir' : 'p01.karakter.sayac', { p1: count(campaign.roundsDone), p2: count(target) })}`}</CharacterLine>
      )}
    </div>
  )
}

const count = (n: number) => fmtNumber(n, lang(), { min: 0, max: 0 })
// 1.1 · the closed rounds' server nets in order (only KAPANDI; VOID is not on the trail).
const closedNets = (c: Campaign) => c.rounds.filter((r) => r.pattern === 'tp-sl-tur' && r.state === 'KAPANDI' && r.netP1x != null).sort((a, b) => a.seq - b.seq).map((r) => r.netP1x!)

// The preview's server numbers: stop · target (price + net) · the two exits' fees · the plan · ATR. The plan only when the
// answer's steps are the choice (after − / + it comes on the next tick). `canli`/`atr` null → the one OFFLINE line.
export function PreviewRows({ preview: o, failure, tpKat, slKat, step, atrN }: { preview: P01OnizlemeDto | null; failure: TrainFailure | null; tpKat: number; slKat: number; step: number; atrN: number | null }) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  if (!o) return failure ? <FailureLine failure={failure}>{w.failure(failure)}</FailureLine> : null
  const p = o.plan
  return (
    <div className="flex flex-col gap-1" data-p01-preview>
      {p ? (
        sameStep(o.tpAtr, tpKat, step) && sameStep(o.slAtr, slKat, step) && (
          <>
            <Row label={t('trainScreen:sl')} value={`${priceText(p.sl)} · ${pnlOf(p.stopNetP1x)}`} valueClass="text-ember" />
            <Row label={t('trainScreen:tp')} value={`${priceText(p.tp)} · ${pnlOf(p.hedefNetP1x)}`} valueClass="text-gold" />
            {/* Blok 534-c · the two possible exits' fees (entry + exit fill, the server's) + the plan. */}
            <Row label={`${t('etiket.ucret', { p1: usdOf(p.ucretSlP1x) })} · ${t('trainScreen:sl')}`} />
            <Row label={`${t('etiket.ucret', { p1: usdOf(p.ucretTpP1x) })} · ${t('trainScreen:tp')}`} />
            <PlanRows plan={p} />
          </>
        )
      ) : (
        <Line tone="loss">{t('hata.MARKET_OFFLINE')}</Line>
      )}
      {o.atr && atrN != null && <Row label={t('p02.kural.atr', { p1: count(atrN) })} value={priceText(o.atr.deger)} valueClass="text-data" />}
    </div>
  )
}

// The running round: side · symbol · the chosen steps (`karar`) · ATR · the entry fill (price · size · fee) · the locked plan
// · the LIVE RESULT — every number the server wrote.
export function OpenRound({ round, visible: g, atrN }: { round: Round; visible: TpSlGorunurDurum | null; atrN: number | null }) {
  const { t } = useTranslation('train')
  const fill = round.fills[0] ?? null
  const [tp, sl, atr] = [num(round.decision.tpAtr), num(round.decision.slAtr), num(round.decision.atr)]
  const long = g ? g.yon !== 'SHORT' : true
  return (
    <div className="flex flex-col gap-1.5" data-p01-open>
      <div className="flex items-center gap-2">
        <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${long ? 'bg-data' : 'bg-ember'}`}>{long ? t('trainScreen:long') : t('trainScreen:short')}</span>
        <span className="truncate text-xs text-fg">{round.symbol}</span>
      </div>
      {tp != null && <Row label={t('trainScreen:tp')} value={timesAtr(tp)} valueClass="text-gold" />}
      {sl != null && <Row label={t('trainScreen:sl')} value={timesAtr(sl)} valueClass="text-ember" />}
      {atr != null && atrN != null && <Row label={t('p02.kural.atr', { p1: count(atrN) })} value={priceText(atr)} />}
      {fill && (
        <>
          <Row label={t('trainScreen:entry')} value={Number.isFinite(Number(fill.price)) ? priceText(Number(fill.price)) : fill.price} valueClass="text-data" />
          <Row label={upper(t('trainScreen:size'))} value={fmtDecimalString(fill.amount, lang())} />
          <Row label={t('etiket.ucret', { p1: usdOf(fill.feeP1x) })} />
        </>
      )}
      {g?.plan && <PlanRows plan={g.plan} />}
      {g && <LiveResult visible={g} symbol={round.symbol} />}
    </div>
  )
}

// The running round's LIVE RESULT (P11-PLAN §6 condition 2, «one role one word»): the server's `canli` → its numbers; none → this
// client's own feed tells which: live → «missed trades are being read from the record» (no number); not live → OFFLINE +
// «the round waits».
function LiveResult({ visible: g, symbol }: { visible: TpSlGorunurDurum; symbol: string }) {
  const { t } = useTranslation('train')
  const feed = useFeedStatus(symbol)
  if (g.canli) return g.canli.acik ? <LiveResultRows open={g.canli.acik} /> : null
  if (feed === 'live' || feed === 'lastTrade') return <Line>{t('p11.kayitOkunuyor')}</Line>
  return (
    <>
      <LiveResultRows open={null} />
      <Line>{t('p11.turBekler')}</Line>
    </>
  )
}

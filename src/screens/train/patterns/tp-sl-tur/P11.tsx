import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../../../i18n'
import type { ApiResult } from '../../../../api/client'
import { fetchPreview, trainFailure, type Campaign, type TrainFailure } from '../../../../api/train'
import type { P11OnizlemeDto, TpSlGorunurDurum } from '../../../../api/train-sozlesme'
import { readPreview } from '../../../../api/train/tp-sl-tur'
import { useFeedStatus } from '../../../../store/prices'
import { TrainChart, type TrainLine } from '../../chart/TrainChart'
import { intervalOf } from '../../chart/sunum'
import { Badge, Card, FailureLine, lang, lessonInfoId, useTrainWords } from '../../parts'
import { Stepper } from '../../widgets/Stepper'
import { TrainToast, type TrainToastContent } from '../../widgets/TrainToast'
import type { PatternProps } from '..'
import type { Grid } from './kip'
import { LiveResultRows, P01Key, p01Button, timesAtr, type PreviewState } from './P01Parts'
import { freshEvent, previewWaitMs } from './P01'
import { sentenceText } from '../../scorecard/TeacherLine'
import { CandleRow, P11PreviewRows, P11Ticket, SameFeeTable, StatusLine, currentPreview, p11Words, previewLines, previewState, sameFeeRows, ticketLines, type P11Choice } from './P11Parts'
import { chartLines, count, num, runningRound, tpSlLevels, useOnScreen, visibleOf } from './shared'

// P11 `tp-sl-tur` (kip by the constants `STOP_*` + `IVLER` + `TP_KAT`, kip.ts) — the web twin of iOS SKKalipTpSlTur's P11 kip
// (I-P11a · S-P11-2; pilot P11-T130). The player OPENS the round: the candle (`IVLER`, default `IV`) and the stop distance
// as an ATR multiple on the server's grid (`STOP_MIN…MAX by ADIM`), `POST /sefer/:id/tur {iv, slAtr}`. TP = `TP_KAT` times
// the stop on the server; the client sends no TP and no ATR. Inside the round there is no decision (the ticket is locked).
//
// NO MATH (§3.11 · KARAR 61): the preview `GET /sefer/:id/onizleme?iv=&slAtr=` brings FEE ÷ R, the two exits' nets, the
// threshold and «same fee, other stops»; the numbers are drawn only when the answer is the choice (same candle, same stop
// step), otherwise «—» until the next answer. The preview runs every 5 s while the campaign is open, the view on screen and
// the tab in front — also during a round (the «same fee» table stays live, the ticket frozen). A change of candle or stop
// asks at once. 429 keeps the last answer (the same round's numbers) and waits for the next tick; a lasting failure stops.
// Before a round the chart draws no level line (iOS `cizgiler`: P11 has no `secenekler.tp`); a running round draws its
// `gorunurDurum` lines. The waiting line and the round ledger are NOT drawn here: their one home is the scorecard (S3).

// One preview answer (iOS p11OnizlemeDongusu): an answer → drawn, next tick · 429 → the last answer stays, next tick · a lasting
// failure (account · module · campaign · not found) → nothing, stop · any other → nothing, back off.
export type P11Step = { keep: boolean; preview: P11OnizlemeDto | null; failure: { state: PreviewState; failure: TrainFailure | null } | null; next: 'tick' | 'backoff' | 'stop' }
export function p11PreviewStep(r: ApiResult<P11OnizlemeDto>): P11Step {
  if (r.ok) return { keep: false, preview: r.data, failure: null, next: 'tick' }
  if (r.status === 429) return { keep: true, preview: null, failure: { state: 'sinirli', failure: null }, next: 'tick' }
  const f = trainFailure(r)
  const lasting = f === 'account' || f === 'closed' || f === 'notFound' || f === 'notReady' || f === 'CAMPAIGN_CLOSED'
  return { keep: false, preview: null, failure: { state: lasting ? 'kalici' : 'ulasilamadi', failure: f }, next: lasting ? 'stop' : 'backoff' }
}

/** The current choice (iOS `p11Secim`): a running round → its decision (`gorunurDurum.iv` · `karar.slAtr`); otherwise the
 *  player's pick → the constants' defaults. */
export function p11Choice(o: { running: { iv: string | null; slAtr: number | null } | null; iv: string | null; stopIndex: number | null; defaultInterval: string; stop: Grid }): P11Choice | null {
  if (o.running) return o.running.slAtr == null ? null : { iv: o.running.iv ?? o.defaultInterval, slAtr: o.running.slAtr }
  const v = o.stop.values[o.stopIndex ?? o.stop.defaultIndex]
  return v == null ? null : { iv: o.iv ?? o.defaultInterval, slAtr: v }
}

/** Ara hal 6: the last finished tp-sl round (highest seq) is VOID → its number, else null. */
export const lastVoid = (c: Campaign): number | null => {
  const done = c.rounds.filter((r) => r.pattern === 'tp-sl-tur' && r.state !== 'ACIK' && r.state !== 'BEKLIYOR').sort((a, b) => b.seq - a.seq)[0]
  return done && done.state === 'VOID' ? done.seq : null
}

type Kip = { stop: Grid; intervals: string[]; defaultInterval: string; tpTimes: number }

export function P11({ lesson, campaign, player, kip }: PatternProps & { kip: Kip }) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const words = p11Words(lang())
  const root = useRef<HTMLDivElement>(null)
  const onScreen = useOnScreen(root)
  const [iv, setIv] = useState<string | null>(null)
  const [stopIdx, setStopIdx] = useState<number | null>(null)
  const [preview, setPreview] = useState<P11OnizlemeDto | null>(null)
  const [previewFailure, setPreviewFailure] = useState<P11Step['failure']>(null)
  const [decisionFailure, setDecisionFailure] = useState<TrainFailure | null>(null)
  const [toast, setToast] = useState<TrainToastContent | null>(null)

  // Another campaign: the old choice, preview and failure go (iOS `onChange(sefer.id)`).
  useEffect(() => {
    setIv(null)
    setStopIdx(null)
    setPreview(null)
    setPreviewFailure(null)
    setDecisionFailure(null)
    setToast(null)
  }, [campaign.id])

  const running = runningRound(campaign)
  const g = visibleOf(running)
  const open = campaign.state === 'ACIK'
  const choice = p11Choice({ running: running ? { iv: g?.iv ?? null, slAtr: num(running.decision.slAtr) } : null, iv, stopIndex: stopIdx, defaultInterval: kip.defaultInterval, stop: kip.stop })
  const asking = open && onScreen && choice != null
  const askIv = choice?.iv ?? null
  const askSl = choice?.slAtr ?? null

  // The preview loop: every 5 s; a new candle or stop restarts it with one request at once (P11-PLAN §3 lesson 8).
  useEffect(() => {
    if (!asking || askIv == null || askSl == null) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let tries = 0
    const ctl = new AbortController()
    const ask = async () => {
      const r = await fetchPreview(campaign.id, { iv: askIv, slAtr: askSl }, readPreview.P11, ctl.signal)
      if (stopped) return
      const o = p11PreviewStep(r)
      if (!o.keep) setPreview(o.preview)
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
  }, [asking, campaign.id, askIv, askSl])

  // X56 · the round event toast (KARAR 143, the P01 rule): only a fresh event; the sound is the player's.
  const trail = campaign.rounds.filter((r) => r.pattern === 'tp-sl-tur').map((r) => ({ id: r.id, event: visibleOf(r)?.olay ?? null }))
  const trailKey = trail.map((x) => `${x.id}:${x.event?.anahtar ?? ''}`).join('|')
  const before = useRef<typeof trail | null>(null)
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

  const current = currentPreview(preview, choice, kip.stop.step)
  const state = previewState(current, preview, previewFailure?.state ?? null)
  const key = p01Button({ campaignOpen: open, roundsDone: campaign.roundsDone, targetRounds: campaign.targetRounds, running: running != null, entryMs: g?.girisMs ?? null, preview: state })

  // Chart: the running round's candle → the player's pick → `IV`; lines only from a running round's `gorunurDurum`.
  const interval = intervalOf(g?.iv ?? choice?.iv ?? kip.defaultInterval)
  const lines: TrainLine[] =
    running && g ? chartLines(tpSlLevels({ faz: g.faz, giris: g.giris, tp: g.tp, sl: g.sl, birak: g.iz?.decP ?? null, flag: null, start: g.baslangic }), t) : running && running.fills[0] ? chartLines(tpSlLevels({ faz: null, giris: Number(running.fills[0].price), tp: null, sl: null, birak: null, flag: null, start: null }), t) : []
  const symbol = running?.symbol ?? (typeof lesson.constants.SEMBOL?.value === 'string' ? lesson.constants.SEMBOL.value : null)
  const badge = open && running ? running.state === 'BEKLIYOR' ? <Badge tone="amber" dot>{t('durum.bekliyor')}</Badge> : <Badge tone="up" dot>{t('durum.acik')}</Badge> : null
  const locked = running != null || player.busy
  const voidNo = lastVoid(campaign)

  const start = async () => {
    if (!choice || running) return
    setDecisionFailure(null)
    setDecisionFailure(await player.openRound('tp-sl-tur', { iv: choice.iv, slAtr: choice.slAtr }))
  }
  // X188: the same drawing as P01/P12 — a failure through `FailureLine` (no account → `AccountGate`), 429 its own line.
  const failureLine =
    preview == null && previewFailure?.failure ? (
      <FailureLine failure={previewFailure.failure}>{w.failure(previewFailure.failure)}</FailureLine>
    ) : preview == null && previewFailure?.state === 'sinirli' ? (
      <StatusLine>{t('trainScreen:rateLimited')}</StatusLine>
    ) : null

  return (
    <div ref={root} className="flex flex-col gap-3" data-train-p11>
      {symbol && (
        <div className="relative">
          <TrainChart symbol={symbol} interval={interval} lines={lines} />
          <div className="absolute inset-x-0 top-3">
            <TrainToast content={toast} onDone={(id) => setToast((x) => (x?.id === id ? null : x))} />
          </div>
        </div>
      )}
      <Card info={lessonInfoId(lesson.id)} badge={badge} label={<span aria-hidden />}>
        <div className="flex flex-col gap-3">
          <CandleRow
            intervals={kip.intervals}
            selected={choice?.iv ?? kip.defaultInterval}
            open={!locked}
            onSelect={(x) => {
              setIv(x)
              setDecisionFailure(null)
            }}
          />
          {running ? (
            <P11Ticket lines={ticketLines(running, g, words)}>{g && <LiveResult visible={g} symbol={running.symbol} />}</P11Ticket>
          ) : (
            <>
              <Stepper
                label={t('p11.stopMesafesi')}
                values={kip.stop.values.map(timesAtr)}
                index={stopIdx ?? kip.stop.defaultIndex}
                onIndex={(i) => {
                  setStopIdx(i)
                  setDecisionFailure(null)
                }}
                valueClass="text-ember"
                open={!locked}
              />
              <P11PreviewRows lines={previewLines(current, preview, words.lang)} failure={failureLine} />
              {voidNo != null && <StatusLine>{t('p11.turVoid', { p1: count(voidNo) })}</StatusLine>}
            </>
          )}
          <SameFeeTable rows={sameFeeRows((running ? preview : current)?.ayniUcret, words)} />
          {decisionFailure && <FailureLine failure={decisionFailure} tone={decisionFailure === 'INVALID_DECISION' ? 'loss' : 'dim'}>{w.failure(decisionFailure)}</FailureLine>}
          <P01Key state={key} busy={player.busy} onPress={() => void start()} waitingText={t('p11.yukleniyor')} />
        </div>
      </Card>
    </div>
  )
}

// The running round's LIVE RESULT (iOS `tpSlCanliSonuc`, P11-PLAN §6 condition 2): the server's `canli` → its numbers;
// none → this client's feed tells which: live → «missed trades are being read from the record»; not live → OFFLINE + «the
// round waits». The same roles and words as P01's (shared.tsx), drawn from the same rows.
function LiveResult({ visible: g, symbol }: { visible: TpSlGorunurDurum; symbol: string }) {
  const { t } = useTranslation('train')
  const feed = useFeedStatus(symbol)
  if (g.canli) return g.canli.acik ? <LiveResultRows open={g.canli.acik} /> : null
  if (feed === 'live' || feed === 'lastTrade') return <StatusLine>{t('p11.kayitOkunuyor')}</StatusLine>
  return (
    <>
      <LiveResultRows open={null} />
      <StatusLine>{t('p11.turBekler')}</StatusLine>
    </>
  )
}

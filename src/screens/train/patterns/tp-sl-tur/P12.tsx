import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../../../i18n'
import { fetchPreview, type Campaign, type Round, type TrainFailure } from '../../../../api/train'
import type { P11OnizlemeDto, P12OnizlemeDto } from '../../../../api/train-sozlesme'
import type { ApiResult } from '../../../../api/client'
import { readPreview } from '../../../../api/train/tp-sl-tur'
import { useFeedStatus } from '../../../../store/prices'
import { playTrain } from '../../../../store/sunucu/train'
import { TrainChart, type TrainLine } from '../../chart/TrainChart'
import { intervalOf } from '../../chart/sunum'
import { Badge, Card, FailureLine, lang, lessonInfoId, useTrainWords } from '../../parts'
import { sentenceText } from '../../scorecard/TeacherLine'
import { TrainToast, type TrainToastContent } from '../../widgets/TrainToast'
import type { PatternProps } from '..'
import { freshEvent, previewWaitMs } from './P01'
import { P01Key, RoundTrail, p01Button, priceText, roundTrail } from './P01Parts'
import { p11PreviewStep } from './P11'
import { P12ClosedTicket, P12DecisionPair, P12LastRound, P12OpenTicket, P12PreviewRows, closedTicket, decisionAnswer, lastRound, lastRoundLine, openState, openTicket, pairOpen, previewLines, previewNote, previewState, type OpenState } from './P12Parts'
import { StatusLine, chartLines, count, num, p11Words, runningRound, tpSlLevels, useOnScreen, visibleOf } from './shared'
import { trainNow } from '../../../../core/clock'

// P12 `tp-sl-tur` (kip by the constants `SL_ATR` ∧ `TP_KAT` ∧ `ELLE_KAPANIS` = 1, the others' names absent; kip.ts) — the web
// twin of iOS SKKalipTpSlTur's P12 kip (I-P12a; pilot P12-T067 «Loss mirror»). The player OPENS the round with no choice (`{}`;
// stop 1 ATR, TP 2R on the server). Inside the round the one decision: CLOSE NOW (`POST /tur/:id/karar {islem:'kapat'}`; the
// server writes `kapatIstegiMs` with its own clock and fills at the first live trade after it) or HOLD (no request; the same
// look, the same lock — pilot D5-b). 409 ROUND_CLOSED is a refresh signal (no line), 409 MARKET_OFFLINE the OFFLINE state.
// NO MATH (§3.12 · KARAR 61): before a round the server's preview `GET /sefer/:id/onizleme` (5 s, on screen and in front; 429
// keeps the last answer; a lasting failure stops) brings the live price, ATR and the plan; the chart's lines are the preview's
// entry + plan TP / SL or the running round's `gorunurDurum`. The mirror and the round ledger are the scorecard's (one home).

/** The last finished tp-sl round (highest seq): VOID → its line number (closed count + 1: VOID spends no ledger row) · KAPANDI → the round. */
export function lastFinished(c: Campaign): { void: number } | { round: Round } | null {
  const done = c.rounds.filter((r) => r.pattern === 'tp-sl-tur' && r.state !== 'ACIK' && r.state !== 'BEKLIYOR').sort((a, b) => a.seq - b.seq)
  const closed = done.filter((r) => r.state === 'KAPANDI')
  const last = done.at(-1)
  if (last?.state === 'VOID') return { void: closed.length + 1 }
  const r = closed.at(-1)
  return r && r.result && r.netP1x != null ? { round: r } : null
}

/** The `t1` of the last HAND close (for «afterwards»'s duration). */
const handT1 = (c: Campaign) =>
  num([...c.rounds].filter((r) => r.pattern === 'tp-sl-tur' && r.state === 'KAPANDI' && r.result?.res === 'HAND').sort((a, b) => a.seq - b.seq).at(-1)?.result?.t1)

export function P12({ lesson, campaign, player }: PatternProps) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const words = p11Words(lang())
  const root = useRef<HTMLDivElement>(null)
  const onScreen = useOnScreen(root)
  const [preview, setPreview] = useState<P12OnizlemeDto | null>(null)
  const [previewFailure, setPreviewFailure] = useState<{ state: 'sinirli' | 'ulasilamadi' | 'kalici'; failure: TrainFailure | null } | null>(null)
  const [decisionFailure, setDecisionFailure] = useState<TrainFailure | null>(null)
  const [offlineAnswer, setOfflineAnswer] = useState(false)
  const [toast, setToast] = useState<TrainToastContent | null>(null)
  const [now, setNow] = useState(() => trainNow())

  useEffect(() => {
    setPreview(null)
    setPreviewFailure(null)
    setDecisionFailure(null)
    setOfflineAnswer(false)
    setToast(null)
  }, [campaign.id])

  const running = runningRound(campaign)
  const g = visibleOf(running)
  const open = campaign.state === 'ACIK'
  const asking = open && running == null && onScreen

  // A new live moment lifts the 409 OFFLINE state (iOS `p12CanliAni`).
  const liveAt = g?.canli?.zamanMs ?? null
  useEffect(() => setOfflineAnswer(false), [liveAt])

  // The preview loop (P01's rhythm, §3 lesson 8): every 5 s; 429 keeps the last answer; a lasting failure stops.
  useEffect(() => {
    if (!asking) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let tries = 0
    const ctl = new AbortController()
    const ask = async () => {
      const r: ApiResult<P12OnizlemeDto> = await fetchPreview(campaign.id, {}, readPreview.P12, ctl.signal)
      if (stopped) return
      // The step table is P11's (one home): its answer branch is only read for keep / failure / next.
      const o = p11PreviewStep(r as unknown as ApiResult<P11OnizlemeDto>)
      if (!o.keep) setPreview(r.ok ? r.data : null)
      setPreviewFailure(o.failure as typeof previewFailure)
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

  // HELD ticks once a second while a round runs.
  const ticking = running != null && g?.girisMs != null
  useEffect(() => {
    if (!ticking) return
    const id = setInterval(() => setNow(trainNow()), 1000)
    return () => clearInterval(id)
  }, [ticking])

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

  const key = p01Button({ campaignOpen: open, roundsDone: campaign.roundsDone, targetRounds: campaign.targetRounds, running: running != null, entryMs: g?.girisMs ?? null, preview: previewState(preview, previewFailure?.state ?? null) })
  const symbol = running?.symbol ?? (typeof lesson.constants.SEMBOL?.value === 'string' ? lesson.constants.SEMBOL.value : null)
  const big = running ? (g?.canli?.fiyat ?? null) : (preview?.canli?.fiyat ?? null)
  // Only the server's prices: a running round → its `gorunurDurum`; before → the preview's live price + plan TP / SL.
  const lines: TrainLine[] = chartLines(
    running
      ? g
        ? tpSlLevels({ faz: g.faz, giris: g.giris, tp: g.tp, sl: g.sl, birak: g.iz?.decP ?? null, flag: null, start: g.baslangic })
        : tpSlLevels({ faz: null, giris: running.fills[0] ? Number(running.fills[0].price) : null, tp: null, sl: null, birak: null, flag: null, start: null })
      : open && preview
        ? tpSlLevels({ faz: null, giris: preview.canli?.fiyat ?? null, tp: preview.plan?.tp ?? null, sl: preview.plan?.sl ?? null, birak: null, flag: null, start: null })
        : [],
    t,
  )
  const badge = open && running ? g?.kapatIstegiMs != null ? <Badge tone="amber" dot>{t('p12.yol.kapaniyor')}</Badge> : <Badge tone="up" dot>{t('durum.acik')}</Badge> : null
  const fee = num(lesson.constants.FEE?.value)
  const atrN = num(lesson.constants.ATRN?.value)
  const target = campaign.targetRounds
  const closedNets = campaign.rounds.filter((r) => r.pattern === 'tp-sl-tur' && r.state === 'KAPANDI' && r.netP1x != null).sort((a, b) => a.seq - b.seq).map((r) => r.netP1x!)
  const finished = lastFinished(campaign)
  const note = previewNote(preview)
  const sc = (campaign.scorecard ?? campaign.interimScorecard) as Record<string, unknown> | null
  const last = lastRoundLine(lastRound((sc?.sonTur as Record<string, unknown> | undefined) ?? null, handT1(campaign)), words)

  const start = async () => {
    setDecisionFailure(null)
    setDecisionFailure(await player.openRound('tp-sl-tur', {}))
  }
  const close = async (r: Round) => {
    if (player.busy) return
    const f = await player.decide(r.id, { islem: 'kapat' })
    const a = decisionAnswer(f)
    setDecisionFailure(a === 'hata' ? f : null)
    if (a === 'cevrimdisi') setOfflineAnswer(true)
  }

  return (
    <div ref={root} className="flex flex-col gap-3" data-train-p12>
      <p className={`truncate text-lg font-bold tabular-nums ${big == null ? 'text-amber-dim' : 'text-fg'}`} data-p12-price>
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
      <Card info={lessonInfoId(lesson.id)} badge={badge} label={<span aria-hidden />}>
        <div className="flex flex-col gap-3">
          {target != null && <RoundTrail trail={roundTrail(target, closedNets, running != null)} />}
          {running ? (
            <OpenRound round={running} offlineAnswer={offlineAnswer} nowMs={now} busy={player.busy} onClose={() => void close(running)}>
              {decisionFailure && <FailureLine failure={decisionFailure} tone={decisionFailure === 'INVALID_DECISION' ? 'loss' : 'dim'}>{w.failure(decisionFailure)}</FailureLine>}
              <P01Key state={key} busy={player.busy} onPress={() => {}} />
            </OpenRound>
          ) : (
            <>
              <P12PreviewRows lines={previewLines(preview, fee, atrN, words)} />
              {note === 'fiyatYok' ? <StatusLine tone="loss">{t('hata.MARKET_OFFLINE')}</StatusLine> : note === 'start' ? <StatusLine>{t('p12.baslatNotu')}</StatusLine> : preview == null && previewFailure?.failure ? <FailureLine failure={previewFailure.failure}>{w.failure(previewFailure.failure)}</FailureLine> : preview == null && previewFailure?.state === 'sinirli' ? <StatusLine>{t('trainScreen:rateLimited')}</StatusLine> : null}
              {finished && 'void' in finished && <p role="status" className="text-xs text-amber">{t('p12.turVoid', { p1: count(finished.void) })}</p>}
              {finished && 'round' in finished && <P12ClosedTicket ticket={closedTicket(finished.round.result!, finished.round.netP1x!, finished.round.fills[0] ?? null, words)} />}
              {target != null && campaign.roundsDone >= target && <StatusLine>{t('p12.defterDolu')}</StatusLine>}
              {decisionFailure && <FailureLine failure={decisionFailure} tone={decisionFailure === 'INVALID_DECISION' ? 'loss' : 'dim'}>{w.failure(decisionFailure)}</FailureLine>}
              <P01Key state={key} busy={player.busy} onPress={() => void start()} waitingText={t('p12.yukleniyor')} />
            </>
          )}
        </div>
      </Card>
      <Card label={<span aria-hidden />}>
        <P12LastRound line={last} />
      </Card>
    </div>
  )
}

// The open round (iOS p12AcikHalOkuyucu): the server's live → its state directly; none → this client's feed tells which (LIVE or LAST TRADE: the feed lives, X144 = P11 LiveResult).
function OpenRound({ round, offlineAnswer, nowMs, busy, onClose, children }: { round: Round; offlineAnswer: boolean; nowMs: number; busy: boolean; onClose: () => void; children: React.ReactNode }) {
  const g = visibleOf(round)
  const feed = useFeedStatus(round.symbol)
  const live = g?.canli != null
  const s: OpenState = openState({ closeRequestMs: g?.kapatIstegiMs ?? null, live, feedLive: !live && !offlineAnswer && (feed === 'live' || feed === 'lastTrade'), offlineAnswer })
  return (
    <>
      <P12OpenTicket ticket={openTicket(g, round.fills[0] ?? null, s, nowMs, p11Words(lang()))} />
      {children}
      <P12DecisionPair open={pairOpen(true, s, busy)} onClose={onClose} onHold={() => playTrain('action')} />
    </>
  )
}

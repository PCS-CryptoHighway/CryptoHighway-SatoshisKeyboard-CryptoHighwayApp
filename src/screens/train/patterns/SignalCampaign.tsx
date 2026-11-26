import { useEffect, useRef, useState } from 'react'
import { fmtLeverageText, fmtMultiplier, fmtNumber, fmtPercent, fmtPrice, fmtDecimalString } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../i18n'
import { fmtAgoT } from '../../../i18n/ago'
import { upper } from '../../../i18n/caps'
import type { OpenSignal, P02Preview, Round, TrainFailure } from '../../../api/train'
import { Info } from '../../../components/info/Info'
import type { InfoId } from '../../../content/info'
import { readVisible } from '../../../api/train/sinyal-seferi'
import type { P02GorunurDurum } from '../../../api/train-sozlesme'
import { playTrain, useOpenSignals } from '../../../store/sunucu/train'
import { palette } from '../../../theme/palette'
import { TrainChart, type TrainLine } from '../chart/TrainChart'
import { intervalOf } from '../chart/sunum'
import { Badge, Card, FailureLine, LEVEL_CLASS, Line, Row, fmtLeft, intervalLabel, lang, lessonInfoId, pnlOf, usdOf, useTrainWords } from '../parts'
import { Countdown } from '../LessonPlayer'
import type { PatternProps } from '.'
import { LiveResultRows } from './tp-sl-tur/P01Parts'
import { chartLines, tpSlLevels } from './tp-sl-tur/shared'
import { MiniCampaignCard, ResultSequence, TimeLeft, closedOf, dayDone, lastSignalOf, resultSequence, totalOf } from './SignalParts'

// P02 `sinyal-seferi` — "pick your risk, last 30 trades" (iOS `Kalip/SKKalipSinyal.swift`, TI-3b). The rule is fixed and
// written (20-candle breakout, 15m); the SERVER picks side and time; the player's one decision is how much of the
// balance a stop takes (% risk). Four parts: the SIGNAL strip (open offer · open trade · waiting; the ENTRY LIMIT
// countdown) · the decision card (risk chips and every number from `GET /sinyaller` › `onizleme[]`; the personal entry
// limit after ≥ MIN_N measurements, before that the measuring line; the personal time) · the miss ledger.
// No math (§3.11 · KARAR 61): stop/target price, size, net at stop and target, fee, leverage — all the server's. A chip
// is drawn only when the server previewed it (no free slider). Nulls (Server e77dfac5): unreadable lesson constants →
// `risk` and `olcum.gereken` null → no chips, no measuring line; `kisiselSure` null → no line. No made-up zero.
// The round is not opened here: P02's offer is set up by the server; the entry is `POST /tur/:id/karar`.
// "Seen" contract (sinyal.service.ts (2)): `GET /sinyaller` stamps the offer seen, so it is asked only while this view
// is on screen and the tab in front (store `useOpenSignals`).
// W-9 (iOS SKKalipSinyal + SKP02Parcalari, R3 I6 · Brif 548): the chart on top (the lesson's IV; the offer's channel top/dip
// data dashed, the open trade's entry · TP · SL from the one level table, prices only from `gorunurDurum.giris`) — its symbol
// falls back to the lesson's SYM so it is not rebuilt as offers come and go (544 K2) · the mini campaign card (balance ·
// change · 40 px curve) · LAST RESULTS on the decision card · waiting: «Day done n/n» (the server's `bugun`) or the next
// close + «Last signal: MISSED …» · the open trade: TIME LEFT (`bitisMs`) · SL · TP · RISK · entry · LIVE RESULT. The
// decision's answer line sits on the signal card (Blok 535-a role 5: the offer card can drop after a 409).
export function SignalCampaign({ lesson, campaign, player }: PatternProps) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const { signals, failure, readAt, reload } = useOpenSignals(campaign.nextRoundAt)
  const offer = signals?.find((s) => s.signal.lessonId === lesson.id) ?? null
  const openTrade = [...campaign.rounds].reverse().find((r) => r.pattern === 'sinyal-seferi' && r.state === 'ACIK') ?? null
  const misses = campaign.rounds.filter((r) => r.pattern === 'sinyal-seferi' && (r.state === 'KACIRILDI_GECERLI' || r.state === 'KACIRILDI_HATA')).reverse()
  const info = lessonInfoId(lesson.id)
  const [refusal, setRefusal] = useState<TrainFailure | null>(null)
  const visible = openTrade ? readVisible(openTrade.visible) : null
  const sym = lesson.constants.SYM?.value
  const chartSymbol = offer?.signal.symbol ?? openTrade?.symbol ?? (typeof sym === 'string' ? sym : null)
  const iv = lesson.constants.IV?.value
  const rule = offer?.signal.rule ?? null
  const lines = signalLines(rule, visible, t)

  // A new miss while on screen: the soft dismiss (not the player's error).
  const missCount = useRef(misses.length)
  useEffect(() => {
    if (misses.length > missCount.current) playTrain('dismiss')
    missCount.current = misses.length
  }, [misses.length])

  const badge =
    campaign.state === 'BITTI' ? <Badge>{t('durum.bitti')}</Badge>
    : campaign.state === 'IFLAS' ? <Badge tone="loss">{t('durum.iflas')}</Badge>
    : campaign.state === 'VOID' ? <Badge>{t('durum.void')}</Badge>
    : openTrade ? <Badge tone="up" dot>{t('durum.acik')}</Badge>
    : offer ? <Badge tone="amber" dot>{t('durum.bekliyor')}</Badge>
    : null

  return (
    <div className="flex flex-col gap-3" data-train-p02>
      {chartSymbol && <TrainChart symbol={chartSymbol} interval={intervalOf(typeof iv === 'string' ? iv : null)} lines={lines} />}
      <Card label={t('trainScreen:signal')} info={info} badge={badge}>
        <div className="flex flex-col gap-2">
          {offer ? (
            <OfferStrip offer={offer} readAt={readAt} />
          ) : openTrade ? (
            <OpenTradeStrip round={openTrade} />
          ) : failure ? (
            <FailureLine failure={failure}>{w.failure(failure)}</FailureLine>
          ) : signals == null ? (
            <Line>{t('account:server.asking')}</Line>
          ) : campaign.state === 'ACIK' ? (
            <Waiting campaign={campaign} />
          ) : null}
          {refusal && <FailureLine failure={refusal} tone={refusal === 'INVALID_DECISION' ? 'loss' : 'dim'}>{w.failure(refusal)}</FailureLine>}
          {misses.length > 0 && (
            <>
              <div className="h-px bg-line" />
              <MissLedger misses={misses} />
            </>
          )}
        </div>
      </Card>
      <MiniCampaignCard campaign={campaign} total={totalOf(lesson)} />
      {offer && <DecisionCard offer={offer} info={info} results={resultSequence(closedOf(campaign.rounds))} open={campaign.state === 'ACIK'} busy={player.busy} decide={player.decide} reload={reload} refusal={setRefusal} />}
    </div>
  )
}

const CHANNEL = [
  ['kanalTepe', 'p02.kural.kanalTepe'],
  ['kanalDip', 'p02.kural.kanalDip'],
] as const

// R3-PLAN (b)/(f) · Blok 544 · R3 I6: the offer's channel top/dip data dashed (only the numbers in the server's `kural`; one
// missing is not drawn) + the open trade's entry · TP · SL from the one level table (prices only from `gorunurDurum.giris`).
export const signalLines = (rule: Record<string, unknown> | null, visible: P02GorunurDurum | null, t: (k: string) => string): TrainLine[] => [
  ...CHANNEL.flatMap(([field, key]) => (rule && typeof rule[field] === 'number' ? [{ id: `train.p02.${field}`, price: rule[field] as number, color: palette.data, style: 'dashed' as const, title: t(key) }] : [])),
  ...(visible?.giris ? chartLines(tpSlLevels({ faz: null, giris: visible.giris.fiyat, tp: visible.giris.tp, sl: visible.giris.sl, birak: null, flag: null, start: null }), t) : []),
]

// No offer, no trade (pilot P02:600 · :609-610): the day's limit reached → «Day done · n/n» (the server's open scorecard
// `bugun`); otherwise WAITING + the next close (the server's candle calendar) + the last event if it was a miss (error loss ·
// valid dim, the miss ledger's words).
export function Waiting({ campaign }: { campaign: PatternProps['campaign'] }) {
  const { t } = useTranslation('train')
  const done = dayDone(campaign.interimScorecard, lang())
  if (done) {
    return (
      <div className="flex items-center gap-2" data-p02-day-done>
        <Badge>{upper(t('p02.gunTamam', { p1: done }))}</Badge>
      </div>
    )
  }
  const last = lastSignalOf(campaign.rounds)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <Badge>{t('durum.bekliyor')}</Badge>
        <span className="flex-1" />
        {campaign.nextRoundAt && <Countdown until={campaign.nextRoundAt} className="text-xs text-amber-dim" />}
      </div>
      {last && (
        <p className={`truncate text-xs ${last === 'error' ? 'text-ember' : 'text-amber-dim'}`} data-p02-last-signal={last}>
          {t('p02.sonSinyal', { p1: last === 'error' ? t('durum.kacirildiHata') : t('durum.kacirildiGecerli') })}
        </p>
      )}
    </div>
  )
}

const side = (r: Round): 'LONG' | 'SHORT' | null => (r.decision.yon === 'LONG' || r.decision.yon === 'SHORT' ? r.decision.yon : null)

function SideBadge({ s }: { s: 'LONG' | 'SHORT' }) {
  const { t } = useTranslation('trainScreen')
  return <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${s === 'LONG' ? 'bg-data' : 'bg-ember'}`}>{s === 'LONG' ? t('long') : t('short')}</span>
}

// The open offer: side · symbol · ENTRY LIMIT countdown (from `kalanMs`, the server's clock) · live price · the rule.
function OfferStrip({ offer, readAt }: { offer: OpenSignal; readAt: number }) {
  const { t } = useTranslation('train')
  const end = new Date(readAt + offer.remainingMs).toISOString()
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <SideBadge s={offer.signal.side} />
        <span className="text-xs text-amber">{offer.signal.symbol}</span>
        <span className="flex-1" />
        <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p02.kesme')}</span>
        <Countdown until={end} className="text-lg font-bold" />
      </div>
      {offer.live ? <Row label={offer.signal.symbol} value={fmtPrice(offer.live.price, lang())} /> : <Line tone="loss">{t('hata.MARKET_OFFLINE')}</Line>}
      <RuleLines rule={offer.signal.rule} />
    </div>
  )
}

const RULE_INPUTS = [
  ['kanalTepe', 'p02.kural.kanalTepe'],
  ['kanalDip', 'p02.kural.kanalDip'],
  ['seviye', 'p02.kural.seviye'],
  ['kapanis', 'p02.kural.kapanis'],
] as const

// The rule in the open (KARAR 5): the inputs that made the signal, from the server's `kural`. A missing input is not drawn.
function RuleLines({ rule }: { rule: Record<string, unknown> }) {
  const { t } = useTranslation('train')
  const n = typeof rule.n === 'number' ? rule.n : null
  if (n == null) return null
  const l = lang()
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p02.kural', { p1: fmtNumber(n, l) })}</p>
      {RULE_INPUTS.map(([field, key]) => (typeof rule[field] === 'number' ? <Row key={field} label={t(key)} value={fmtPrice(rule[field] as number, l)} /> : null))}
      {typeof rule.atr === 'number' && typeof rule.atrN === 'number' && <Row label={t('p02.kural.atr', { p1: fmtNumber(rule.atrN, l) })} value={fmtPrice(rule.atr, l)} />}
    </div>
  )
}

// The open trade (Blok 534-c): `gorunurDurum.giris` stop · target · risk + the TIME LEFT to its end (`bitisMs`, the client
// adds no time) · the entry fill (price · size · fee) from the server's ledger · the LIVE RESULT from the last fresh price
// (none → OFFLINE). Colours: the one level table (SL loss · TP gold · ENTRY data).
export function OpenTradeStrip({ round }: { round: Round }) {
  const { t } = useTranslation('train')
  const s = side(round)
  const g = readVisible(round.visible)
  const entry = round.fills[0]
  const price = entry ? Number(entry.price) : NaN
  const l = lang()
  return (
    <div className="flex flex-col gap-1.5" data-p02-open>
      <div className="flex items-center gap-2">
        {s && <SideBadge s={s} />}
        <span className="text-xs text-amber">{round.symbol}</span>
        <span className="flex-1" />
        {g?.giris && <TimeLeft endMs={g.giris.bitisMs} />}
      </div>
      {g?.giris && (
        <>
          <Row label={t('trainScreen:sl')} value={fmtPrice(g.giris.sl, l)} valueClass={LEVEL_CLASS.sl} />
          <Row label={t('trainScreen:tp')} value={fmtPrice(g.giris.tp, l)} valueClass={LEVEL_CLASS.tp} />
          <Row label={t('p02.risk')} value={`${pct(g.giris.riskYuzde)} · ${usdOf(g.giris.riskP1x)}`} />
        </>
      )}
      {entry && (
        <>
          <Row label={t('trainScreen:entry')} value={Number.isFinite(price) ? fmtPrice(price, l) : entry.price} valueClass="text-data" />
          <Row label={upper(t('trainScreen:size'))} value={fmtDecimalString(entry.amount, l)} />
          <Row label={t('etiket.ucret', { p1: usdOf(entry.feeP1x) })} />
        </>
      )}
      {g?.giris && <LiveResultRows open={g.canli?.acik ? { ...g.canli.acik, R: null } : null} />}
    </div>
  )
}

// Misses, newest first (KARAR 14 a: missed while away does not count as an error).
function MissLedger({ misses }: { misses: Round[] }) {
  const { t } = useTranslation('train')
  return (
    <ul className="flex flex-col gap-1.5">
      {misses.map((r) => {
        const s = side(r)
        const at = Date.parse(r.closedAt ?? r.createdAt)
        return (
          <li key={r.id} className="flex items-center gap-2 text-xs">
            {r.state === 'KACIRILDI_HATA' ? <Badge tone="loss">{t('durum.kacirildiHata')}</Badge> : <Badge>{t('durum.kacirildiGecerli')}</Badge>}
            {s && <span className="text-amber-dim">{s === 'LONG' ? t('trainScreen:long') : t('trainScreen:short')}</span>}
            <span className="flex-1" />
            {/* Device clock on purpose (issue 507): iOS SKKalipSinyal:405 `SKPiyasaBicim.once(Date()…)`; an «ago» label, no game decision. */}
            {Number.isFinite(at) && <span className="tabular-nums text-amber-dim">{fmtAgoT(Date.now() - at)}</span>}
          </li>
        )
      })}
    </ul>
  )
}

// Risk percent: EN 2% · TR %2 (KARAR 52), trailing zeros dropped.
const pct = (r: number) => fmtPercent(r, lang(), { min: 0, max: 1 })

function DecisionCard({ offer, info, results, open, busy, decide, reload, refusal: setRefusal }: { offer: OpenSignal; info: InfoId | undefined; results: boolean[]; open: boolean; busy: boolean; decide: (roundId: string, d: Record<string, unknown>) => Promise<TrainFailure | null>; reload: () => Promise<void>; refusal: (f: TrainFailure | null) => void }) {
  const { t } = useTranslation('train')
  const [risk, setRisk] = useState<number | null>(null)
  const [cutoff, setCutoff] = useState<string | null>(null)
  // The drawn chip is a previewed risk; unpicked → the player's last risk; else the first preview.
  const target = risk ?? offer.risk?.last ?? null
  const chosen: P02Preview | null = offer.previews ? (offer.previews.find((p) => p.riskPct === target) ?? offer.previews[0] ?? null) : null
  const chips = offer.previews?.map((p) => p.riskPct) ?? offer.risk?.chips ?? []
  const pickedCutoff = cutoff ?? offer.cutoff
  const long = offer.signal.side === 'LONG'
  const canEnter = chosen != null && offer.live != null && !busy && open
  const l = lang()

  const enter = async () => {
    if (!chosen || busy) return
    const decision: Record<string, unknown> = { riskYuzde: chosen.riskPct }
    if (cutoff && cutoff !== offer.cutoff) decision.kesme = cutoff
    const f = await decide(offer.round.id, decision)
    setRefusal(f)
    if (!f) {
      playTrain('open')
      setCutoff(null)
    }
    await reload()
  }

  return (
    <Card>
      <div className="flex flex-col gap-3" data-train-p02-decision>
        {/* R3 I6 · pilot k3 (:650): the last 5 closed trades' signs, in view at the moment of the decision. */}
        <ResultSequence results={results} />
        <Row label={<span className="inline-flex items-center gap-1">{t('p02.risk')} {info && <Info id={info} />}</span>} value={chosen ? usdOf(chosen.riskP1x) : null} />
        <div className="flex gap-1.5">
          {chips.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={chosen?.riskPct === r}
              disabled={offer.previews == null || busy}
              onClick={() => {
                setRisk(r)
                setRefusal(null)
              }}
              className={`min-h-9 flex-1 rounded-md border text-xs tabular-nums ${chosen?.riskPct === r ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'} disabled:opacity-50`}
            >
              {pct(r)}
            </button>
          ))}
        </div>
        {chosen ? (
          <div className="flex flex-col gap-1">
            <Row label={t('trainScreen:sl')} value={`${fmtPrice(chosen.sl, l)} · ${pnlOf(chosen.stopNetP1x)}`} valueClass={LEVEL_CLASS.sl} />
            <Row label={t('trainScreen:tp')} value={`${fmtPrice(chosen.tp, l)} · ${pnlOf(chosen.targetNetP1x)}`} valueClass={LEVEL_CLASS.tp} />
            <Row label={t('etiket.ucret', { p1: usdOf(chosen.stopFeeP1x) })} />
            <Row label={upper(t('trainScreen:size'))} value={`${fmtNumber(chosen.amount, l, { min: 0, max: 5 })} · ${fmtLeverageText(chosen.leverage, l)}`} />
          </div>
        ) : (
          <Line tone="loss">{t('hata.MARKET_OFFLINE')}</Line>
        )}
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p02.kesme')}</span>
            <span className="flex-1" />
            {offer.cutoffOptions.length === 0 ? (
              offer.cutoff === 'close' && <Badge>{t('p02.kesme.kapanis')}</Badge>
            ) : (
              <>
                {offer.cutoffOptions.map((k) => (
                  <CutoffChip key={k.cutoff} on={pickedCutoff === k.cutoff} disabled={busy} pick={() => (setCutoff(k.cutoff), setRefusal(null))}>
                    {fmtMultiplier(k.multiplier, l, { min: 0, max: 1 })} · {intervalLabel(`${k.minutes}m`)}
                  </CutoffChip>
                ))}
                <CutoffChip on={pickedCutoff === 'close'} disabled={busy} pick={() => (setCutoff('close'), setRefusal(null))}>
                  {t('p02.kesme.kapanis')}
                </CutoffChip>
              </>
            )}
          </div>
          {offer.cutoffOptions.length === 0 && offer.measure.needed != null && (
            <Line>{t('p02.olcum', { count: offer.measure.needed, p1: fmtNumber(offer.measure.needed, l), p2: fmtNumber(offer.measure.n, l), p3: fmtNumber(offer.measure.needed, l) })}</Line>
          )}
        </div>
        {offer.personalTime && (
          <div className="flex flex-col gap-1">
            <p className="text-[10px] tracking-[0.15em] text-amber-dim">{t('etiket.kisiselSure')}</p>
            <Row label={t('etiket.ortalama')} value={fmtLeft(offer.personalTime.meanMs)} />
            <Row label={t('etiket.medyan')} value={fmtLeft(offer.personalTime.medianMs)} />
            <Line>{t('etiket.olcum', { p1: fmtNumber(offer.personalTime.measured, l) })}</Line>
          </div>
        )}
        <button
          type="button"
          disabled={!canEnter}
          onClick={() => void enter()}
          className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md border text-xs font-bold tracking-[0.2em] disabled:opacity-50 ${long ? 'border-data bg-data/10 text-data' : 'border-ember bg-ember/10 text-ember'}`}
        >
          <span aria-hidden>{long ? '↑' : '↓'}</span>
          {long ? t('trainScreen:openLong') : t('trainScreen:openShort')}
        </button>
      </div>
    </Card>
  )
}

function CutoffChip({ on, disabled, pick, children }: { on: boolean; disabled: boolean; pick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={pick} className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-bold tabular-nums tracking-[0.1em] ${on ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'}`}>
      {children}
    </button>
  )
}

import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { fmtPercent, fmtPrice, fmtDecimalString, fmtInt } from '@ch/sk-core/core/format'
import { AppBar } from '../../components/layout/AppBar'
import { useTranslation } from '../../i18n'
import type { Campaign, Fill, LessonDetail, Round, TrainFailure } from '../../api/train'
import { currentRound, lastClosedRound, useLessonPlayer, type Player } from '../../store/sunucu/train'
import { ServerLine } from '../forge/ServerLine'
import { Badge, Card, EducationLine, FailureLine, Line, Row, campaignTone, fmtLeft, intervalLabel, lang, lessonInfoId, pnlClass, pnlOf, roundTone, usdOf, useTrainWords, playablePattern } from './parts'
import { PatternSlot } from './patterns'

// TRAIN · the lesson player — the web twin of iOS `SKDersOynatici` (TI-2). The shell draws four parts and does not
// know the pattern: 1 the lesson card (title · ⓘ · kind · promise · length · how it works) · 2 the round strip
// (counter · state · countdown · one line) · 3 the decision slot (the pattern's own view) · 4 scorecard + ledger.
// The server decides: START opens a campaign (idempotent — a running one comes back); a round opening carries an
// Idempotency-Key kept across a lost request; OFFLINE (409 MARKET_OFFLINE) opens no new round, the open one runs on.
export function LessonPlayer({ id }: { id: string }) {
  const { t } = useTranslation('train')
  const p = useLessonPlayer(id)
  const lesson = p.lesson?.data ?? null
  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4">
        <Link to="/train/lessons" className="text-[10px] tracking-[0.15em] text-amber-dim hover:text-amber">
          ‹ {t('bolum.dersler')}
        </Link>
        {lesson ? (
          <>
            <LessonHead lesson={lesson} />
            {p.campaign ? <CampaignPart lesson={lesson} player={p} campaign={p.campaign} /> : <Start lesson={lesson} player={p} />}
          </>
        ) : (
          <Card label={t('bolum.dersler')} info="train.lesson">
            {p.lesson?.failure?.reason === 'closed' && p.lesson.failure.code ? <Line>{t('kok.kapali')}</Line> : <ServerLine failure={p.lesson?.failure} />}
          </Card>
        )}
        <EducationLine />
      </main>
    </div>
  )
}

function LessonHead({ lesson }: { lesson: LessonDetail }) {
  const w = useTrainWords()
  const length = w.length(lesson.length)
  return (
    <Card label={<span className="text-amber">{lesson.title}</span>} info={lessonInfoId(lesson.id)} badge={<Badge tone="amber">{w.kind(lesson.kind)}</Badge>}>
      <div className="flex flex-col gap-1">
        <p className="truncate text-xs text-amber">{lesson.promise}</p>
        {length && <p className="truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{length}</p>}
        {lesson.howItWorks.map((line, i) => (
          <p key={i} className="truncate text-xs text-amber-dim">
            › {line}
          </p>
        ))}
      </div>
    </Card>
  )
}

function failureTone(f: TrainFailure | null) {
  return f === 'INVALID_DECISION' ? 'loss' : 'dim'
}

function Start({ lesson, player }: { lesson: LessonDetail; player: Player }) {
  const w = useTrainWords()
  const locked = lesson.playerState === 'kilitli'
  const playable = playablePattern(lesson.pattern)
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={locked || player.busy || !playable}
        onClick={() => void player.start()}
        className="flex min-h-11 items-center justify-center rounded-md border border-amber bg-amber/10 text-xs font-bold tracking-[0.2em] text-amber enabled:hover:bg-amber/20 disabled:border-line disabled:bg-transparent disabled:text-amber-dim"
      >
        {playable ? w.t('eylem.basla') : w.t('trainScreen:kart.oynanmiyor')}
      </button>
      {locked && <Line>{lesson.condition ?? w.t('hata.LESSON_LOCKED')}</Line>}
      {player.failure && <FailureLine failure={player.failure} tone={failureTone(player.failure)}>{w.failure(player.failure, player.lockedCondition)}</FailureLine>}
    </div>
  )
}

function CampaignPart({ lesson, player, campaign }: { lesson: LessonDetail; player: Player; campaign: Campaign }) {
  const w = useTrainWords()
  const closed = lastClosedRound(campaign)
  return (
    <>
      <Card dense>
        <RoundStrip campaign={campaign} round={currentRound(campaign)} failure={player.failure} onDue={() => void player.refresh()} />
      </Card>
      {campaign.state === 'ACIK' && <PatternSlot lesson={lesson} campaign={campaign} player={player} />}
      {(campaign.state !== 'ACIK' || closed) && <Scorecard campaign={campaign} round={closed} />}
      {campaign.state !== 'ACIK' && (
        <button
          type="button"
          disabled={player.busy || !playablePattern(lesson.pattern)}
          onClick={() => void player.start()}
          className="flex min-h-11 items-center justify-center rounded-md border border-amber bg-amber/10 text-xs font-bold tracking-[0.2em] text-amber enabled:hover:bg-amber/20 disabled:opacity-60"
        >
          {playablePattern(lesson.pattern) ? w.t('eylem.yeniSefer') : w.t('trainScreen:kart.oynanmiyor')}
        </button>
      )}
      <Ledger rounds={campaign.rounds} />
    </>
  )
}

// The round strip (iOS SKTurDurumu): ROUND n / target · symbol · interval · countdown · badge · one line.
function RoundStrip({ campaign, round, failure, onDue }: { campaign: Campaign; round: Round | null; failure: TrainFailure | null; onDue: () => void }) {
  const w = useTrainWords()
  const n = round?.seq ?? campaign.roundsDone
  const counter = campaign.targetRounds != null ? w.t('durum.turSayaci', { p1: n, p2: campaign.targetRounds }) : `${w.t('etiket.tur')} ${n}`
  const ended = campaign.state !== 'ACIK'
  const badge = ended || !round ? w.campaign(campaign.state) : w.round(round.state)
  const tone = ended || !round ? campaignTone(campaign.state) : roundTone(round.state)
  const reason = failure ? w.failure(failure) : round?.state === 'VOID' || campaign.state === 'VOID' ? w.t('durum.void') : null
  return (
    <div className="flex flex-col gap-1" data-train-strip>
      <div className="flex items-center gap-2">
        <span className="truncate text-xs tabular-nums text-amber">{counter}</span>
        {round && (
          <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">
            {round.symbol} · {intervalLabel(round.interval)}
          </span>
        )}
        <span className="flex-1" />
        {!ended && campaign.nextRoundAt && <Countdown until={campaign.nextRoundAt} onDue={onDue} />}
        <Badge tone={tone}>{badge}</Badge>
      </div>
      {reason && <Line tone={failureTone(failure)}>{reason}</Line>}
    </div>
  )
}

// The clock ticks only in this line; at zero the player asks the server once.
export function Countdown({ until, onDue, className = 'text-xs' }: { until: string; onDue?: () => void; className?: string }) {
  const end = Date.parse(until)
  const [now, setNow] = useState(() => Date.now())
  const left = end - now
  useEffect(() => {
    if (!Number.isFinite(end)) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [end])
  const due = left <= 0
  useEffect(() => {
    if (due) onDue?.()
  }, [due])
  if (!Number.isFinite(end)) return null
  return <span className={`shrink-0 tabular-nums ${left > 0 ? 'text-amber' : 'text-amber-dim'} ${className}`}>{fmtLeft(left)}</span>
}

// The scorecard (iOS SKKarne): the last closed round gross → fee → (funding) → net, then the campaign line.
function Scorecard({ campaign, round }: { campaign: Campaign; round: Round | null }) {
  const { t } = useTranslation('train')
  const gross = typeof round?.result?.brutP1x === 'number' ? round.result.brutP1x : null
  const funding = round?.result?.funding as { netP1x?: unknown } | undefined
  const fundingNet = typeof funding?.netP1x === 'number' ? funding.netP1x : null
  // KARAR 39: a campaign started at 0 shows its NET RESULT, no balance.
  const fromZero = campaign.startP1x === 0
  const points = typeof campaign.scorecard?.puan === 'number' ? campaign.scorecard.puan : null
  return (
    <Card label={t('etiket.karne')} info="train.lesson" badge={<Badge>{t('account:game.usd')}</Badge>}>
      <div className="flex flex-col gap-1.5" data-train-scorecard>
        {round && round.netP1x != null && (
          <>
            {gross != null && <Row label={t('etiket.brut')} value={pnlOf(gross)} valueClass={pnlClass(gross)} />}
            <Row label={t('etiket.ucret', { p1: usdOf(round.feeP1x) })} />
            {fundingNet != null && <Row label={t('etiket.funding')} value={pnlOf(fundingNet)} valueClass={pnlClass(fundingNet)} />}
            <Row label={t('etiket.net')} value={pnlOf(round.netP1x)} valueClass={pnlClass(round.netP1x)} big />
            <div className="h-px bg-line" />
          </>
        )}
        <Row
          label={fromZero ? `${t('etiket.sefer')} · ${t('etiket.net')}` : t('etiket.sefer')}
          value={fromZero ? pnlOf(campaign.balanceP1x) : usdOf(campaign.balanceP1x)}
          valueClass={fromZero ? pnlClass(campaign.balanceP1x) : 'text-amber'}
          big
        />
        {points != null && <Row label={t('etiket.karne')} value={fmtInt(Math.round(points), lang())} />}
        {campaign.reward?.gold != null && <Row label="" value={`+${fmtInt(campaign.reward.gold, lang())} ${t('ors:tarif.gold')}`} valueClass="text-amber" />}
      </div>
    </Card>
  )
}

// The ledger (iOS SKDefter): every round, newest first, with its fills and funding lines.
function Ledger({ rounds }: { rounds: Round[] }) {
  const w = useTrainWords()
  const sorted = [...rounds].sort((a, b) => b.seq - a.seq)
  return (
    <Card label={w.t('etiket.defter')} info="train.lesson">
      {sorted.length === 0 ? (
        <Line>{w.t('trainScreen:ledgerEmpty')}</Line>
      ) : (
        <ol className="flex flex-col divide-y divide-line" data-train-ledger>
          {sorted.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
              <div className="flex items-center gap-2">
                <span className="text-xs tabular-nums text-amber">
                  {w.t('etiket.tur')} {r.seq}
                </span>
                <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">
                  {r.symbol} · {intervalLabel(r.interval)}
                </span>
                <span className="flex-1" />
                {r.netP1x != null && <span className={`text-xs tabular-nums ${pnlClass(r.netP1x)}`}>{pnlOf(r.netP1x)}</span>}
                <Badge tone={roundTone(r.state)}>{w.round(r.state)}</Badge>
              </div>
              {r.fills.map((f, i) => (
                <FillLine key={i} fill={f} />
              ))}
              {fundingLines(r).map((f, i) => (
                <FundingLine key={`f${i}`} line={f} />
              ))}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

// Fill: BUY · $81,108.11 × 0.0123 · FEE · $0.10. The amount string never passes through a float.
function FillLine({ fill }: { fill: Fill }) {
  const { t } = useTranslation('train')
  const price = Number(fill.price)
  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span className={fill.side === 'BUY' ? 'text-data' : 'text-ember'}>{fill.side === 'BUY' ? t('trainScreen:buy') : t('trainScreen:sell')}</span>
      <span className="truncate tabular-nums text-amber">
        {Number.isFinite(price) ? fmtPrice(price, lang()) : fill.price} × {fmtDecimalString(fill.amount, lang())}
      </span>
      <span className="flex-1" />
      <span className="shrink-0 text-[10px] tabular-nums tracking-[0.1em] text-amber-dim">{t('etiket.ucret', { p1: usdOf(fill.feeP1x) })}</span>
    </div>
  )
}

type FundingRow = { anMs?: unknown; oran?: unknown; tutarP1x?: unknown }
const fundingLines = (r: Round): FundingRow[] => {
  const rows = (r.result?.funding as { satirlar?: unknown } | undefined)?.satirlar
  return Array.isArray(rows) ? rows.filter((x): x is FundingRow => !!x && typeof x === 'object') : []
}

// P08 funding: not a fee, not a fill (KARAR 41).
function FundingLine({ line }: { line: FundingRow }) {
  const { t } = useTranslation('train')
  const at = typeof line.anMs === 'number' ? new Date(line.anMs).toISOString().slice(11, 16) + ' UTC' : null
  const rate = typeof line.oran === 'number' ? fmtPercent(line.oran * 100, lang(), { min: 0, max: 4 }) : null
  const amount = typeof line.tutarP1x === 'number' ? line.tutarP1x : null
  return (
    <div className="flex items-center gap-1.5 text-[10px] tracking-[0.1em] text-amber-dim">
      <span>{t('etiket.funding')}</span>
      {at && <span className="tabular-nums">{at}</span>}
      {rate && <span className="tabular-nums">{rate}</span>}
      <span className="flex-1" />
      {amount != null && <span className={`text-xs tabular-nums ${pnlClass(amount)}`}>{pnlOf(amount)}</span>}
    </div>
  )
}

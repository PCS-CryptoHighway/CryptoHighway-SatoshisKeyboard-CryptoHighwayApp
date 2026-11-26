import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { FeedStatus } from '../../sim/prices'
import { AppBar } from '../../components/layout/AppBar'
import { StatusBadge, SymbolStatusBadge } from '../../components/layout/StatusBadge'
import { useWatchSymbols } from '../../store/prices'
import { useTranslation } from '../../i18n'
import type { Campaign, LessonDetail, Round, TrainFailure } from '../../api/train'
import { currentRound, lastClosedRound, useLessonPlayer, type Player } from '../../store/sunucu/train'
import { ServerLine } from '../forge/ServerLine'
import { Badge, Card, EducationLine, FailureLine, Line, campaignTone, fmtLeft, intervalLabel, lessonInfoId, roundTone, turSirasi, useTrainWords, playableLesson, PatternBadgeContext } from './parts'
import { Ledger } from './ledger/Ledger'
import { ledgerShown } from './ledger/sunum'
import { Scorecard } from './scorecard/Scorecard'
import { PatternSlot } from './patterns'
import { hasRead } from './patterns/regime/karne'
import { badgeCoin, readVisible as readBinary, stripCount, stripPair, pairText } from './patterns/BinaryParts'
import { hasGuess } from './patterns/binary/karne'
import { trainNow } from '../../core/clock'

// TRAIN · the lesson player — the web twin of iOS `SKDersOynatici` (TI-2). The shell draws four parts and does not
// know the pattern: 1 the lesson card (title · ⓘ · kind · promise · length · how it works) · 2 the round strip
// (counter · state · countdown · one line) · 3 the decision slot (the pattern's own view) · 4 scorecard + ledger.
// The server decides: START opens a campaign (idempotent — a running one comes back); a round opening carries an
// Idempotency-Key kept across a lost request; OFFLINE (409 MARKET_OFFLINE) opens no new round, the open one runs on.
export function LessonPlayer({ id }: { id: string }) {
  const { t } = useTranslation('train')
  const p = useLessonPlayer(id)
  const lesson = p.lesson?.data ?? null
  // X252: the pattern's on-screen number state (null → the feed's).
  const [patternBadge, setPatternBadge] = useState<FeedStatus | null>(null)
  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4">
        <Link to="/train/lessons" className="text-[10px] tracking-[0.15em] text-amber-dim hover:text-amber">
          ‹ {t('bolum.dersler')}
        </Link>
        {lesson ? (
          <>
            <LiveHead symbol={liveSymbol(p.campaign ? currentRound(p.campaign) : null, lesson)} status={patternBadge} />
            <LessonHead lesson={lesson} />
            <PatternBadgeContext.Provider value={setPatternBadge}>
              {p.campaign ? <CampaignPart lesson={lesson} player={p} campaign={p.campaign} /> : <Start lesson={lesson} player={p} />}
            </PatternBadgeContext.Provider>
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

// iOS SKDersOynatici `canliSembol` (P10 KUYRUK K14): the live badge follows the running round's symbol; in a P10 `ikili`
// round the round's symbol is the server's placeholder (BTCUSDT) → the played pair's FIRST leg (`badgeCoin`, the strip pair's
// one source); no pair → the lesson's SEMBOL / SYM constant → BTC. A choice, not math. The feed key is the USDT pair.
export function liveSymbol(round: Pick<Round, 'pattern' | 'symbol' | 'visible'> | null, lesson: Pick<LessonDetail, 'constants'> | null): string {
  const usdt = (s: string) => (s.endsWith('USDT') ? s : `${s}USDT`)
  if (round && round.pattern === 'ikili') {
    const a = badgeCoin(readBinary(round.visible))
    if (a) return usdt(a)
  } else if (round) return usdt(round.symbol)
  for (const k of ['SEMBOL', 'SYM']) {
    const v = lesson?.constants[k]?.value
    if (typeof v === 'string' && v !== '') return usdt(v)
  }
  return 'BTCUSDT'
}

// iOS SKOynaticiCanliBasligi: the feed's live badge for the player's symbol, on top of the player.
// X252 (KARAR 97 Ek 1): the pattern's state of the number on screen comes first; none → the feed's state for the symbol.
export function LiveHead({ symbol, status = null }: { symbol: string; status?: FeedStatus | null }) {
  useWatchSymbols([symbol])
  return (
    <div className="flex items-center gap-1.5" data-train-live={symbol} data-train-live-from={status ? 'pattern' : 'feed'}>
      {status ? <StatusBadge status={status} /> : <SymbolStatusBadge symbol={symbol} />}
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
  const playable = playableLesson(lesson)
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
        <RoundStrip campaign={campaign} round={currentRound(campaign)} roundSize={roundSizeOf(lesson)} failure={player.failure} onDue={() => void player.refresh()} />
      </Card>
      {campaign.state === 'ACIK' && <PatternSlot lesson={lesson} campaign={campaign} player={player} />}
      {/* P09 · P17 / P10 (iOS SKDersOynatici Z1 · I-P10b · I-P17b): while the campaign runs, the scorecard only once a read (the server's tur.okunan) / a guess exists. */}
      {(campaign.state !== 'ACIK' || closed || (campaign.interimScorecard && ((lesson.pattern !== 'rejim' && lesson.pattern !== 'kabul-ret') || hasRead(campaign.interimScorecard)) && (lesson.pattern !== 'ikili' || hasGuess(campaign.interimScorecard)))) && <Scorecard lesson={lesson} campaign={campaign} round={closed} />}
      {campaign.state !== 'ACIK' && (
        <button
          type="button"
          disabled={player.busy || !playableLesson(lesson)}
          onClick={() => void player.start()}
          className="flex min-h-11 items-center justify-center rounded-md border border-amber bg-amber/10 text-xs font-bold tracking-[0.2em] text-amber enabled:hover:bg-amber/20 disabled:opacity-60"
        >
          {playableLesson(lesson) ? w.t('eylem.yeniSefer') : w.t('trainScreen:kart.oynanmiyor')}
        </button>
      )}
      {ledgerShown(lesson.pattern) && <Ledger rounds={campaign.rounds} constants={lesson.constants} />}
    </>
  )
}

/** The lesson's `ROUND` constant (P10: measured guesses per round; only the ikili strip reads it, «0 / ROUND» before a round). */
const roundSizeOf = (lesson: LessonDetail): number | null => {
  const v = lesson.constants.ROUND?.value
  return typeof v === 'number' && Number.isInteger(v) ? v : null
}

/** iOS SKTurDurumu `turEtiketi` + `sayac` for a P10 `ikili` campaign (TF 2015 T1 · P10 KUYRUK K2): the strip's counter is the
 *  counter card's (`stripCount`: the server's `sayac.olculen / boyu`; no round → 0 / ROUND; unreadable → «—»), its label the
 *  played pair (`stripPair`, «BTC/PAXG»; none → no label — the round's symbol / interval are the server's placeholders). */
export function binaryStrip(round: Pick<Round, 'pattern' | 'visible'> | null, roundSize: number | null): { n: string; of: string; label: string | null } {
  const g = round && round.pattern === 'ikili' ? readBinary(round.visible) : null
  const s = stripCount(g, round != null, roundSize)
  const pair = stripPair(g)
  return { n: s ? String(s.n) : '—', of: s ? String(s.of) : '—', label: pair ? pairText(pair.a, pair.b) : null }
}

// The round strip (iOS SKTurDurumu): ROUND n / target · symbol · interval · countdown · badge · one line.
export function RoundStrip({ campaign, round, roundSize, failure, onDue }: { campaign: Campaign; round: Round | null; roundSize: number | null; failure: TrainFailure | null; onDue: () => void }) {
  const w = useTrainWords()
  // X275: the round the player is in (iOS turSirasi), not `round.seq` — a missed / VOID round spends a seq.
  const runs = (r: Round | null) => r != null && (r.state === 'ACIK' || r.state === 'BEKLIYOR')
  const n = turSirasi(campaign.roundsDone, runs(round) || campaign.rounds.some(runs), campaign.targetRounds)
  const binary = isBinaryCampaign(campaign, round) ? binaryStrip(round, roundSize) : null
  const counter = binary ? w.t('durum.turSayaci', { p1: binary.n, p2: binary.of }) : campaign.targetRounds != null ? w.t('durum.turSayaci', { p1: n, p2: campaign.targetRounds }) : `${w.t('etiket.tur')} ${n}`
  const ended = campaign.state !== 'ACIK'
  const badge = ended || !round ? w.campaign(campaign.state) : w.round(round.state)
  const tone = ended || !round ? campaignTone(campaign.state) : roundTone(round.state)
  const reason = failure ? w.failure(failure) : round?.state === 'VOID' || campaign.state === 'VOID' ? w.t('durum.void') : null
  return (
    <div className="flex flex-col gap-1" data-train-strip>
      <div className="flex items-center gap-2">
        <span className="truncate text-xs tabular-nums text-amber">{counter}</span>
        {binary
          ? binary.label && <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{binary.label}</span>
          : round && (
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

// A P10 campaign: its round is `ikili` (or no round yet in the ikili lesson — the strip then reads «0 / ROUND»).
const isBinaryCampaign = (c: Campaign, r: Round | null) => (r ? r.pattern === 'ikili' : c.lessonId === 'P10')

// The clock ticks only in this line; at zero the player asks the server once.
export function Countdown({ until, onDue, className = 'text-xs' }: { until: string; onDue?: () => void; className?: string }) {
  const end = Date.parse(until)
  const [now, setNow] = useState(() => trainNow())
  const left = end - now
  useEffect(() => {
    if (!Number.isFinite(end)) return
    const id = setInterval(() => setNow(trainNow()), 1000)
    return () => clearInterval(id)
  }, [end])
  const due = left <= 0
  useEffect(() => {
    if (due) onDue?.()
  }, [due])
  if (!Number.isFinite(end)) return null
  return <span className={`shrink-0 tabular-nums ${left > 0 ? 'text-amber' : 'text-amber-dim'} ${className}`}>{fmtLeft(left)}</span>
}


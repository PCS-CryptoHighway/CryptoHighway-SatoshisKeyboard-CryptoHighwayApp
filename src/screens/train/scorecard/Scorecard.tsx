import { fmtInt, fmtNumber } from '@ch/sk-core/core/format'
import type { Campaign, LessonDetail, Round } from '../../../api/train'
import { useTranslation } from '../../../i18n'
import { moneyPattern } from '../ledger/sunum'
import { Badge, Card, Row, lang, pnlClass, pnlOf, usdOf } from '../parts'
import { ZoneRoundTable } from '../patterns/Zones'
import { P07RoundBook } from '../patterns/LiquidityScorecard'
import { PatternScorecard, hasSection } from './byPattern'
import { TeacherLine, arrivalOf, sentenceRows, sentenceText } from './TeacherLine'

// TRAIN · the scorecard (iOS SKKarne), one card, three parts:
//  1 THE ROUND — the last closed round: GROSS RESULT (only when the pattern's sonuc has brutP1x; never derived from net
//    and fee) → FEE → [FUNDING, P08 perp only; not a fee, KARAR 41] → NET RESULT
//  2 THE PATTERN — the lesson's own section (byPattern.tsx, iOS SKKalipKarnesi), from `karne ?? araKarne`
//  3 THE CAMPAIGN — balance or NET (KARAR 39: started at 0 → no balance, the balance IS the net) · the scorecard points
//    (only when the server gave them) · the reward (only when `odul` came)
// then the teacher's sentence (TeacherLine.tsx). A pattern that shows no money (P09 · P10 · P16 · P17 · P18,
// iOS paraliMi) draws no $ badge, no round money and no campaign money. Every number is the server's (KARAR 61).
export function Scorecard({ lesson, campaign, round }: { lesson: LessonDetail; campaign: Campaign; round: Round | null }) {
  const { t } = useTranslation('train')
  const money = moneyPattern(lesson.pattern)
  const scorecard = campaign.scorecard ?? campaign.interimScorecard
  const sentences = sentenceRows(scorecard, lesson.pattern).flatMap((r) => sentenceText(r, lesson.resultSentences) ?? [])
  return (
    <Card label={t('etiket.karne')} info="train.lesson" badge={money ? <Badge>{t('account:game.usd')}</Badge> : undefined}>
      <div className="flex flex-col gap-1.5" data-train-scorecard>
        {money && round && round.netP1x != null && (
          <>
            {/* P07: the closed round's book + guess-vs-book trace (iOS SKKarne › SKP07TurDefteri, pilot frames 3 · 4). */}
            {round.pattern === 'likidite' && <P07RoundBook round={round} campaign={campaign} lesson={lesson} />}
            {/* P04: the closed round's zones above its gross → fee → net (iOS SKKarne › SKBolgeKarnesi, pilot K4). */}
            {round.pattern === 'bolge' && <ZoneRoundTable round={round} />}
            <RoundResult round={round} net={round.netP1x} />
            <div className="h-px bg-line" />
          </>
        )}
        {hasSection(lesson.id) && scorecard && (
          <>
            <PatternScorecard lesson={lesson} campaign={campaign} scorecard={scorecard} />
            {money && <div className="h-px bg-line" />}
          </>
        )}
        {money && <CampaignPart campaign={campaign} points={typeof scorecard?.puan === 'number' && Number.isFinite(scorecard.puan) ? scorecard.puan : null} />}
        {sentences.length > 0 && (
          <>
            <div className="h-px bg-line" />
            <TeacherLine lines={sentences} arrival={arrivalOf(lesson.pattern, campaign.id, campaign.state === 'ACIK')} />
          </>
        )}
      </div>
    </Card>
  )
}

const int = (v: unknown): number | null => (Number.isSafeInteger(v) ? (v as number) : null)

// A round's gross → fee → (funding) → net (iOS SKTurSonucu). P08 liquidation: the gross is the card's PRICE LOSS and
// the fees its EXIT/OPEN FEE lines (the pattern's own card) — not written a second time here.
function RoundResult({ round, net }: { round: Round; net: number }) {
  const { t } = useTranslation('train')
  const liquidated = round.result?.kapanis === 'tasfiye'
  const gross = int(round.result?.brutP1x)
  const f = round.result?.funding
  const funding = f && typeof f === 'object' && !Array.isArray(f) ? int((f as Record<string, unknown>).netP1x) : null
  return (
    <>
      {gross != null && !liquidated && <Row label={t('etiket.brut')} value={pnlOf(gross)} valueClass={pnlClass(gross)} />}
      {!liquidated && <Row label={t('etiket.ucret', { p1: usdOf(round.feeP1x) })} />}
      {funding != null && <Row label={t('etiket.funding')} value={pnlOf(funding)} valueClass={pnlClass(funding)} />}
      <Row label={t('etiket.net')} value={pnlOf(net)} valueClass={pnlClass(net)} big />
    </>
  )
}

function CampaignPart({ campaign, points }: { campaign: Campaign; points: number | null }) {
  const { t } = useTranslation('train')
  // KARAR 39: a campaign started at 0 shows its NET RESULT, no balance.
  const fromZero = campaign.startP1x === 0
  return (
    <>
      <Row
        label={fromZero ? `${t('etiket.sefer')} · ${t('etiket.net')}` : t('etiket.sefer')}
        value={fromZero ? pnlOf(campaign.balanceP1x) : usdOf(campaign.balanceP1x)}
        valueClass={fromZero ? pnlClass(campaign.balanceP1x) : 'text-fg'}
        big
      />
      {points != null && <Row label={t('etiket.karne')} value={fmtNumber(points, lang(), { min: 0, max: 0 })} valueClass="text-fg" />}
      {campaign.reward?.gold != null && <Row label="" value={`+${fmtInt(campaign.reward.gold, lang())} ${t('ors:tarif.gold')}`} valueClass="text-amber" />}
    </>
  )
}

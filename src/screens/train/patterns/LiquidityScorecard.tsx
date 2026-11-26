// P07 frames 3 · 4 and the scorecard section (iOS SKP07TurDefteri · SKP07Iz · SKP07Karnesi; X170). The rows come from the
// pure layer (liquidity/karne.ts); this only draws them: the closed round's book above its gross → fee → net in the
// scorecard's round part (iOS SKKarne, P04 ZoneRoundTable emsali) and TOTAL SCORE in the pattern section.
import { useEffect, useRef, useState } from 'react'
import type { Campaign, LessonDetail, Round } from '../../../api/train'
import { useTranslation } from '../../../i18n'
import { karneTurNo, lang } from '../parts'
import type { PatternScorecardProps } from '../scorecard/byPattern'
import { ladderOf, roundBook, scorecardRows, type BookRow, type KarneRole, type PairCard, type RoundBook, type ScaleTick, type Trace, type Words } from './liquidity/karne'
import { ENDS_ONLY_BELOW, axisLabelPick } from './liquidity/sunum'

// Role → class (one table; iOS SKP07TurDefteri.renk: metin · soluk · veri · zarar · vurgu, the ledger's roles).
const ROLE: Readonly<Record<KarneRole, string>> = { metin: 'text-fg', soluk: 'text-amber-dim', veri: 'text-data', zarar: 'text-ember', vurgu: 'text-amber' }
const ROLE_BORDER: Readonly<Record<KarneRole, string>> = { metin: 'border-line text-fg', soluk: 'border-line text-amber-dim', veri: 'border-data text-data', zarar: 'border-ember text-ember', vurgu: 'border-amber text-amber' }

function useWords(): Words {
  const { t } = useTranslation('train')
  return { lang: lang(), t: (key, opts) => t(key, opts) }
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const constNum = (c: LessonDetail['constants'] | undefined, k: string) => num(c?.[k]?.value)

// The round's book from the lesson + campaign (iOS SKP07TurDefteri inputs): the campaign's closed rounds' server scores in order.
export function bookOf(round: Round, campaign: Campaign, lesson: LessonDetail | undefined, w: Words, timeZone?: string): RoundBook | null {
  const scores = [...campaign.rounds]
    .filter((r) => r.state === 'KAPANDI')
    .sort((a, b) => a.seq - b.seq)
    .flatMap((r) => {
      const p = num(r.result?.puan)
      return p == null ? [] : [p]
    })
  // X275: the card number follows the strip's rule (iOS karneTurNo), not `round.seq`.
  const closed = campaign.rounds.filter((r) => r.state === 'KAPANDI').map((r) => r.seq)
  return roundBook(round.result, { seq: karneTurNo(closed, round.seq, campaign.targetRounds), symbol: round.symbol, targetRounds: campaign.targetRounds, campaignScores: scores, slipFloor: constNum(lesson?.constants, 'KAYMA_TABAN'), lockSec: constNum(lesson?.constants, 'KILIT_SN'), steps: ladderOf(lesson?.constants?.MERDIVEN?.value), timeZone }, w)
}

function Parts({ parts }: { parts: BookRow['parts'] }) {
  return (
    <span className="shrink-0 truncate text-xs tabular-nums">
      {parts.map((p, i) => (
        <span key={i} className={ROLE[p.role]}>
          {p.text}
        </span>
      ))}
    </span>
  )
}
function BookLine({ row }: { row: BookRow }) {
  return (
    // A long value wraps under its label instead of cutting the label at 375 px (W-4 rule).
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-[10px] tracking-[0.15em] text-amber-dim">{row.label}</span>
      <span className="flex-1" />
      <Parts parts={row.parts} />
    </div>
  )
}
const short = (s: string) => (s.endsWith('USDT') && s.length > 4 ? s.slice(0, -4) : s)

function PairBox({ p }: { p: PairCard }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-line p-2" data-p07-book-pair={p.symbol}>
      <div className="flex items-center gap-1.5">
        <span className="truncate text-xs text-fg">{short(p.symbol)}</span>
        {p.spread && <span className="truncate text-[10px] tabular-nums text-amber-dim">{p.spread}</span>}
        <span className="flex-1" />
        <span className={`shrink-0 rounded-sm border px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] ${ROLE_BORDER[p.score.role]}`} data-p07-score={p.score.role}>
          {p.score.text}
        </span>
      </div>
      {p.rows.map((r, i) => (
        <BookLine key={i} row={r} />
      ))}
    </div>
  )
}

// Pilot `iz` (:478): the line, guess (accent) and fill (loss) marks, the scale labels under it (frame 2's rule: in a
// narrow box only the two ends).
function TraceBar({ trace, scale }: { trace: Trace; scale: readonly ScaleTick[] }) {
  const host = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = host.current
    if (!el) return
    setW(el.clientWidth)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const shown = axisLabelPick(scale.length, w, ENDS_ONLY_BELOW).map((i) => scale[i]!)
  return (
    <div ref={host} aria-hidden className="relative h-[22px] w-full" data-p07-trace>
      <div className="absolute inset-x-0 top-[6px] h-px bg-line" />
      <div className="absolute top-0 h-[11px] w-0.5 bg-amber" style={{ left: Math.max(0, trace.guess * w - 1) }} data-p07-trace-guess />
      <div className="absolute top-0 h-[11px] w-0.5 bg-ember" style={{ left: Math.max(0, trace.fill * w - 1) }} data-p07-trace-fill />
      {w > 0 &&
        shown.map((o) => (
          <span key={o.text} className="absolute top-[12px] -translate-x-1/2 whitespace-nowrap text-[9px] tabular-nums text-amber-dim" style={{ left: Math.min(w - 2, Math.max(2, o.at * w)) }}>
            {o.text}
          </span>
        ))}
    </div>
  )
}

// Frame 3 + frame 4 for the closed round (drawn above the round's gross → fee → net).
export function P07RoundBook({ round, campaign, lesson }: { round: Round; campaign: Campaign; lesson: LessonDetail | undefined }) {
  const w = useWords()
  const d = bookOf(round, campaign, lesson, w)
  if (!d) return null
  const score = d.overview[0]?.parts[0]?.text
  return <RoundBookView d={d} score={score ?? null} />
}

export function RoundBookView({ d, score }: { d: RoundBook; score: string | null }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-2" data-p07-book>
      <div className="flex items-baseline gap-2">
        <span className="truncate text-xs text-fg">{d.title}</span>
        <span className="flex-1" />
        <span className="shrink-0 text-[10px] tracking-[0.15em] tabular-nums text-amber-dim">{d.filled}</span>
      </div>
      {d.pairs.map((p) => (
        <PairBox key={p.symbol} p={p} />
      ))}
      <div className="flex flex-col gap-1">
        {d.overview.map((r, i) => (
          <BookLine key={i} row={r} />
        ))}
      </div>
      <p className="text-xs tabular-nums text-amber-dim">{d.lock}</p>
      <div className="flex flex-col gap-1.5 rounded-lg border border-line p-2" data-p07-trace-card>
        <span className="truncate text-xs text-fg">{t('p07.karne.izBaslik')}</span>
        {d.pairs.map((p) => (
          <div key={p.symbol} className="flex flex-col gap-1">
            {p.rows[0] && (
              <div className="flex items-baseline gap-2">
                <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{short(p.symbol)}</span>
                <span className="flex-1" />
                <Parts parts={p.rows[0].parts} />
              </div>
            )}
            {p.trace && <TraceBar trace={p.trace} scale={d.scale} />}
          </div>
        ))}
        <p className="truncate text-xs">
          <span className={ROLE.vurgu}>▮ </span>
          <span className="text-amber-dim">{t('p07.karne.izTahmin')} · </span>
          <span className={ROLE.zarar}>▮ </span>
          <span className="text-amber-dim">{t('p07.karne.izGercek')}</span>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="shrink-0 rounded-sm border border-data px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-data">{d.done}</span>
        <span className="flex-1" />
        {score && <span className="shrink-0 text-lg font-bold tabular-nums text-fg">{score}</span>}
      </div>
    </div>
  )
}

// The P07 scorecard section (iOS SKKalipKarnesi › case "P07"): TOTAL SCORE.
export function P07Scorecard({ scorecard }: PatternScorecardProps) {
  const w = useWords()
  return (
    <div className="flex flex-col gap-1" data-p07-scorecard>
      {scorecardRows(scorecard, w).map((r, i) => (
        <BookLine key={i} row={r} />
      ))}
    </div>
  )
}

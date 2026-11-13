import { readShape } from '../../../../api/train-sozlesme'
import { useTranslation } from '../../../../i18n'
import { Badge, lang } from '../../parts'
import type { PatternScorecardProps } from '../../scorecard/byPattern'
import { sentenceText } from '../../scorecard/TeacherLine'
import { appWords, scorecardOf, type CellRole, type PlanKey, type TableRow } from './sunum'

// TRAIN · the two plans' table (iOS SKIkiPlanTablosu, SKP06Parcalari · pilot `.kg`): label | ALL NOW | SPREAD. The cells
// are the caller's formatted strings (sunum.ts); the table computes nothing (KARAR 61). Kare 3 draws the running rows with the
// player's PICK badge; kare 4 (the scorecard) the top rows, a rule, the bottom rows and the CAMPAIGN LOW–HIGH full row in the
// SAME grid, columns aligned, no PICK badge in the table (pilot :595: only the YOUR PICK line under it).
// Role → class, one table (plan §0.3 · P06-PLAN §4 S3): the comparison plan ALL NOW · the spread plan data. iOS paints
// ALL NOW `rdlMenekse`; the web palette has no violet token (sk-core theme, shared with RN) → the comparison role wears
// `gold` here until the palette carries one (reported, W-5).
export const ROLE_CLASS: Readonly<Record<CellRole, string>> = {
  metin: 'text-fg',
  soluk: 'text-amber-dim',
  veri: 'text-data',
  zarar: 'text-ember',
  simdi: 'text-gold',
  parcali: 'text-data',
  vurgu: 'text-amber',
}
export const PLAN_ROLE: Readonly<Record<PlanKey, CellRole>> = { now: 'simdi', spread: 'parcali' }

export function IkiPlanTablosu({ rows, pick = null, extra = [], full = null }: { rows: readonly TableRow[]; pick?: PlanKey | null; extra?: readonly TableRow[]; full?: { label: string; value: string } | null }) {
  const { t } = useTranslation('train')
  const label = 'min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim'
  const cell = (c: TableRow['now']) => <span className={`whitespace-nowrap text-right text-xs tabular-nums ${ROLE_CLASS[c.role]}`}>{c.text}</span>
  const line = (r: TableRow, i: number) => (
    <div key={`${r.label}·${i}`} className="contents" data-ikiplan-row>
      <span className={label}>{r.label}</span>
      {cell(r.now)}
      {cell(r.spread)}
    </div>
  )
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2.5 gap-y-1.5" data-ikiplan-table>
      <span />
      <span className={`text-right text-[10px] font-bold tracking-[0.12em] ${ROLE_CLASS.simdi}`}>{t('ikiplan.simdi')}</span>
      <span className={`text-right text-[10px] font-bold tracking-[0.12em] ${ROLE_CLASS.parcali}`}>{t('ikiplan.parcali')}</span>
      {pick && (
        <>
          <span />
          <span className="text-right">{pick === 'now' && <Badge tone="amber">{t('ikiplan.secimin')}</Badge>}</span>
          <span className="text-right">{pick === 'spread' && <Badge tone="amber">{t('ikiplan.secimin')}</Badge>}</span>
        </>
      )}
      {rows.map(line)}
      {extra.length > 0 && <div className="col-span-3 h-px bg-line" />}
      {extra.map(line)}
      {full && (
        <>
          <span className={label}>{full.label}</span>
          <span className="col-span-2 whitespace-nowrap text-right text-xs tabular-nums text-data">{full.value}</span>
        </>
      )}
    </div>
  )
}

// Kare 4 (iOS SKIkiPlanKarnesi): AHEAD AT THE FINISH + the plan + the gap · amount · end price · the table · YOUR PICK · the
// scorecard note (the server's `not[]` with the lesson's templates; no template → no line). The teacher's sentence is the
// common scorecard's (Scorecard › TeacherLine, `cumle[]`). Every number from the server's scorecard `plan` (sunum.ts).
export function P06Scorecard({ lesson, scorecard }: PatternScorecardProps) {
  const rate = lesson.constants.FEE?.value
  const w = appWords(lang())
  const k = scorecardOf(scorecard, typeof rate === 'number' && Number.isFinite(rate) ? rate : null, w)
  if (!k) return null
  const t = w.t
  const notes = (Array.isArray(scorecard.not) ? scorecard.not : []).flatMap((r) => {
    const row = readShape('CumleSatiri', r)
    const s = row ? sentenceText(row, lesson.resultSentences) : null
    return s ? [s] : []
  })
  return (
    <div className="flex flex-col gap-1.5" data-p06-scorecard>
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{k.aheadLabel}</span>
        <span className="flex-1" />
        <Badge>{k.badge}</Badge>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2">
        {k.ahead && <span className={`text-lg font-bold ${ROLE_CLASS[k.ahead.role]}`}>{k.ahead.text}</span>}
        <span className="text-lg font-bold tabular-nums text-fg">{k.gap}</span>
      </div>
      <p className="text-xs tabular-nums text-amber-dim">{k.sub}</p>
      <div className="pt-1">
        <IkiPlanTablosu rows={k.top} extra={k.bottom} full={{ label: k.lowHigh[0], value: k.lowHigh[1] }} />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('ikiplan.secimin')}</span>
        <span className="flex-1" />
        <Badge tone="amber">{k.pick}</Badge>
      </div>
      {notes.map((m, i) => (
        <p key={i} className="text-xs text-amber-dim">
          {m}
        </p>
      ))}
    </div>
  )
}

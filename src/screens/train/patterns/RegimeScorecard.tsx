// P09 scorecard section (iOS SKKalipKarnesi › case "P09" → SKP09Karnesi; I-P09b): frame 4 the round (title · «Your reads»
// table # · READ · BOX · RESULT · mark · BOX HEIGHT IN ATR AT LOCK · the counts · Round close badge + line · ALL ROUNDS) and
// frame 5 the read results (title · READ RIGHT big · ENDED IN THE BOX · LEFT THE BOX · UNDECIDED · ATR · the honest empty line).
// The rows come from the pure layer (regime/karne.ts); this only draws them. The teacher's sentence is the Scorecard's own
// (TeacherLine), not written a second time here.
import { fmtInt } from '@ch/sk-core/core/format'
import { i18n, useTranslation } from '../../../i18n'
import { lang } from '../parts'
import type { PatternScorecardProps } from '../scorecard/byPattern'
import { CharacterLine } from '../scorecard/TeacherLine'
import { lessonPart, roundPart, type Cell, type Line, type ReadRow, type Role } from './regime/karne'
import { appWords, type Words } from './regime/sunum'

// Role → class (one table; iOS SKP09Karnesi.renk; the P07 scorecard's roles: vurgu = the accent, kazanc = the gain).
const ROLE: Readonly<Record<Role, string>> = { metin: 'text-fg', soluk: 'text-amber-dim', veri: 'text-data', kazanc: 'text-amber', zarar: 'text-ember', vurgu: 'text-amber' }
const ROLE_BORDER: Readonly<Record<Role, string>> = { metin: 'border-line text-fg', soluk: 'border-line text-amber-dim', veri: 'border-data text-data', kazanc: 'border-amber text-amber', zarar: 'border-ember text-ember', vurgu: 'border-amber text-amber' }

const useWords = (): Words => {
  useTranslation('train')
  return appWords(lang())
}

/** iOS SKRozet: a framed word in its role's colour (upper case by the view, as iOS `buyukHarf`). */
function Chip({ cell }: { cell: Cell }) {
  return <span lang={lang()} className={`inline-flex shrink-0 items-center rounded-sm border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${ROLE_BORDER[cell.role]}`}>{cell.text}</span>
}
// The table's cells: #, read and result are chips (pilot :588), box and mark plain; a «—» is plain.
const CHIPPED = new Set([0, 1, 3])
const WIDTH = ['w-9 shrink-0', 'w-[72px] shrink-0', 'w-9 shrink-0 text-right', 'min-w-0 flex-1 text-right', 'w-14 shrink-0 text-right']
function TableRow({ cells, head = false }: { cells: readonly Cell[]; head?: boolean }) {
  return (
    <div className="flex items-center gap-1.5" data-p09-karne-row={head ? 'head' : 'read'}>
      {cells.map((c, i) => (
        <span key={i} className={`${WIDTH[i]} ${i >= 2 ? 'flex justify-end' : 'flex'}`}>
          {!head && CHIPPED.has(i) && c.text !== '—' ? <Chip cell={c} /> : <span className={`truncate tabular-nums ${head ? 'text-[10px] tracking-[0.15em]' : 'text-xs'} ${ROLE[c.role]}`}>{c.text}</span>}
        </span>
      ))}
    </div>
  )
}
function Quote({ line }: { line: Line }) {
  return (
    // A long value wraps under its label instead of cutting the label at 375 px (W-4 rule).
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-[10px] tracking-[0.15em] text-amber-dim">{line.label}</span>
      <span className="flex-1" />
      <span className={`shrink-0 text-xs tabular-nums ${line.value === '—' ? 'text-amber-dim' : ROLE[line.role]}`}>{line.value}</span>
    </div>
  )
}

export function P09Scorecard({ campaign, scorecard }: PatternScorecardProps) {
  const w = useWords()
  const gold = campaign.reward?.gold ?? null
  const t = roundPart(scorecard, gold, w)
  const d = lessonPart(scorecard, w)
  const head: ReadRow = [
    { text: '#', role: 'soluk' },
    { text: w.t('p09.okuma'), role: 'soluk' },
    { text: w.t('p09.kutu'), role: 'soluk' },
    { text: w.t('p09.sonuc'), role: 'soluk' },
    { text: '', role: 'soluk' },
  ]
  return (
    <div className="flex flex-col gap-2" data-p09-scorecard>
      <div className="flex flex-col gap-1" data-p09-karne="tur">
        <span className="truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{t.title}</span>
        <span className="truncate text-xs text-fg">{w.t('p09.okumalarin')}</span>
        <TableRow cells={head} head />
        {t.reads.map((r, i) => (
          <TableRow key={i} cells={r} />
        ))}
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p09.kilitteKutuYuksekligi')}</span>
        {t.lines.map((l, i) => (
          <Quote key={i} line={l} />
        ))}
        <div className="flex items-center gap-1.5 pt-1">
          <span className="truncate text-xs text-fg">{w.t('p09.turKapanisi')}</span>
          <span className="flex-1" />
          <Chip cell={t.badge} />
        </div>
        {(t.note != null || (t.badge.role === 'kazanc' && gold != null)) && (
          <div className="flex items-baseline gap-2">
            {t.note != null && <p className={`text-xs ${t.badge.role === 'kazanc' ? 'text-fg' : 'text-amber-dim'}`}>{t.note}</p>}
            <span className="flex-1" />
            {t.badge.role === 'kazanc' && gold != null && <span className="shrink-0 text-xs tabular-nums text-amber">{`+${fmtInt(gold, lang())} ${i18n.t('ors:tarif.gold', { lng: lang() })}`}</span>}
          </div>
        )}
        <Quote line={{ label: w.t('p09.tumTurlar'), value: t.allRounds, role: 'metin' }} />
      </div>
      <div className="h-px bg-line" />
      <div className="flex flex-col gap-1" data-p09-karne="ders">
        <span className="truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{d.title}</span>
        <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p09.dogruOkuma')}</span>
        <span className={`pb-1 text-lg font-bold tabular-nums ${ROLE[d.right.role]}`}>{d.right.text}</span>
        {d.lines.map((l, i) => (
          <Quote key={i} line={l} />
        ))}
        {d.empty != null && <CharacterLine>{d.empty}</CharacterLine>}
      </div>
    </div>
  )
}

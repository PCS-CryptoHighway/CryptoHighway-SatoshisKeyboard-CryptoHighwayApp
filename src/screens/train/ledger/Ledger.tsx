import type { LessonDetail, Round } from '../../../api/train'
import { useTranslation } from '../../../i18n'
import { Card, Line } from '../parts'
import { choiceWritten, fillLine, fundingLines, ledgerRound, type LedgerLine, type LedgerPiece, type LedgerRole } from './sunum'

// TRAIN · the ledger (iOS SKDefter): every round, newest first — its lines from the pure presenter (sunum.ts), then its
// evidence (fills · P08 funding). This file only draws: the role → colour table is the one below (iOS
// SKTrainRolGorunumu), no text, number or branch of its own.

// The role's colour (plan §0.3): body text · label/dim muted · data · loss · accent (the open round) · gold (waiting · TP).
const ROLE_CLASS: Readonly<Record<LedgerRole, string>> = {
  govde: 'text-fg',
  etiket: 'text-amber-dim',
  soluk: 'text-amber-dim',
  veri: 'text-data',
  zarar: 'text-ember',
  vurgu: 'text-amber',
  amber: 'text-gold',
}

// ROUND_MS / FLAG_MS of the lesson (the P05 `time` and `expired` reasons); a missing constant draws no reason.
const constantMs = (constants: LessonDetail['constants'] | undefined, name: string) => {
  const v = constants?.[name]?.value
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

export function Ledger({ rounds, constants }: { rounds: Round[]; constants?: LessonDetail['constants'] }) {
  const { t } = useTranslation('train')
  const sorted = [...rounds].sort((a, b) => b.seq - a.seq)
  const times = { roundMs: constantMs(constants, 'ROUND_MS'), flagMs: constantMs(constants, 'FLAG_MS') }
  return (
    <Card label={t('etiket.defter')} info="train.lesson">
      {sorted.length === 0 ? (
        <Line>{t('trainScreen:ledgerEmpty')}</Line>
      ) : (
        <ol className="flex flex-col divide-y divide-line" data-train-ledger>
          {sorted.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
              {[...ledgerRound({ ...r, choiceWritten: choiceWritten(r.visible) }, times), ...r.fills.map(fillLine), ...fundingLines(r.result)].map((line, i) => (
                <LineView key={i} line={line} />
              ))}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

function LineView({ line }: { line: LedgerLine }) {
  if ('label' in line)
    return (
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 text-[10px] tracking-[0.15em] text-amber-dim">{line.label}</span>
        <span className="flex-1" />
        <span className={`shrink-0 text-right text-xs tabular-nums ${ROLE_CLASS[line.role]}`}>{line.value}</span>
      </div>
    )
  // iOS shrinks a long line to fit (minimumScaleFactor); the web wraps it instead — a piece is never cut short.
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {line.left.map((p, i) => (
        <PieceView key={i} piece={p} />
      ))}
      <span className="ml-auto flex flex-wrap items-center justify-end gap-x-2 gap-y-0.5">
        {line.right.map((p, i) => (
          <PieceView key={`r${i}`} piece={p} />
        ))}
      </span>
    </div>
  )
}

// A badge is a frame in its role's colour (iOS SKRozet .cerceve); a label piece is the small tracked type.
function PieceView({ piece }: { piece: LedgerPiece }) {
  const c = ROLE_CLASS[piece.role]
  if (piece.badge) return <span className={`inline-flex shrink-0 items-center rounded-sm border border-current px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] ${c}`}>{piece.text}</span>
  const size = piece.role === 'etiket' ? 'text-[10px] tracking-[0.15em]' : 'text-xs'
  return <span className={`whitespace-nowrap ${size} ${piece.numeric ? 'tabular-nums' : ''} ${c}`}>{piece.text}</span>
}

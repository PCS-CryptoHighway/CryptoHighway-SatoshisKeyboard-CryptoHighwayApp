// P10 scorecard section (iOS SKKalipKarnesi › case "P10" → SKP10Karnesi; I-P10b, pilot P10-Y014 `renderK4` :599-623 ·
// `renderK5` :624-640): frame 4 «Your correlation table» PAIR · 15 · 30 · 90 · 120 · AVG + «Your guesses» (only on an ended
// campaign, Z1: while it runs the play surface owns the ledger) + HIT RATE · AVERAGE GAP · VOID; frame 5 «Round card»
// SCORED · YOUR HITS · LAZY HITS (big) · AVERAGE GAP · 15 DAYS VS AVERAGE · ROUND WON (full line under its label) · the gold
// chip (KARAR 148: the server's real gold, won or lost alike) · the line (empty round / expired). The rows come from the pure
// layer (binary/karne.ts); this only draws them. The teacher's sentence is the Scorecard's own (TeacherLine).
import { trainNow } from '../../../core/clock'
import { fmtInt } from '@ch/sk-core/core/format'
import { i18n, useTranslation } from '../../../i18n'
import { lang } from '../parts'
import type { PatternScorecardProps } from '../scorecard/byPattern'
import { appWords, type Words } from './regime/sunum'
import { frame4, frame5, hasGuess, ledgerShown, type Cell, type Role } from './binary/karne'
import { FitValue } from '../../../components/layout/FitValue'

const ROLE: Readonly<Record<Role, string>> = { metin: 'text-fg', soluk: 'text-amber-dim', veri: 'text-data', kazanc: 'text-amber', zarar: 'text-ember', vurgu: 'text-amber' }
const ROLE_BORDER: Readonly<Record<Role, string>> = { metin: 'border-line text-fg', soluk: 'border-line text-amber-dim', veri: 'border-data text-data', kazanc: 'border-amber text-amber', zarar: 'border-ember text-ember', vurgu: 'border-amber text-amber' }
const LABEL = 'truncate text-[10px] tracking-[0.15em] text-amber-dim'

const useWords = (): Words => {
  useTranslation('train')
  return appWords(lang())
}
/** iOS SKRozet: a framed word in its role's colour (upper case by the view, iOS `buyukHarf`). */
function Chip({ cell }: { cell: Cell }) {
  return <span lang={lang()} className={`inline-flex shrink-0 items-center rounded-sm border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${ROLE_BORDER[cell.role]}`}>{cell.text}</span>
}
function Quote({ label, cell }: { label: string; cell: Cell }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className="flex-1" />
      <span className={`shrink-0 text-xs tabular-nums ${ROLE[cell.role]}`}>{cell.text}</span>
    </div>
  )
}
function Big({ label, cell }: { label: string; cell: Cell }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className={LABEL}>{label}</span>
      <FitValue className={`text-lg font-bold tabular-nums ${ROLE[cell.role]}`}>{cell.text}</FitValue>
    </div>
  )
}

/** While the campaign runs, the section only once a guess exists (iOS `tahminVar`, P09 Z1). */
export const p10ScorecardShown = (campaignOpen: boolean, k: unknown) => !campaignOpen || hasGuess(k)

export function P10Scorecard({ campaign, scorecard }: PatternScorecardProps) {
  const w = useWords()
  const open = campaign.state === 'ACIK'
  if (!p10ScorecardShown(open, scorecard)) return null
  const k4 = frame4(scorecard, w, trainNow())
  const k5 = frame5(scorecard, w)
  const gold = campaign.reward?.gold ?? null
  const cols = ['15', '30', '90', '120', w.t('p10.ort')]
  return (
    <div className="flex flex-col gap-2" data-p10-scorecard>
      <div className="flex flex-col gap-1" data-p10-karne="tablo">
        <span className="truncate text-xs text-fg">{w.t('p10.tablo.baslik')}</span>
        {/* 375 px: the pair is never cut — 40 px number columns (wide enough for «+0,94») leave it room. */}
        <div className="flex items-center gap-1">
          <span className={`min-w-0 flex-1 ${LABEL}`}>{w.t('p10.tablo.cift')}</span>
          {cols.map((c) => (
            <span key={c} className="w-10 shrink-0 text-right text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">
              {c}
            </span>
          ))}
        </div>
        {k4.table.map((r, i) => (
          <div key={i} className="flex items-center gap-1" data-p10-karne-row="tablo">
            <span className="min-w-0 flex-1 whitespace-nowrap text-xs text-fg">{r.pair}</span>
            {r.cells.map((c, j) => (
              <span key={j} className={`w-10 shrink-0 text-right text-xs tabular-nums ${ROLE[c.role]} ${c.role === 'veri' ? 'font-bold' : ''}`}>
                {c.text}
              </span>
            ))}
          </div>
        ))}
        {k4.tableEmpty && <p className="text-xs text-amber-dim">{k4.tableEmpty}</p>}
      </div>
      <div className="h-px bg-line" />
      <div className="flex flex-col gap-1" data-p10-karne="defter">
        {ledgerShown(open) && (
          <>
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs text-fg">{w.t('p10.defter.baslik')}</span>
              <span className="flex-1" />
              <Chip cell={{ text: k4.roundBadge, role: 'soluk' }} />
            </div>
            {k4.ledger.map((r, i) => (
              // 375 px: time + pair stay whole; when the row is too narrow the value and the mark wrap to a second line.
              <div key={i} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-0.5" data-p10-karne-row="defter">
                <span className="shrink-0 text-xs tabular-nums text-amber-dim">{r.time}</span>
                <span className="shrink-0 whitespace-nowrap text-xs text-fg">{r.pair}</span>
                <span className="ml-auto flex shrink-0 items-baseline gap-2">
                  <span className={`shrink-0 text-xs tabular-nums ${ROLE[r.value.role]}`}>{r.value.text}</span>
                  {r.result.text === '—' ? <span className="shrink-0 text-xs text-amber-dim">—</span> : <Chip cell={r.result} />}
                </span>
              </div>
            ))}
            {k4.ledgerEmpty && <p className="text-xs text-amber-dim">{k4.ledgerEmpty}</p>}
            {k4.voidNote && <p className="text-xs text-amber-dim">{k4.voidNote}</p>}
          </>
        )}
        <Quote label={w.t('p10.isabetOrani')} cell={k4.hitRate} />
        <Quote label={w.t('p10.ortalamaFark')} cell={k4.avgGap} />
        <Quote label={w.t('p10.void')} cell={k4.void} />
      </div>
      <div className="h-px bg-line" />
      <div className="flex flex-col gap-1" data-p10-karne="tur">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs text-fg">{w.t('p10.karne.baslik')}</span>
          <span className="flex-1" />
          {k5.badge && <Chip cell={k5.badge} />}
        </div>
        <div className="flex items-start gap-1.5 pb-1">
          <Big label={w.t('p10.karne.puanlanan')} cell={k5.scored} />
          <Big label={w.t('p10.karne.isabetin')} cell={k5.hits} />
          <Big label={w.t('p10.karne.tembel')} cell={k5.lazy} />
        </div>
        <Quote label={w.t('p10.ortalamaFark')} cell={k5.avgGap} />
        <Quote label={w.t('p10.karne.kisaUzaklik')} cell={k5.shortGap} />
        {/* Pilot d1 `.genis`: ROUND WON's value a full line under its label. */}
        <div className="flex flex-col gap-0.5">
          <span className="truncate text-xs text-amber-dim">{w.t('p10.karne.kazandi')}</span>
          <p className={`text-xs ${ROLE[k5.won?.role ?? 'soluk']}`}>{k5.won?.text ?? '—'}</p>
        </div>
        {gold != null && (
          <div className="flex justify-end">
            <span className="shrink-0 text-xs tabular-nums text-amber">{`+${fmtInt(gold, lang())} ${i18n.t('ors:tarif.gold', { lng: lang() })}`}</span>
          </div>
        )}
        {k5.line && <p className="text-xs text-amber-dim">{k5.line}</p>}
      </div>
    </div>
  )
}

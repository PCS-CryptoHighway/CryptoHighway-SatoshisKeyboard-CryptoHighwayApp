// P17 `kabul-ret` parts — the web twin of iOS SKP17Parcalari (SKP17OkumaSatirlari · SKP17DegmeSatirlari) and SKP17Karnesi
// (frames 4–5). Every number is the server's; the rows come from the pure layer (accept-reject/sunum.ts), this only draws.
import { fmtInt } from '@ch/sk-core/core/format'
import { i18n, useTranslation } from '../../../i18n'
import type { CumleSatiri } from '../../../api/train-sozlesme'
import { Badge, Row, lang } from '../parts'
import type { PatternScorecardProps } from '../scorecard/byPattern'
import { CharacterLine, sentenceText } from '../scorecard/TeacherLine'
import { Gauge } from '../widgets/Gauge'
import { closeness, moveAway } from './zones/sunum'
import { clockText } from './regime/sunum'
import {
  allRounds,
  atAndPrice,
  bodyText,
  candleOf,
  candleText,
  closing,
  distanceText,
  hasRead,
  lessonIn,
  lessonPart,
  moveBackText,
  nameOf,
  priceText,
  readKey,
  rightKey,
  rightRole,
  roundIn,
  roundLines,
  sideKey,
  stateKey,
  stateRole,
  active,
  visitText,
  voidNotes,
  wickText,
  zoneRows,
  type CardRole,
  type Cell,
  type Line,
  type Role,
  type Words,
  type Zone,
} from './accept-reject/sunum'

// Role → class (one table; iOS SKP17Sunum.renk / SKP17Karnesi.renk). kazanc = the gain (amber), veri = data, zarar = ember.
export const ROLE_TEXT: Readonly<Record<CardRole, string>> = { soluk: 'text-amber-dim', amber: 'text-gold', veri: 'text-data', metin: 'text-fg', zarar: 'text-ember', kazanc: 'text-amber', vurgu: 'text-amber' }
const ROLE_BADGE: Readonly<Record<Role, 'dim' | 'amber' | 'up' | 'loss' | 'on'>> = { soluk: 'dim', amber: 'amber', veri: 'up', metin: 'dim', zarar: 'loss', kazanc: 'on' }
const ROLE_BORDER: Readonly<Record<CardRole, string>> = { metin: 'border-line text-fg', soluk: 'border-line text-amber-dim', amber: 'border-gold text-gold', veri: 'border-data text-data', kazanc: 'border-amber text-amber', zarar: 'border-ember text-ember', vurgu: 'border-amber text-amber' }
export const sideClass = (side: string) => (side === 'S' ? 'text-data' : 'text-ember')

export const useWords = (): Words => {
  const { t } = useTranslation('train')
  return { lang: lang(), t: (k, v) => t(k, v) }
}

/** The zone state's badge (the screen's word and role; a dot while watched). */
export function P17StateBadge({ st }: { st: string }) {
  const { t } = useTranslation('train')
  return (
    <Badge tone={ROLE_BADGE[stateRole(st)]} dot={active(st)}>
      {t(stateKey(st))}
    </Badge>
  )
}
/** The name chip in the side's colour (filled), muted when the zone is no longer watched. */
export function P17NameChip({ zone, muted = false }: { zone: Pick<Zone, 'side' | 'n'>; muted?: boolean }) {
  return <span className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${muted ? 'bg-amber-dim' : zone.side === 'S' ? 'bg-data' : 'bg-ember'}`}>{nameOf(zone.side, zone.n)}</span>
}

// ── YOUR CALL · WICK SHARE · BODY CLOSES 1H · 4H · VISITS IN 5 DAYS (pilot `readDl` :614-620) ─────────────────────────
/** The server's lock measures (only after the lock); no zone → four «—». */
export function ReadRows({ zone }: { zone: Zone | null }) {
  const { t } = useTranslation('train')
  const l = lang()
  const rk = zone ? readKey(zone.okuma) : null
  return (
    <div className="flex flex-col gap-1.5" data-p17-read-rows>
      <Row label={t('p17.okuman')} value={zone ? (rk ? t(rk) : '—') : '—'} valueClass="text-fg" />
      <Row label={t('p17.fitilPayi')} value={zone ? wickText(zone.ol.fitil, l) : '—'} valueClass="text-fg" />
      <Row label={t('p17.govdeKapanisi')} value={zone ? bodyText(zone.ol.govde1, zone.ol.govde4, l) : '—'} valueClass="text-fg" />
      <Row label={t('p17.ziyaret')} value={zone ? visitText(zone.ol.ziyaret, l) : '—'} valueClass="text-fg" />
    </div>
  )
}

// ── the touch block (pilot `renderF3` rows :625-636) ─────────────────────────────────────────────────────────────────
/** Waiting: DISTANCE TO FIRST TOUCH + the bar + LOCKED; touched / ended: MOVE BACK FROM THE EDGE (+ RIGHT/WRONG) + the bar +
 *  TOUCHED · CANDLE n/K; then TURNS AT · THROUGH IF A CLOSE PASSES. The bar ratios are P04's (FAR · AWAY). */
export function TouchRows({ zone: z, far, away }: { zone: Zone; far: number | null; away: number | null }) {
  const { t } = useTranslation('train')
  const l = lang()
  const rk = rightKey(z.dogru)
  const held = z.st === 'held'
  const n = candleOf(z.st, z.closes, z.puanMumu)
  return (
    <div className="flex flex-col gap-2" data-p17-touch-rows>
      {z.st === 'wait' ? (
        <>
          <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p04.uzaklik')}</span>
          <span className="truncate text-lg font-bold tabular-nums text-data">{distanceText(z.uzaklikAtr, z.uzaklikFiyat, l)}</span>
          <Gauge ratio={closeness(z.uzaklikAtr, far)} role="veri" size="buyuk" />
          <Row label={t('p17.kilitAni')} value={atAndPrice(z.lockT, z.lockP, clockText, l)} valueClass="text-fg" />
        </>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p17.geriHareket')}</span>
            <span className="flex-1" />
            {rk && z.dogru != null && <RoleChip cell={{ text: t(rk), role: rightRole(z.dogru) }} />}
          </div>
          <span className={`truncate text-lg font-bold tabular-nums ${held ? 'text-data' : 'text-gold'}`}>{moveBackText(z.bestAtr, away, l)}</span>
          <Gauge ratio={moveAway(z.bestAtr, away)} role={held ? 'veri' : 'amber'} size="buyuk" />
          <Row label={t('p04.degdi')} value={atAndPrice(z.touchT, z.touchP, clockText, l)} valueClass="text-fg" />
          {n != null && <Row label={t('p16.tablo.mum')} value={candleText(n, z.puanMumu, l)} valueClass="text-fg" />}
        </>
      )}
      <Row label={t('p17.donmeEsigi')} value={priceText(z.tutmaEsigi, l)} valueClass="text-fg" />
      <Row label={t('p17.gecmeKapanisi')} value={priceText(z.kirilmaKapanisi, l)} valueClass="text-fg" />
    </div>
  )
}

/** iOS SKRozet (framed): a word in its role's colour, upper case by the view (iOS `buyukHarf`). */
export function RoleChip({ cell }: { cell: Cell }) {
  return <span lang={lang()} className={`inline-flex shrink-0 items-center rounded-sm border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${ROLE_BORDER[cell.role]}`}>{cell.text}</span>
}

// ═══ the scorecard section (iOS SKKalipKarnesi › case "P17" → SKP17Karnesi) ═══════════════════════════════════════════
/** The round's zone records (iOS `SKKarne.p17Bolgeler`): a closed round's `sonuc.bolgeKayitlari`, else its `gorunurDurum.bolgeler`. */
export const scorecardZones = (c: PatternScorecardProps['campaign']): unknown[] =>
  c.rounds.flatMap((r) => {
    const rec = (r.result as Record<string, unknown> | null)?.bolgeKayitlari
    if (Array.isArray(rec)) return rec
    const v = (r.visible as Record<string, unknown> | null)?.bolgeler
    return Array.isArray(v) ? v : []
  })

function Quote({ line }: { line: Line }) {
  return (
    // A long value wraps under its label instead of cutting the label at 375 px (W-4 rule).
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-[10px] tracking-[0.15em] text-amber-dim">{line.label}</span>
      <span className="flex-1" />
      <span className={`shrink-0 text-xs tabular-nums ${ROLE_TEXT[line.value.role]}`}>{line.value.text}</span>
    </div>
  )
}

// 375 px: the ZONE head fits its column; a long state word (VOID · NO DATA) wraps in its column instead of being cut.
const CELL = ['w-12 shrink-0', 'w-16 shrink-0', 'w-11 shrink-0 text-right', 'min-w-0 flex-1', 'w-16 shrink-0 text-right']
function TableRow({ cells, head = false }: { cells: readonly Cell[]; head?: boolean }) {
  return (
    <div className="flex items-baseline gap-1.5" data-p17-karne-row={head ? 'head' : 'zone'}>
      {cells.map((c, i) => (
        <span key={i} className={`${CELL[i]} ${i === 2 || i === 4 ? 'flex justify-end' : 'flex'} min-w-0`}>
          <span className={`${!head && i === 3 ? 'break-words' : 'truncate'} tabular-nums ${head ? 'text-[10px] tracking-[0.15em]' : 'text-xs'} ${ROLE_TEXT[c.role]}`}>{c.text}</span>
        </span>
      ))}
    </div>
  )
}

export function P17Scorecard({ lesson, campaign, scorecard }: PatternScorecardProps) {
  const w = useWords()
  const k = scorecard as Record<string, unknown>
  if (campaign.state === 'ACIK' && !hasRead(k)) return null
  const t = roundIn(k.tur)
  const d = lessonIn(k.ders)
  const zones = scorecardZones(campaign)
  const gold = campaign.reward?.gold ?? null
  const tur = (k.tur ?? {}) as Record<string, unknown>
  const say = (row: unknown) => (row != null && typeof row === 'object' ? sentenceText(row as CumleSatiri, lesson.resultSentences) : null)
  const roundSentence = Array.isArray(tur.cumle) ? tur.cumle.map(say).filter((x): x is string => !!x).join(' ') || null : null
  const c = closing({ campaign: campaign.state, roundVoid: campaign.rounds.at(-1)?.state === 'VOID', roundSentence, expiredLine: say(tur.sureSatiri), streakLine: gold != null ? w.t('p09.seriSatiri') : null }, w)
  const head: Cell[] = [w.t('p04.tablo.bolge'), w.t('p17.tablo.okuma'), w.t('p17.tablo.fitil'), w.t('p04.tablo.sonuc'), ''].map((text) => ({ text, role: 'soluk' as const }))
  const all = allRounds(d, w)
  return (
    <div className="flex flex-col gap-2" data-p17-scorecard>
      {t ? (
        <div className="flex flex-col gap-1" data-p17-karne="tur">
          <span className="truncate text-xs text-fg">{w.t('p17.okumalarin')}</span>
          <TableRow cells={head} head />
          {zoneRows(zones, w).map((r, i) => (
            <TableRow key={i} cells={[r.name, r.read, r.wick, r.result, r.mark]} />
          ))}
          <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p17.tablo.not')}</span>
          {roundLines(t, w).map((l, i) => (
            <Quote key={i} line={l} />
          ))}
          {voidNotes(zones, w).map((n, i) => (
            <p key={i} className="text-xs text-amber-dim">
              {n}
            </p>
          ))}
          <div className="flex items-center gap-1.5 pt-1">
            <span className="truncate text-xs text-fg">{w.t('p09.turKapanisi')}</span>
            <span className="flex-1" />
            <RoleChip cell={c.badge} />
          </div>
          {(c.note != null || (c.badge.role === 'kazanc' && gold != null)) && (
            <div className="flex items-baseline gap-2">
              {c.note != null && <p className={`text-xs ${c.badge.role === 'kazanc' ? 'text-fg' : 'text-amber-dim'}`}>{c.note}</p>}
              <span className="flex-1" />
              {c.badge.role === 'kazanc' && gold != null && <span className="shrink-0 text-xs tabular-nums text-amber">{`+${fmtInt(gold, lang())} ${i18n.t('ors:tarif.gold', { lng: lang() })}`}</span>}
            </div>
          )}
          <Quote line={{ label: w.t('p09.tumTurlar'), value: { text: all, role: all === '—' ? 'soluk' : 'metin' } }} />
        </div>
      ) : (
        <p className="text-xs text-amber-dim">—</p>
      )}
      <div className="h-px bg-line" />
      {d ? <LessonPart part={lessonPart(d, w)} w={w} /> : <p className="text-xs text-amber-dim">—</p>}
    </div>
  )
}

function LessonPart({ part, w }: { part: ReturnType<typeof lessonPart>; w: Words }) {
  return (
    <div className="flex flex-col gap-1" data-p17-karne="ders">
      <span className="truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{part.title}</span>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p09.dogruOkuma')}</span>
      <span className={`pb-1 text-lg font-bold tabular-nums ${ROLE_TEXT[part.right.role]}`}>{part.right.text}</span>
      {part.lines.map((l, i) => (
        <Quote key={i} line={l} />
      ))}
      {part.empty != null && <CharacterLine>{part.empty}</CharacterLine>}
    </div>
  )
}

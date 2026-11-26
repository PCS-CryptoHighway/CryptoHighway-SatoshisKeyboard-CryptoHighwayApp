// TRAIN · P16 `itki` parts — the web twins of iOS SKP16SembolSekmeleri · SKP16Uclusu · SKP16BuMumGovdesi · SKP16SonItkiler
// (SKP16Parcalari.swift, frames 2–3) and SKP16Karnesi (frames 4–5, the pattern's scorecard section). Every number is the
// server's (impulse/sunum.ts); these only draw. Silent: a tab only switches the chart's symbol (pilot).
import { useEffect, useState } from 'react'
import { fetchPreview } from '../../../api/train'
import { readPreview } from '../../../api/train/itki'
import { useTranslation } from '../../../i18n'
import { lang } from '../parts'
import type { PatternScorecardProps } from '../scorecard/byPattern'
import { CharacterLine } from '../scorecard/TeacherLine'
import { Tabs } from '../widgets/Tabs'
import {
  DASH,
  appWords,
  candleCell,
  frame4,
  frame5,
  impulseRole,
  impulseText,
  marketOf,
  measureRows,
  pathShort,
  tab,
  tabRole,
  tabWord,
  tripleText,
  waitingLines,
  type CardRef,
  type Cell,
  type Impulse,
  type KRole,
  type Measure,
  type Role,
  type WatchRow,
  type Words,
} from './impulse/sunum'
import { FitValue } from '../../../components/layout/FitValue'

export const ROLE_TEXT: Readonly<Record<Role, string>> = { soluk: 'text-amber-dim', amber: 'text-gold', veri: 'text-data', metin: 'text-fg', zarar: 'text-ember' }
export const KROLE_TEXT: Readonly<Record<KRole, string>> = { metin: 'text-fg', soluk: 'text-amber-dim', veri: 'text-data', kazanc: 'text-amber', zarar: 'text-ember', vurgu: 'text-amber' }
// React keys / row hooks of the two scorecard tables (not text).
const TABLE_KEY = { pick: 'pick', mkt: 'mkt' } as const
export const LABEL = 'truncate text-[10px] tracking-[0.15em] text-amber-dim'
export const useWords = (): Words => {
  useTranslation('train')
  return appWords(lang())
}

/** Pilot `.sym-tabs` (the P03 role, the shared Tabs widget): three equal columns; the chart's symbol has the accent edge. */
export function SymbolTabs({ symbols, cards, forming, m, shown, onSelect, w }: { symbols: readonly string[]; cards: readonly CardRef[]; forming: Readonly<Record<string, Measure>>; m: number; shown: string | null; onSelect: (s: string) => void; w: Words }) {
  const items = symbols.map((s) => {
    const x = tab(s, cards, forming[s] ?? null, m, w.lang)
    return { id: s, label: s, word: tabWord(x, w), wordClass: ROLE_TEXT[tabRole(x)] }
  })
  return <Tabs items={items} shown={shown} onSelect={onSelect} />
}

/** Pilot :124-128 — RANGE UNIT (data) · PRICE · AVG VOLUME (data), big value; no row → «—» muted. */
export function Triple({ row, w }: { row: WatchRow | null; w: Words }) {
  const v = tripleText(row, w.lang)
  const col = (label: string, value: string | null, cls: string) => (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className={LABEL}>{label}</span>
      <FitValue className={`text-lg font-bold tabular-nums ${value == null ? 'text-amber-dim' : cls}`}>{value ?? DASH}</FitValue>
    </div>
  )
  return (
    <div className="flex items-start gap-3" data-p16-triple>
      {col(w.t('p16.aralikBirim'), v.unit, 'text-data')}
      {col(w.t('p15.fiyat'), v.price, 'text-fg')}
      {col(w.t('p16.ortHacim'), v.volume, 'text-data')}
    </div>
  )
}

/** Label left, value right (+ the data ✓ when the condition held — pilot «✓»). */
export function MeasureRow({ label, value, tick = false }: { label: string; value: string; tick?: boolean }) {
  return (
    <div className="flex items-baseline gap-2" data-p16-measure>
      <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className="flex-1" />
      <span className={`shrink-0 text-xs tabular-nums ${value === DASH ? 'text-amber-dim' : 'text-fg'}`}>{value}</span>
      {tick && (
        <svg aria-hidden data-p16-tick viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-data" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M2 6.5 5 9.5 10 3" />
        </svg>
      )}
    </div>
  )
}

/** «This candle» body (pilot :131-142): three condition rows · the note · LAST IMPULSES. */
export function ThisCandle({ measure, rangeK, volK, bodyMin, impulses, w }: { measure: Measure | null; rangeK: number | null; volK: number | null; bodyMin: number | null; impulses: readonly Impulse[]; w: Words }) {
  const s = measureRows(measure, rangeK, volK, bodyMin, w.lang)
  return (
    <div className="flex flex-col gap-1.5" data-p16-this-candle>
      <MeasureRow label={w.t('p16.sart.aralik')} value={s.aralik} tick={s.aralikTik} />
      <MeasureRow label={w.t('p16.sart.hacim')} value={s.hacim} tick={s.hacimTik} />
      <MeasureRow label={w.t('p16.sart.govde')} value={s.govde} tick={s.govdeTik} />
      <p className="text-xs text-amber-dim">{w.t('p16.olcuNotu')}</p>
      <LastImpulses impulses={impulses} w={w} />
    </div>
  )
}

/** Pilot `.defter.d3` (:719-725): LAST IMPULSES · PATH · CANDLE — «hh:mm BTC ↑» · the path's short word · the server's j.
 *  An uncalled impulse or one whose path is awaited is muted. */
export function LastImpulses({ impulses, w, timeZone }: { impulses: readonly Impulse[]; w: Words; timeZone?: string }) {
  return (
    <div className="flex flex-col gap-1" data-p16-last={impulses.length}>
      {/* issue 446 (iOS SKDefterIzgarasi): one grid, every column at its natural width (no fixed 56 pt / w-14), the first flexible. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2 gap-y-1">
        <span className={LABEL}>{w.t('p16.sonItkiler')}</span>
        <span className="text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p16.tablo.yol')}</span>
        <span className="text-right text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p16.tablo.mum')}</span>
        {impulses.map((i) => (
          <div key={`${i.sembol}${i.mumMs}`} className="contents text-xs">
            {/* «hh:mm BTC ↑» one reading unit (time + coin + direction not split). */}
            <span className="min-w-0 truncate text-xs tabular-nums text-fg">{impulseText(i, timeZone)}</span>
            <span className={`text-xs ${ROLE_TEXT[impulseRole(i)]}`}>{pathShort(i.yol, w)}</span>
            <span className="text-right text-xs tabular-nums text-amber-dim">{candleCell(i, w.lang)}</span>
          </div>
        ))}
      </div>
      {impulses.length === 0 && <span className={LABEL}>{w.t('p16.itkiYok')}</span>}
    </div>
  )
}

// ═══ frames 4–5 · the scorecard section (iOS SKP16Karnesi) ═══════════════════════════════════════════════════════════
type Preview = Parameters<typeof marketOf>[0]
/** A valid round place (positive integers, Server `gecerliTurYeri` · iOS SKTrainTurYeri); else null. */
export function placeOf(v: unknown): { turNo: number; yer: number } | null {
  if (v == null || typeof v !== 'object') return null
  const { turNo, yer } = v as Record<string, unknown>
  return Number.isSafeInteger(turNo) && Number.isSafeInteger(yer) && (turNo as number) >= 1 && (yer as number) >= 1 ? { turNo: turNo as number, yer: yer as number } : null
}

/** The scorecard section: the preview's market paths are read once while the campaign is open (Server CAMPAIGN_CLOSED on an
 *  ended one → «—»); unreadable → the table stays «—» (nothing made up). */
export function P16Scorecard({ lesson, campaign, scorecard }: PatternScorecardProps) {
  const w = useWords()
  const open = campaign.state === 'ACIK'
  const [preview, setPreview] = useState<Preview>(null)
  useEffect(() => {
    if (!open) return
    const c = new AbortController()
    void fetchPreview(campaign.id, {}, readPreview, c.signal).then((r) => {
      if (!c.signal.aborted && r.ok) setPreview(r.data)
    })
    return () => c.abort()
  }, [campaign.id, open])
  // iOS SKKarne: the latest round place the server wrote (`gorunurDurum.turYeri`, kept on a VOID too) · ROUND (≥ 1) · the
  // VOID rounds' `sonuc.void` (read, no count; a round without one says no reason).
  const rounds = campaign.rounds.filter((r) => r.pattern === 'itki')
  const place = [...rounds].reverse().map((r) => placeOf(r.visible?.turYeri)).find((p) => p != null) ?? null
  const size = lesson.constants.ROUND?.value
  const roundSize = typeof size === 'number' && Number.isFinite(size) && size >= 1 ? Math.trunc(size) : null
  const voidReasons = rounds.flatMap((r) => (r.state === 'VOID' && typeof r.result?.void === 'string' ? [r.result.void] : []))
  return <P16ScorecardView scorecard={scorecard} open={open} market={open ? marketOf(preview) : null} place={place} roundSize={roundSize} voidReasons={voidReasons} w={w} />
}

export function P16ScorecardView({ scorecard, open, market, place, roundSize, voidReasons, w }: { scorecard: Record<string, unknown>; open: boolean; market: Record<string, unknown> | null; place: { turNo: number; yer: number } | null; roundSize: number | null; voidReasons: readonly string[] | null; w: Words }) {
  const k4 = frame4(scorecard, market, place, roundSize, voidReasons, w)
  const k5 = frame5(scorecard, w)
  const waiting = waitingLines(open, scorecard, w)
  const head = (title: string, badge: string) => (
    <div className="flex items-center gap-2">
      <span className="min-w-0 truncate text-xs text-fg">{title}</span>
      <span className="flex-1" />
      <span className="shrink-0 rounded-sm border border-line px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-amber-dim">{badge}</span>
    </div>
  )
  // Pilot `.defter` grid → iOS SKDefterIzgarasi (issue 446): one grid per table, every column at its natural width (no fixed
  // w-12 / w-16), the first cell flexible on the left, the rest right-aligned (P15 / P18 one role).
  const table = (columns: readonly string[], rows: readonly (readonly Cell[])[], key: string) => (
    <div className="grid items-baseline gap-x-1.5 gap-y-1" style={{ gridTemplateColumns: `minmax(0,1fr) repeat(${Math.max(0, columns.length - 1)}, auto)` }}>
      {grid(asHead(columns), true)}
      {rows.map((r, i) => grid(r, false, `${key}${i}`))}
    </div>
  )
  const grid = (cells: readonly Cell[], head = false, key?: string) => (
    <div key={key} className="contents" data-p16-grid-row={key}>
      {cells.map((c, i) => (
        <span
          key={i}
          className={`${i === 0 ? 'min-w-0 truncate text-[10px] tracking-[0.15em]' : `text-right tabular-nums ${head ? 'text-[10px] tracking-[0.15em]' : 'text-xs'}`} ${head ? 'text-amber-dim' : KROLE_TEXT[c.role]}`}
        >
          {c.text}
        </span>
      ))}
    </div>
  )
  const row = (r: { label: string; value: Cell }, key: string) => (
    <div key={key} className="flex items-baseline gap-2">
      <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{r.label}</span>
      <span className="flex-1" />
      <span className={`shrink-0 text-xs tabular-nums ${KROLE_TEXT[r.value.role]}`}>{r.value.text}</span>
    </div>
  )
  const asHead = (xs: readonly string[]): Cell[] => xs.map((text) => ({ text, role: 'soluk' }))
  return (
    <div className="flex flex-col gap-2" data-p16-scorecard={k5.done ? 'done' : 'running'}>
      <section className="flex flex-col gap-1" data-p16-calls>
        {head(k4.callsTitle, k4.roundBadge)}
        {table(k4.pickColumns, k4.pickRows, TABLE_KEY.pick)}
        {k4.totals.map((r, i) => row(r, `sum${i}`))}
        {k4.notes.map((n) => (
          <p key={n} className="text-xs text-amber-dim" data-p16-note>
            {n}
          </p>
        ))}
      </section>
      <section className="flex flex-col gap-1" data-p16-market={market ? 'on' : 'empty'}>
        {head(k4.marketTitle, k4.marketBadge)}
        {table(k4.marketColumns, k4.marketRows, TABLE_KEY.mkt)}
      </section>
      <div className="h-px bg-line" />
      <section className="flex flex-col gap-1" data-p16-round>
        <span className="truncate text-xs text-fg">{k5.title}</span>
        {/* Pilot frame 5 `.uc`: three big values, the label on top (P10 precedent). issue 451 (iOS SKBuyukUclu): when the three do
            not fit side by side they go one under another; a label wraps, never cut («LAZY HI…»). */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] items-start gap-1.5 pb-1">
          {k5.triple.map((s) => (
            <div key={s.label} className="flex min-w-0 flex-col gap-0.5">
              <span className="break-words text-[10px] tracking-[0.15em] text-amber-dim">{s.label}</span>
              <FitValue className={`text-lg font-bold tabular-nums ${KROLE_TEXT[s.value.role]}`}>{s.value.text}</FitValue>
            </div>
          ))}
        </div>
        <span className="truncate text-xs text-fg">{k5.cardTitle}</span>
        {k5.card.map((s, i) =>
          s.wide ? (
            // Pilot `.genis` (:828): the value under its label, full line — the TR «NO · …» line does not fit one line.
            <div key={`card${i}`} className="flex flex-col gap-0.5" data-p16-wide>
              <span className={LABEL}>{s.label}</span>
              <span className={`text-xs ${KROLE_TEXT[s.value.role]}`}>{s.value.text}</span>
            </div>
          ) : (
            row(s, `card${i}`)
          ),
        )}
        {k5.empty && <p className="text-xs text-amber-dim">{k5.empty}</p>}
        {waiting && <CharacterLine second={waiting[1]}>{waiting[0]}</CharacterLine>}
      </section>
    </div>
  )
}

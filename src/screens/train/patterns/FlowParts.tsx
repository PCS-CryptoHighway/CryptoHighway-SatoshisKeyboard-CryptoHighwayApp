// TRAIN · P18 `akis` parts — the web twins of iOS SKP18FarkSeridi (the cumulative delta strip, SVG), SKP18PiyasaTablosu
// (frame 4 «Market readings», drawn from the server's preview) and SKP18Karnesi (frame 5, the round section of the
// scorecard). Every number is the server's (flow/sunum.ts); these only draw.
import { useEffect } from 'react'
import { useTranslation } from '../../../i18n'
import { lang } from '../parts'
import type { PatternScorecardProps } from '../scorecard/byPattern'
import { sentenceText } from '../scorecard/TeacherLine'
import {
  DASH,
  READINGS,
  appWords,
  hitText,
  lazyText,
  marketCount,
  pickText,
  readScorecard,
  readingName,
  shareText,
  stripGeometry,
  voidNote,
  wholeText,
  type Preview,
  type Role,
  type StripPoint,
  type Words,
} from './flow/sunum'
import { clearChoice } from './flow/secim'

export const ROLE_TEXT: Readonly<Record<Role, string>> = { vurgu: 'text-amber', amber: 'text-gold', veri: 'text-data', zarar: 'text-ember', soluk: 'text-amber-dim', metin: 'text-fg', kazanc: 'text-amber' }
const LABEL = 'truncate text-[10px] tracking-[0.15em] text-amber-dim'
export const useWords = (): Words => {
  useTranslation('train')
  return appWords(lang())
}

/** Label left, value right; a long value wraps under its label at 375 px (W-4 rule). */
export function Row({ label, value, role = 'metin' }: { label: string; value: string; role?: Role }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2" data-p18-row>
      <span className="text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className="flex-1" />
      <span className={`shrink-0 text-xs tabular-nums ${value === DASH ? 'text-amber-dim' : ROLE_TEXT[role]}`}>{value}</span>
    </div>
  )
}

const STRIP_W = 1000
const STRIP_H = 64
/** The cumulative delta strip (pilot frames 2–3): 0 dashed, the server's «no push» band, the line broken at a hole. The
 *  right word: FILLING while the window runs, else BREAK when a hole is in it. No animation (redrawn on every refresh). */
export function DeltaStrip({ points, band, axis, winMs, state, w }: { points: readonly StripPoint[]; band: { alt: number; ust: number } | null; axis: [number, number] | null; winMs: number | null; state: string | null; w: Words }) {
  const g = stripGeometry(points, band, axis, winMs, STRIP_W, STRIP_H)
  const right = state ?? (g.broken ? w.t('p18.kesik') : null)
  return (
    <div className="flex flex-col gap-1" data-p18-strip={g.d ? 'on' : 'empty'}>
      <div className="flex items-baseline gap-2">
        <span className={LABEL}>{w.t('p18.birikimliFark')}</span>
        <span className="flex-1" />
        {right && <span className={LABEL} data-p18-strip-state>{right}</span>}
      </div>
      <svg viewBox={`0 0 ${STRIP_W} ${STRIP_H}`} preserveAspectRatio="none" className="h-16 w-full rounded-md bg-panel-deep/50" aria-hidden="true">
        {g.band && <rect x={0} y={g.band.y} width={STRIP_W} height={g.band.h} className="fill-amber-dim" fillOpacity={0.12} data-p18-band />}
        <line x1={0} x2={STRIP_W} y1={g.zeroY} y2={g.zeroY} className="stroke-line" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        {g.d && <path d={g.d} fill="none" className="stroke-amber" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  )
}

/** Frame 4 «Market readings» (iOS SKP18PiyasaTablosu): READING · N · SHARE (+ a BREAK row only when there is one) and the
 *  badge «n WINDOWS · 3 COINS» (n = full windows). N is a COUNT of the server's verdict rows; SHARE is the server's
 *  `piyasaPayi`. Unreadable (OFFLINE · an older Server) → every value «—». */
export function MarketTable({ preview, w }: { preview: Preview | null; w: Words }) {
  const c = marketCount(preview?.piyasa)
  // issue 446 follow-up (iOS SKDefterIzgarasi, the P15 / P16 scorecard role): one grid, every column at its natural width
  // (no fixed w-16 — «N SHARE» never touch), the first cell flexible on the left, the rest right-aligned.
  const row = (cells: [string, string, string], roles: [Role, Role, Role], head = false, key?: string) => (
    <div key={key} className="contents" data-p18-market-row={key}>
      <span className={`min-w-0 truncate text-[10px] tracking-[0.15em] ${ROLE_TEXT[roles[0]]}`}>{cells[0]}</span>
      <span className={`text-right tabular-nums ${head ? 'text-[10px] tracking-[0.15em]' : 'text-xs'} ${ROLE_TEXT[roles[1]]}`}>{cells[1]}</span>
      <span className={`text-right tabular-nums ${head ? 'text-[10px] tracking-[0.15em]' : 'text-xs'} ${ROLE_TEXT[roles[2]]}`}>{cells[2]}</span>
    </div>
  )
  return (
    <section className="flex flex-col gap-1.5" data-p18-market={c ? 'on' : 'empty'}>
      {/* issue 443: the label is never cut; when label + counter badge do not fit side by side the badge goes under it. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="whitespace-nowrap text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p18.defter.piyasa')}</span>
        <span className="flex-1" />
        <span className="shrink-0 rounded-sm border border-line px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-amber-dim">{c ? w.plural('p18.sayac', c.tam, { p1: wholeText(c.tam, w.lang) }) : DASH}</span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-1.5 gap-y-1.5">
        {row([w.t('p18.tablo.okuma'), 'N', w.t('p16.tablo.pay')], ['soluk', 'soluk', 'soluk'], true)}
        {READINGS.map((o) => {
          const n = c?.okuma[o] ?? null
          return row([readingName(o, w), n == null ? DASH : wholeText(n, w.lang), shareText(preview?.piyasaPayi?.[o], w.lang)], ['metin', (n ?? 0) > 0 ? 'metin' : 'soluk', 'soluk'], false, o)
        })}
        {c && c.kesik > 0 && row([w.t('p18.kesik'), wholeText(c.kesik, w.lang), DASH], ['vurgu', 'metin', 'soluk'], false, 'kesik')}
      </div>
    </section>
  )
}

/** Frame 5 · the round section (iOS SKP18Karnesi): HIT RATE (hit / counted, two numbers) · LAZY PICK · ROUND WON (only when the
 *  server wrote it) · your reads (n · hits) ↔ the market's · NOT PICKED · VOID + its footnotes · EXPIRED badge + the server's
 *  period line. The lesson part shows only through its sentence (its title word is not in the catalog). */
export function P18Scorecard({ campaign, scorecard }: PatternScorecardProps) {
  const w = useWords()
  // X210: a finished run shows this scorecard, not the pattern — its NEXT choice record goes here too.
  useEffect(() => clearChoice(campaign.id, campaign.state === 'ACIK'), [campaign.id, campaign.state])
  return <P18ScorecardView scorecard={scorecard} open={campaign.state === 'ACIK'} w={w} />
}
export function P18ScorecardView({ scorecard, open, w }: { scorecard: Record<string, unknown>; open: boolean; w: Words }) {
  const k = readScorecard(scorecard)
  const t = k?.tur
  const note = (s: string) => <p className="text-xs text-amber-dim">{s}</p>
  return (
    <div className="flex flex-col gap-1.5" data-p18-scorecard={k ? 'on' : 'empty'}>
      {/* issue 454 (iOS SKKarneBasligi, the P10 / P15 / P16 round-summary heading role): body text, not the bold card title;
          it wraps, never cut; the badge at its natural width. */}
      <div className="flex items-baseline gap-2" role="heading" aria-level={3}>
        <span className="min-w-0 break-words text-xs text-fg">{w.t('p18.karne.baslik')}</span>
        <span className="flex-1" />
        {t?.rozet === 'SURESI_DOLDU' && <span className="shrink-0 rounded-sm border border-line px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-amber-dim" data-p18-expired>{w.t('durum.suresiDoldu')}</span>}
      </div>
      {!t ? (
        <p className="text-xs text-amber-dim">{DASH}</p>
      ) : (
        <>
          {t.sayilan === 0 && open && note(w.t('p18.karne.bos'))}
          {open && note(w.t('p18.karne.sayilan', { p1: wholeText(t.sayilan, w.lang) }))}
          <Row label={w.t('p18.isabetOrani')} value={hitText(t.isabet, t.sayilan, w.lang)} />
          <Row label={w.t('p16.karne.tembelSecim')} value={lazyText(t.tembel, w)} />
          {t.kazandi != null && <Row label={w.t('p10.karne.kazandi')} value={w.t(t.kazandi ? 'p10.karne.evet' : 'p10.karne.hayir')} role={t.kazandi ? 'kazanc' : 'soluk'} />}
          {/* issue 454: the table headings take the same heading role (not the grey label). */}
          <span className="break-words pt-1 text-xs text-fg" role="heading" aria-level={4}>{w.t('p18.defter.okuma')}</span>
          {READINGS.map((o) => (
            <Row key={`s${o}`} label={readingName(o, w)} value={pickText(t.secim[o], w)} role={t.secim[o].n > 0 ? 'metin' : 'soluk'} />
          ))}
          <span className="break-words pt-1 text-xs text-fg" role="heading" aria-level={4}>{w.t('p18.defter.piyasa')}</span>
          {READINGS.map((o) => (
            <Row key={`p${o}`} label={readingName(o, w)} value={wholeText(t.piyasa[o], w.lang)} role={t.piyasa[o] > 0 ? 'metin' : 'soluk'} />
          ))}
          <Row label={w.t('p03.secilmedi')} value={wholeText(t.secilmedi, w.lang)} role="soluk" />
          <Row label={w.t('p12.void')} value={wholeText(t.void.n, w.lang)} role="soluk" />
          {t.void.nodata > 0 && note(voidNote('nodata', w))}
          {t.void.offline > 0 && note(voidNote('offline', w))}
          {t.sureSatiri && sentenceText(t.sureSatiri, {}) && note(sentenceText(t.sureSatiri, {})!)}
        </>
      )}
    </div>
  )
}

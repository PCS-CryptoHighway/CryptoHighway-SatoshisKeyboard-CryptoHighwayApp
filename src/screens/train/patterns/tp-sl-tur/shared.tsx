import { useEffect, useState } from 'react'
import { fmtDecimalString, fmtMultiplier, fmtNumber, fmtSignedUsd, fmtUsd, type MoneyLang } from '@ch/sk-core/core/format'
import { i18n, useTranslation } from '../../../../i18n'
import { upper } from '../../../../i18n/caps'
import { roundEnded, type Campaign, type Round } from '../../../../api/train'
import type { TpSlGorunurDurum } from '../../../../api/train-sozlesme'
import { readVisible } from '../../../../api/train/tp-sl-tur'
import { useFeedStatus } from '../../../../store/prices'
import { palette } from '../../../../theme/palette'
import type { TrainLine } from '../../chart/TrainChart'
import { Countdown } from '../../LessonPlayer'
import { Line, Row, dollarsOf, lang, usdOf } from '../../parts'
import { LiveResultRows, PlanRows, elapsedSeconds, priceText, timesAtr } from './P01Parts'
import { moneyRole, multipleClass } from './yon'

// TRAIN · what the tp-sl-tur kips share (iOS SKKalipTpSlTur «Ortak»): the running round, its lines, its rows. P01 and P05
// draw them; each kip's own decision lives in its file (P01.tsx · P05.tsx).

export const runningRound = (c: Campaign): Round | null => [...c.rounds].reverse().find((r) => r.pattern === 'tp-sl-tur' && !roundEnded(r.state)) ?? null
export const visibleOf = (r: Round | null): TpSlGorunurDurum | null => (r ? readVisible(r.visible) : null)
export const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
export const count = (n: number) => fmtNumber(n, lang(), { min: 0, max: 0 })
// P05's flag (the server's decision `karar.isaret`), or null.
export const flagOf = (r: Round | null): Record<string, unknown> | null => {
  const i = r?.decision.isaret
  return i && typeof i === 'object' && !Array.isArray(i) ? (i as Record<string, unknown>) : null
}

// On screen + the tab in front (iOS `gorunur && onde`): a view asks the server only then.
export function useOnScreen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false)
  const [front, setFront] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    const el = ref.current
    const onVis = () => setFront(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVis)
    let io: IntersectionObserver | null = null
    if (el && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((es) => setSeen(es.some((e) => e.isIntersecting)), { threshold: 0.05 })
      io.observe(el)
    } else setSeen(true)
    return () => {
      io?.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
  return seen && front
}

// The level lines (iOS SKTrainRolSunum.tpSlCizgileri · Blok 535-a role table): ENTRY solid data · TP dashed gold · SL dotted
// loss · P05's flag close dashed gold and the stop-to-be dotted loss · the let-go price dotted muted. The label is a catalog
// key (KARAR 122: no fixed EN title): the Terminal chart's own line keys and the Train lines' own words.
type Level = 'entry' | 'tp' | 'sl' | 'flag' | 'start' | 'pass'
const LEVEL: Readonly<Record<Level, { color: string; style: TrainLine['style']; lineKey: string }>> = {
  entry: { color: palette.data, style: 'solid', lineKey: 'terminalScreen:chart.line.ENTRY' },
  tp: { color: palette.gold, style: 'dashed', lineKey: 'terminalScreen:chart.line.TP' },
  sl: { color: palette.ember, style: 'dotted', lineKey: 'terminalScreen:chart.line.SL' },
  flag: { color: palette.gold, style: 'dashed', lineKey: 'train:p02.kural.kapanis' },
  start: { color: palette.ember, style: 'dotted', lineKey: 'terminalScreen:chart.line.SL' },
  pass: { color: palette.accentDim, style: 'dotted', lineKey: 'train:p05.birak' },
}
export type LevelInput = { faz: string | null; giris: number | null; tp: number | null; sl: number | null; birak: number | null; flag: number | null; start: number | null }
/** iOS tpSlCizgileri: let go → only the let-go line · otherwise entry · TP · SL, and in the flag phase the flag close + the
 *  stop the entry would take. Only the server's prices. */
export function tpSlLevels(o: LevelInput): Array<{ level: Level; price: number }> {
  const ok = (x: number | null): x is number => x != null && Number.isFinite(x)
  if (o.faz === 'birak') return ok(o.birak) ? [{ level: 'pass', price: o.birak }] : []
  const c: Array<{ level: Level; price: number }> = []
  if (ok(o.giris)) c.push({ level: 'entry', price: o.giris })
  if (ok(o.tp)) c.push({ level: 'tp', price: o.tp })
  if (ok(o.sl)) c.push({ level: 'sl', price: o.sl })
  if (o.faz === 'isaret') {
    if (ok(o.flag)) c.push({ level: 'flag', price: o.flag })
    if (ok(o.start)) c.push({ level: 'start', price: o.start })
  }
  return c
}
export const chartLines = (levels: ReadonlyArray<{ level: Level; price: number }>, t: (k: string) => string): TrainLine[] =>
  levels.map(({ level, price }) => ({ id: `train.${level}`, price, color: LEVEL[level].color, style: LEVEL[level].style, title: t(LEVEL[level].lineKey) }))

// The side badge (P02 SideBadge's look: a filled data / loss chip).
export function SideBadge({ long }: { long: boolean }) {
  const { t } = useTranslation('trainScreen')
  return <span className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink ${long ? 'bg-data' : 'bg-ember'}`}>{long ? t('long') : t('short')}</span>
}

// The running round (iOS acikTurSatirlari): side · symbol · P05's position end (the server's `bitisMs`) · the chosen steps
// (`karar`) · ATR · the entry fill (price · size · fee) · the locked plan · the LIVE RESULT (P05: its own road) · P05 let go:
// AFTER YOU LET GO (the server's ATR multiple) — every number the server wrote.
export function OpenRound({ round, visible: g, atrN }: { round: Round; visible: TpSlGorunurDurum | null; atrN: number | null }) {
  const { t } = useTranslation('train')
  const fill = round.fills[0] ?? null
  const flag = flagOf(round)
  const [tp, sl] = [num(round.decision.tpAtr), num(round.decision.slAtr)]
  const atr = num(round.decision.atr) ?? num(flag?.atr)
  // I-P09c d1: an unknown side is not «long» — it falls to the flag's side.
  const long = g && (g.yon === 'LONG' || g.yon === 'SHORT') ? g.yon === 'LONG' : flag ? (num(flag.dir) ?? 0) > 0 : true
  const end = g?.bitisMs != null ? new Date(g.bitisMs).toISOString() : null
  const after = g?.faz === 'birak' ? (g.canli?.birakSonrasiAtr ?? null) : null
  return (
    <div className="flex flex-col gap-1.5" data-tpsl-open>
      <div className="flex items-center gap-2">
        <SideBadge long={long} />
        <span className="truncate text-xs text-fg">{round.symbol}</span>
        <span className="flex-1" />
        {end && <Countdown until={end} />}
      </div>
      {tp != null && <Row label={t('trainScreen:tp')} value={timesAtr(tp)} valueClass="text-gold" />}
      {sl != null && <Row label={t('trainScreen:sl')} value={timesAtr(sl)} valueClass="text-ember" />}
      {atr != null && atrN != null && <Row label={t('p02.kural.atr', { p1: count(atrN) })} value={priceText(atr)} />}
      {fill && (
        <>
          <Row label={t('trainScreen:entry')} value={Number.isFinite(Number(fill.price)) ? priceText(Number(fill.price)) : fill.price} valueClass="text-data" />
          <Row label={upper(t('trainScreen:size'))} value={fmtDecimalString(fill.amount, lang())} />
          <Row label={t('etiket.ucret', { p1: usdOf(fill.feeP1x) })} />
        </>
      )}
      {g?.plan && <PlanRows plan={g.plan} />}
      {g && (g.ders === 'P05' ? (g.canli == null || g.canli.acik != null) && <LiveResultRows open={g.canli?.acik ?? null} /> : <LiveResult visible={g} symbol={round.symbol} />)}
      {after != null && <Row label={t('p05.birakSonrasi')} value={`${fmtMultiplier(after, lang(), { min: 2, max: 2 })} ATR`} valueClass={multipleClass(after)} />}
    </div>
  )
}

// The running round's LIVE RESULT (P01 · P11; P11-PLAN §6 condition 2, «one role one word»): the server's `canli` → its numbers;
// none → this client's own feed tells which: live → «missed trades are being read from the record» (no number); not live →
// OFFLINE + «the round waits».
function LiveResult({ visible: g, symbol }: { visible: TpSlGorunurDurum; symbol: string }) {
  const { t } = useTranslation('train')
  const feed = useFeedStatus(symbol)
  if (g.canli) return g.canli.acik ? <LiveResultRows open={g.canli.acik} /> : null
  if (feed === 'live' || feed === 'lastTrade') return <Line>{t('p11.kayitOkunuyor')}</Line>
  return (
    <>
      <LiveResultRows open={null} />
      <Line>{t('p11.turBekler')}</Line>
    </>
  )
}

type Obj = Record<string, unknown>

// ── X181: the parts P11 and P12 share (moved from P11Parts; P12 imported them from there, W-12 «no copy») ──────────────
export const DASH = '—'

export type P11Words = { lang: MoneyLang; t: (key: string, values?: Record<string, string | number>) => string }
export const p11Words = (l: MoneyLang): P11Words => ({ lang: l, t: (key, values) => i18n.t(`train:${key}`, { ...values, lng: l }) })

export type P11Role = 'metin' | 'soluk' | 'veri' | 'zarar' | 'vurgu' | 'amber'
export type P11Cell = { text: string; role: P11Role }
export const EMPTY: P11Cell = { text: DASH, role: 'soluk' }

export const whole = (x: number, l: MoneyLang) => fmtNumber(x, l, { min: 0, max: 0 })

/** Signed $ of a P1X (pilot `sg`) and its role from the direction (the Train ledger's one rule). */
export const money = (p1x: number | null, l: MoneyLang = lang()): P11Cell =>
  p1x == null ? EMPTY : { text: pnlAt(p1x, l), role: moneyRole(p1x) }

// X198 (iOS SKSanalDolar.pnl): a value that prints zero at the cent is the unsigned «$0.00» (a fractional average: −0.4 P1X
// is not «+$0.00»).
export const pnlAt = (p1x: number, l: MoneyLang) => (moneyRole(p1x) === 'soluk' ? fmtUsd(0, l) : fmtSignedUsd(dollarsOf(p1x), l))

/** The ledger never draws more rows than this (a huge target from the server makes no loop). */
export const MAX_ROWS = 100
/** iOS `azamiSure`: the elapsed seconds stop here (a far entry moment from the server makes no trap; about 31 years). */
export const MAX_SECONDS = 1_000_000_000
export const openSeconds = (entryMs: number, nowMs: number) => Math.min(elapsedSeconds(entryMs, nowMs), MAX_SECONDS)

/** The running round's ledger row: the server's closed count `n` + 1 (not `tur.sira`: VOID spends a seq); beyond the target none. */
export function openRowNo(n: number | null, closed: number, target: number | null): number | null {
  const k = n != null && n >= 0 && Number.isInteger(n) && n < MAX_ROWS ? n : closed
  const row = k + 1
  if (target != null && row > Math.min(target, MAX_ROWS)) return null
  return row <= MAX_ROWS ? row : null
}

/** S2 · the waiting line (KARAR 141 `.karakter`): only while the campaign runs and the server wrote no sentence yet. */
export function waitingLine(o: { campaignOpen: boolean; scorecard: Obj | null; roundsDone: number; target: number | null }, w: P11Words): string | null {
  const said = Array.isArray(o.scorecard?.cumle) && (o.scorecard.cumle as unknown[]).length > 0
  if (!o.campaignOpen || said || o.target == null) return null
  const h = whole(o.target, w.lang)
  return `${w.t('p01.karakter.bekliyor', { p1: h })}\n${w.t('p01.karakter.sayac', { p1: whole(o.roundsDone, w.lang), p2: h })}`
}

// Role → class (one table, iOS SKP11Karnesi.renk; TP gold, the X167 compare role is P06's and not used here).
export const ROLE_CLASS: Readonly<Record<P11Role, string>> = { metin: 'text-fg', soluk: 'text-amber-dim', veri: 'text-data', zarar: 'text-ember', vurgu: 'text-amber', amber: 'text-gold' }

/** One honest line that WRAPS (iOS SKYuzeyDurumu breaks long sentences; parts.tsx `Line` is one truncated line): P11's
 *  sentences («Locked. Only price closes this round. …») are longer than 375 px. */
export function StatusLine({ children, tone = 'dim' }: { children: React.ReactNode; tone?: 'dim' | 'loss' }) {
  return (
    <p role="status" className={`text-xs ${tone === 'loss' ? 'text-ember' : 'text-amber-dim'}`}>
      {children}
    </p>
  )
}

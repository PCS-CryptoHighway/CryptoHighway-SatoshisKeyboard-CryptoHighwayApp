import { useEffect, useState } from 'react'
import { fmtDecimalString, fmtMultiplier, fmtNumber } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../../i18n'
import { upper } from '../../../../i18n/caps'
import { roundEnded, type Campaign, type Round } from '../../../../api/train'
import type { TpSlGorunurDurum } from '../../../../api/train-sozlesme'
import { readVisible } from '../../../../api/train/tp-sl-tur'
import { useFeedStatus } from '../../../../store/prices'
import { palette } from '../../../../theme/palette'
import type { TrainLine } from '../../chart/TrainChart'
import { Countdown } from '../../LessonPlayer'
import { Line, Row, lang, usdOf } from '../../parts'
import { LiveResultRows, PlanRows, priceText, timesAtr } from './P01Parts'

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
      {after != null && <Row label={t('p05.birakSonrasi')} value={`${fmtMultiplier(after, lang(), { min: 2, max: 2 })} ATR`} valueClass={after > 0 ? 'text-data' : after < 0 ? 'text-ember' : 'text-amber'} />}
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

// TRAIN · the scale bar (iOS SKOlcekCubugu · R3 I1): the pilot's two bars in one —
//  · `ince` = `.sayac` (P03-T014:24-25): 4 px, line-colour ground, a countdown
//  · `orta` / `buyuk` = `.olcek` (P04-T013:32-36): 6 / 10 px, a 10% glow ground (the line colour × 0.4)
// The RATIO COMES FROM OUTSIDE (0…1, from the server's number — KARAR 146 · §3.11): the bar computes nothing, it only
// bounds it (no number → empty, overflow → 0…1). An optional threshold mark on the same scale. The value is written in
// the text beside it; the bar is decoration (hidden from assistive tech).
export type GaugeSize = 'ince' | 'orta' | 'buyuk'
export type GaugeRole = 'veri' | 'amber' | 'kazanc'
export const GAUGE_HEIGHT: Readonly<Record<GaugeSize, number>> = { ince: 4, orta: 6, buyuk: 10 }
// The fill's colour (iOS rdlVeri · rdlAmber · rdlKazanc on the default palette: 53EAFD · FFC24B · 2DD4A8).
export const GAUGE_FILL: Readonly<Record<GaugeRole, string>> = { veri: 'bg-data', amber: 'bg-gold', kazanc: 'bg-amber' }

/** The drawable ratio: no number → 0, then bounded to 0…1. */
export const gaugeRatio = (v: number | null | undefined): number => (v == null || !Number.isFinite(v) ? 0 : Math.min(1, Math.max(0, v)))
/** The threshold mark's place (0…1); no number → no mark. */
export const gaugeMark = (v: number | null | undefined): number | null => (v == null || !Number.isFinite(v) ? null : Math.min(1, Math.max(0, v)))

export function Gauge({ ratio, role = 'veri', size = 'ince', mark = null }: { ratio: number | null | undefined; role?: GaugeRole; size?: GaugeSize; mark?: number | null }) {
  const r = gaugeRatio(ratio)
  const m = gaugeMark(mark)
  return (
    <div aria-hidden className={`relative w-full overflow-hidden rounded-full ${size === 'ince' ? 'bg-line' : 'bg-line/40'}`} style={{ height: GAUGE_HEIGHT[size] }}>
      <div className={`h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none ${GAUGE_FILL[role]}`} style={{ width: `calc(100% * ${r})` }} />
      {m != null && <div className="absolute top-0 h-full w-[1.5px] bg-fg" style={{ left: `clamp(0px, calc(100% * ${m} - 0.75px), calc(100% - 1.5px))` }} />}
    </div>
  )
}

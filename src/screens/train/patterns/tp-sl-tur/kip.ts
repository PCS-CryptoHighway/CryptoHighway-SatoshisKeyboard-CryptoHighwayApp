import type { LessonDetail } from '../../../../api/train'
import { intervalOf } from '../../chart/sunum'

// TRAIN · pattern `tp-sl-tur` — which of its four lessons this is, read ONLY from the lesson's constants (iOS
// SKKalipTpSlTur `kip`, KARAR 149): the lesson's name is never read, so a lesson that takes this pattern tomorrow is drawn by
// what its constants say. The order is iOS's: P01 (`TP_SL_*`) · P11 (`STOP_*` + `TP_KAT` + `IVLER`) · P12 (`SL_ATR` ∧ `TP_KAT`
// ∧ `ELLE_KAPANIS` = 1, the others' names absent) · P05 (`FLAG_MS`). P11 is not named `TP_SL_*` on the Server so an older
// build does not draw it as P01 (iOS guard `sk_tpsl_kip_yok_p11`). Pure: no React, nothing computed but the server's grid.

// The stepper's grid: the server's MIN…MAX by STEP (a tolerance of step/1000 closes the last value) and the default's index.
export type Grid = { values: number[]; defaultIndex: number; step: number }
export type TpSlKip =
  | { kind: 'p01'; grid: Grid }
  | { kind: 'p11'; stop: Grid; intervals: string[]; defaultInterval: string; tpTimes: number }
  | { kind: 'p12' }
  | { kind: 'p05' }

type Constants = LessonDetail['constants']
const num = (c: Constants, k: string): number | null => {
  const v = c[k]?.value
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
const text = (c: Constants, k: string): string | null => {
  const v = c[k]?.value
  return typeof v === 'string' ? v : null
}

/** iOS `Array(stride(from: min, through: max + step / 1000, by: step))` + the default's index (not found → 0). */
export function grid(min: number, max: number, step: number, def: number | null): Grid | null {
  if (!(step > 0) || max < min) return null
  const values: number[] = []
  // Swift's floating-point stride counts by index (start + i × step, no running sum); the same doubles here.
  for (let v = min, i = 0; v <= max + step / 1000 && i < 10_000; v = min + ++i * step) values.push(v)
  if (!values.length) return null
  const found = def == null ? -1 : values.findIndex((v) => Math.abs(v - def) < step / 1000)
  return { values, defaultIndex: found < 0 ? 0 : found, step }
}

/** Same step of the grid (the server's echo against the choice; not a price). */
export const sameStep = (a: number, b: number, step: number) => Math.abs(a - b) < step / 1000

// P12's own constants and the others' distinctive names absent (P12-PLAN §3, the iOS kip condition, d1 E4); `TP_KAT` is shared.
export const P12_FORBIDDEN = ['TP_SL_MIN', 'TP_SL_MAX', 'TP_SL_ADIM', 'TP_SL_VARSAYILAN', 'FLAG_MS', 'STOP_MIN', 'STOP_MAX', 'STOP_ADIM', 'STOP_VARSAYILAN', 'IVLER'] as const
function p12(c: Constants): boolean {
  const sl = num(c, 'SL_ATR')
  const tp = num(c, 'TP_KAT')
  if (sl == null || tp == null || !(sl > 0) || !(tp > 0) || num(c, 'ELLE_KAPANIS') !== 1) return false
  return !P12_FORBIDDEN.some((k) => k in c)
}

export function tpSlKip(c: Constants): TpSlKip | null {
  const [min, max, step] = [num(c, 'TP_SL_MIN'), num(c, 'TP_SL_MAX'), num(c, 'TP_SL_ADIM')]
  if (min != null && max != null && step != null && step > 0 && max >= min) {
    const g = grid(min, max, step, num(c, 'TP_SL_VARSAYILAN'))
    return g ? { kind: 'p01', grid: g } : null
  }
  const [sMin, sMax, sStep, tpTimes, ivs] = [num(c, 'STOP_MIN'), num(c, 'STOP_MAX'), num(c, 'STOP_ADIM'), num(c, 'TP_KAT'), text(c, 'IVLER')]
  if (sMin != null && sMax != null && sStep != null && sStep > 0 && sMax >= sMin && tpTimes != null && ivs != null) {
    const stop = grid(sMin, sMax, sStep, num(c, 'STOP_VARSAYILAN'))
    // The candle list only from the server's string ("1m,15m"); intervals the chart doesn't know are dropped.
    const intervals = ivs.split(',').map((s) => s.trim()).filter((s) => intervalOf(s) != null)
    const iv = text(c, 'IV')
    const defaultInterval = iv != null && intervals.includes(iv) ? iv : intervals[0]
    return stop && defaultInterval ? { kind: 'p11', stop, intervals, defaultInterval, tpTimes } : null
  }
  if (p12(c)) return { kind: 'p12' }
  if (num(c, 'FLAG_MS') != null) return { kind: 'p05' }
  return null
}

// The kips this build plays (one line per kip slice, written at its landing; TRAIN-ESLIK R7). parts.tsx `playableLesson`
// reads it: START opens a tp-sl-tur campaign only for these, so a P05 · P11 · P12 campaign is never opened unplayable.
export const PLAYABLE_KIPS: ReadonlyArray<TpSlKip['kind']> = ['p01', 'p05']
export const tpSlPlayable = (c: Constants): boolean => {
  const k = tpSlKip(c)
  return k != null && PLAYABLE_KIPS.includes(k.kind)
}

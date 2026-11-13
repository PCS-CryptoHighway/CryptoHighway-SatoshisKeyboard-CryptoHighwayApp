import { fmtNumber } from '@ch/sk-core/core/format'
import { dollarsOf } from '../../parts'

// X191 (iOS: two gates, never a raw sign) — a value's direction role read from the digits it PRINTS:
//   P1X money → the cents it prints as dollars (iOS SKKarne.renk / renk(ortalama:) → skParaYonRengi(dolar)): an average
//               of 0.3 P1X prints «$0.00» and is soluk, not the gain colour;
//   a multiple (R · ATR) → its own two digits (iOS skParaYonRengi(a) for AFTER YOU LET GO, R): +0.30R stays veri.
// plus veri (text-data) · minus zarar (text-ember) · prints zero soluk (text-amber-dim, never the gain colour).
export type YonRolu = 'veri' | 'zarar' | 'soluk'
const printsZero = (x: number) => !Number.isFinite(x) || !/[1-9]/.test(fmtNumber(Math.abs(x), 'en', { min: 2, max: 2 }))
const role = (x: number): YonRolu => (printsZero(x) ? 'soluk' : x > 0 ? 'veri' : 'zarar')
const CLASS: Readonly<Record<YonRolu, string>> = { veri: 'text-data', zarar: 'text-ember', soluk: 'text-amber-dim' }

export const moneyRole = (p1x: number): YonRolu => role(dollarsOf(p1x))
/** X198 (iOS `SKSanalDolar.yon`): the PRINTED value's direction at the cent: −1 · 0 («$0.00») · +1. */
export const moneyDir = (p1x: number): -1 | 0 | 1 => { const r = moneyRole(p1x); return r === 'zarar' ? -1 : r === 'soluk' ? 0 : 1 }
export const moneyClass = (p1x: number | null) => (p1x == null ? CLASS.soluk : CLASS[moneyRole(p1x)])
export const multipleRole = (x: number): YonRolu => role(x)
export const multipleClass = (x: number | null) => (x == null ? CLASS.soluk : CLASS[multipleRole(x)])

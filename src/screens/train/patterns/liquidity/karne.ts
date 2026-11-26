// P07 round book + trace + scorecard, the pure layer (iOS SKP07KarneSunum, SKP07Karnesi.swift P07-SAF block; X170).
// The closed `likidite` round's book in the pilot P07-A017 frame 3 order (`ciz3` :431-454): title + FILLED time · one card
// per pair in the round's DISPLAY order (the round's `sembol`, not the group order) · the summary · the lock line · the
// frame 4 «Guess vs book» trace (guess and fill on the lesson's MERDIVEN log scale) · ROUND n/N DONE. The scorecard section
// is TOTAL SCORE (the server's `puanToplam` / `puanTavani`).
// NO MATH (KARAR 61): every number is the round result's (Server `LikiditeTurSonucu`) or the scorecard's; SLIP · FEE · TOTAL
// are the book's cents (`kaymaP1x` · `ucretP1x` · `toplamP1x`) turned into dollars, gross / net / break-even are the server's
// dollars. The one derivation is OFF BY's direction: the server's `kat` (= slip / guess) below 1 is written as its inverse
// «N x less» (pilot `kat()`; display, the same relation). A field absent → «—». tests/w-train-p07-karne.test.ts runs iOS's
// fixture (the Server S-P07 output on real Binance vector books) against the pilot's own screen text, EN + TR.
import { fmtMultiplier, fmtNumber, fmtPct, fmtPercent, fmtUsd, type MoneyLang } from '@ch/sk-core/core/format'
import { dollarsOf } from '../../parts'
import { axisLabel } from './sunum'

export type KarneRole = 'metin' | 'soluk' | 'veri' | 'zarar' | 'vurgu'
export type Part = { text: string; role: KarneRole }
export type BookRow = { label: string; parts: Part[] }
export type Trace = { guess: number; fill: number }
export type PairCard = { symbol: string; spread: string | null; score: Part; rows: BookRow[]; trace: Trace | null }
export type ScaleTick = { text: string; at: number }
export type RoundBook = { title: string; filled: string; pairs: PairCard[]; overview: BookRow[]; lock: string; done: string; scale: ScaleTick[] }
// The words: `t` reads a catalog key with i18next options (train namespace by default), `lang` the money language.
export type Words = { lang: MoneyLang; t: (key: string, opts?: Record<string, unknown>) => string }
export type RoundInput = { seq: number; symbol: string; targetRounds: number | null; campaignScores: readonly number[]; slipFloor: number | null; lockSec: number | null; steps: readonly number[]; timeZone?: string }

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
const cents = (v: unknown): number | null => {
  const n = num(v)
  return n != null && Number.isInteger(n) ? n : null
}
const whole = (n: number, l: MoneyLang) => fmtNumber(n, l, { min: 0, max: 0 })

// Unsigned percent (iOS SKSayi.yuzdeIsaretsiz): EN 0.059% · TR %0,059.
export const unsignedPct = (p: number, digits: number, l: MoneyLang) => fmtPercent(p, l, { min: digits, max: digits })
// Pilot `gstr(g)`: the guess negative, digits by size.
export const guessText = (g: number, l: MoneyLang) => fmtPct(-g, l, g < 0.01 ? 3 : g < 0.1 ? 2 : g < 1 ? 1 : 0)
// Pilot `kay(s, alt)`: below the floor «<0.001%»; book out «≥»; negative, digits by size (Server `kaymaDegeri`).
export function slipText(slip: number, out: boolean, floor: number, l: MoneyLang): string {
  if (slip < floor) return `<${unsignedPct(floor, 3, l)}`
  return (out ? '≥' : '') + fmtPct(-slip, l, slip < 0.01 ? 4 : slip < 0.1 ? 3 : 2)
}
// Pilot `kat(x)`: the server's `kat` ≥ 1 «N x more», < 1 its inverse «N x less»; ≥ 10 whole, below 1 digit; a slip
// under the floor on the «less» side carries «>».
export function offByText(kat: number, slip: number | null, floor: number, w: Words): string {
  const more = kat >= 1
  const k = more ? kat : 1 / kat
  if (!Number.isFinite(k)) return '—'
  const below = !more && (slip ?? 0) < floor ? '>' : ''
  const d = k >= 10 ? 0 : 1
  return `${below}${fmtMultiplier(k, w.lang, { min: d, max: d })} ${w.t(more ? 'p07.karne.fazla' : 'p07.karne.az')}`
}
// A price «$» + fixed digits (iOS SKSayi.fiyat).
const price = (v: number, digits: number, l: MoneyLang) => `$${fmtNumber(v, l, { min: digits, max: digits })}`
// Pilot `u3`: one-line rule — $100 and above without cents.
export function centsText(p1x: number, l: MoneyLang): string {
  const usd = dollarsOf(p1x)
  return Math.abs(usd) >= 100 ? price(usd, 0, l) : fmtUsd(usd, l)
}
// Pilot `fp(p)`: ≥ 1000 → 2 · ≥ 1 → 4 · ≥ 0.01 → 5 · else 7.
export const priceDigitsP07 = (f: number) => (f >= 1000 ? 2 : f >= 1 ? 4 : f >= 0.01 ? 5 : 7)
// Device clock hh:mm:ss (pilot `toTimeString().slice(0,8)`); the field absent → «—».
export function clock(ms: number | null, timeZone?: string): string {
  if (ms == null || !Number.isFinite(ms)) return '—'
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(ms))
}
// The lesson's MERDIVEN constant ("0.001,0.002,…,10") → steps; unreadable → empty (no trace is drawn).
export const ladderOf = (v: unknown): number[] =>
  typeof v === 'string'
    ? v
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n))
    : []

// The closed round's book (the summary rows are `overview`). Null when the result carries no pair.
export function roundBook(result: unknown, input: RoundInput, w: Words): RoundBook | null {
  const s = obj(result)
  const raw = Array.isArray(s?.semboller) ? s!.semboller : null
  if (!s || !raw) return null
  const bySym = new Map<string, Obj>()
  const serverOrder: string[] = []
  for (const v of raw) {
    const o = obj(v)
    const sym = str(o?.sym)
    if (!o || !sym) continue
    bySym.set(sym, o)
    serverOrder.push(sym)
  }
  if (bySym.size === 0) return null
  const l = w.lang
  // The display order is the round's `sembol` (S-P07 (a)); when it does not hold the same pairs, the server's order.
  const shown = input.symbol.split(',')
  const same = shown.length === serverOrder.length && new Set(shown).size === new Set(serverOrder).size && shown.every((x) => bySym.has(x))
  const order = same ? shown : serverOrder
  const floor = input.slipFloor ?? 0.001
  const ends = input.steps.filter((x) => x > 0)
  const lo = ends.length ? Math.log10(Math.min(...ends)) : null
  const hi = ends.length ? Math.log10(Math.max(...ends)) : null
  const at = (d: number): number | null => {
    if (lo == null || hi == null || !(hi > lo) || !Number.isFinite(d)) return null
    return Math.min(1, Math.max(0, (Math.log10(Math.max(d, Math.min(...ends))) - lo) / (hi - lo)))
  }
  const pairs: PairCard[] = order.flatMap((sym) => {
    const x = bySym.get(sym)
    if (!x) return []
    const g = num(x.g)
    const slip = num(x.slip)
    const out = bool(x.out) ?? false
    const kat = num(x.kat)
    const p = num(x.p)
    const sp = num(x.spread)
    const spread = sp == null ? null : `${w.t('trainScreen:p07.makas')} ${sp < floor ? `<${unsignedPct(floor, 3, l)}` : unsignedPct(sp, 3, l)}`
    const scoreRole: KarneRole = (p ?? 0) >= 85 ? 'veri' : (p ?? 0) >= 50 ? 'vurgu' : 'zarar'
    const score: Part = p != null && Number.isInteger(p) ? { text: w.t('trainScreen:p07.karne.puan', { count: p }), role: scoreRole } : { text: '—', role: 'soluk' }
    const lv = num(x.lv)
    const lvText = lv == null ? '—' : whole(lv, l)
    const fees = [x.kaymaP1x, x.ucretP1x, x.toplamP1x].map((v) => {
      const c = cents(v)
      return c == null ? '—' : centsText(c, l)
    })
    const got = num(x.got)
    const net = num(x.net)
    const be = obj(x.basabas)
    const bp = num(be?.p)
    const bd = num(be?.d)
    const rows: BookRow[] = [
      { label: w.t('p07.karne.tahminGercek'), parts: [{ text: g == null ? '—' : guessText(g, l), role: 'vurgu' }, { text: ' → ', role: 'metin' }, { text: slip == null ? '—' : slipText(slip, out, floor, l), role: 'zarar' }] },
      { label: w.t('p07.karne.sapma'), parts: [{ text: kat == null ? '—' : offByText(kat, slip, floor, w), role: 'metin' }] },
      { label: w.t('p07.karne.kademe'), parts: [{ text: out ? `${lvText} · ${w.t('p07.karne.defterBitti')}` : lvText, role: out ? 'zarar' : 'metin' }] },
      { label: w.t('p07.karne.kaymaUcretToplam'), parts: [{ text: fees.join(' · '), role: 'vurgu' }] },
      { label: w.t('p03.brutNet'), parts: [{ text: got == null ? '' : `${fmtUsd(got, l)} → `, role: 'metin' }, { text: net == null ? '—' : fmtUsd(net, l), role: 'veri' }] },
      { label: w.t('ikiplan.basaBasHareketi'), parts: [{ text: bp != null && bd != null ? `+${unsignedPct(bp, 2, l)} · +${price(bd, priceDigitsP07(bd), l)}` : '—', role: 'metin' }] },
    ]
    const ag = g == null ? null : at(g)
    const af = slip == null ? null : at(slip)
    return [{ symbol: sym, spread, score, rows, trace: ag != null && af != null ? { guess: ag, fill: af } : null }]
  })
  const score = num(s.puan)
  const cap = num(s.puanTavani)
  const right = bool(s.sira)
  const overview: BookRow[] = [
    { label: w.t('p07.karne.turPuani'), parts: [{ text: `${score == null ? '—' : whole(score, l)}/${cap == null ? '—' : whole(cap, l)}`, role: 'metin' }] },
    { label: w.t('p07.karne.sira'), parts: [right == null ? { text: '—', role: 'soluk' } : right ? { text: w.t('p07.karne.dogru'), role: 'veri' } : { text: w.t('p07.karne.yanlis'), role: 'zarar' }] },
  ]
  if (input.campaignScores.length) overview.push({ label: w.t('etiket.sefer'), parts: [{ text: input.campaignScores.map((n) => whole(n, l)).join(' · '), role: 'metin' }] })
  // X275: `seq` is the card number (karneTurNo — the strip's rule), not the server's `round.seq`.
  const n = String(input.seq)
  const target = input.targetRounds == null ? '—' : String(input.targetRounds)
  // W4: the trace axis is frame 2's axis in one form (sunum.ts `axisLabel`): EN `.01 · .1 · 1%` · TR `%0,01 · %0,1 · %1`.
  const marks = input.steps.filter((d) => d === 0.01 || d === 0.1 || d === 1)
  const scale = marks.flatMap((d) => {
    const a = at(d)
    return a == null ? [] : [{ text: axisLabel(d, d === marks[marks.length - 1], l), at: a }]
  })
  return {
    title: w.t('p07.karne.baslik', { p1: n }),
    filled: w.t('p07.karne.dolum', { p1: clock(num(s.dolumMs), input.timeZone) }),
    pairs,
    overview,
    lock: w.t('p07.karne.kilit', { p1: clock(num(s.kilitMs), input.timeZone), p2: input.lockSec == null ? '—' : whole(input.lockSec, l) }),
    done: w.t('p07.karne.tamam', { p1: n, p2: target }),
    scale,
  }
}

// The scorecard section: TOTAL SCORE (the server's `puanToplam` / `puanTavani`); the karne % and NET are the campaign's
// common rows, not written twice.
export function scorecardRows(k: unknown, w: Words): BookRow[] {
  const o = obj(k)
  const total = num(o?.puanToplam)
  const cap = num(o?.puanTavani)
  if (total == null || cap == null) return []
  return [{ label: w.t('p07.karne.toplamPuan'), parts: [{ text: `${whole(total, w.lang)}/${whole(cap, w.lang)}`, role: 'metin' }] }]
}

// TRAIN · P09 `rejim` — the scorecard's pure layer (frame 4 the round · frame 5 the read results), the web twin of iOS
// `SKP09KarneSunum` (SKP09Karnesi.swift, the P09-SAF block; I-P09b). Pinned to iOS's own guard (sk_p09_karne_guard.py: the
// pilot oracle `kahin`, the hand-read TR table, the broken-field and EXPIRED cases) on iOS's fixture (sk_p09_karne_fikstur.json,
// the Server's own `rejimEki.karne` on the real BTCUSDT 15m vector) by tests/w-train-p09-karne.test.ts.
// NO MATH (§3.11 · KARAR 61): every number is the scorecard's — the counts, both ends of a ratio (`dogru` · `puanlanan`), the
// ATR average and the box height are the server's. No division, sum or count here; only format. A field absent or not a
// number → «—»; with no read at all every value is «—» (the pilot's empty state).
import { fmtNumber } from '@ch/sk-core/core/format'
import type { Words } from './sunum'

export type Role = 'metin' | 'soluk' | 'veri' | 'kazanc' | 'zarar' | 'vurgu'
export type Cell = { text: string; role: Role }
export type Line = { label: string; value: string; role: Role }
/** One row of the pilot «Your reads» table: # · read · box (ATR) · result · right / wrong. */
export type ReadRow = [no: Cell, read: Cell, box: Cell, result: Cell, mark: Cell]
export type RoundPart = { title: string; reads: ReadRow[]; lines: Line[]; badge: Cell; note: string | null; allRounds: string }
export type LessonPart = { title: string; right: Cell; lines: Line[]; empty: string | null }

const DASH = '—'
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const n0 = (x: number, w: Words) => fmtNumber(x, w.lang, { min: 0, max: 0 })
/** iOS `SKSayi.fiyat(_, hane: 2)`: `$` in front (ASCII minus before it). */
const price2 = (x: number, w: Words) => {
  const s = fmtNumber(x, w.lang, { min: 2, max: 2 })
  return s.startsWith('-') ? `-$${s.slice(1)}` : `$${s}`
}

/** A catalog word, or null when the catalog lacks it (the key name or an empty text is never printed). */
const fromCatalog = (w: Words, key: string): string | null => {
  const m = w.t(key)
  return m === '' || m === key || m === `train:${key}` ? null : m
}
/** The pilot's SERI line key (`renderF4` :602) — drawn only with a real gold reward AND the key in the catalog. */
export const STREAK_LINE_KEY = 'p09.seriSatiri'
export const streakLine = (gold: number | null, w: Words): string | null => (gold == null ? null : fromCatalog(w, STREAK_LINE_KEY))

/** The result cell: the word is the result's NAME (pilot `stTxt`), the colour only rightness (frame 3's one rule, I-P09a d1
 *  D2; P09 closing ACIK-2: a TREND name on a wrong read was green). */
const STATE_KEY: Readonly<Record<string, string>> = { run: 'p09.durum.run', trend: 'p09.durum.trend', range: 'p09.durum.range', mixed: 'p09.durum.mixed', void: 'p09.durum.void' }
export function resultRole(st: string, right: unknown): Role {
  if (right === true) return 'kazanc'
  if (right === false) return 'zarar'
  return st === 'run' ? 'veri' : 'soluk'
}
export function resultCell(st: string, right: unknown, w: Words): Cell {
  const k = STATE_KEY[st]
  return k ? { text: w.t(k), role: resultRole(st, right) } : { text: DASH, role: 'soluk' }
}
/** Pilot `mark` (:589): right (up) · wrong (dn) · unscored «—» — in words (RDL: no raw ✓/✗ glyph). */
export function markCell(right: unknown, w: Words): Cell {
  if (right === true) return { text: w.t('p09.dogru'), role: 'kazanc' }
  if (right === false) return { text: w.t('p09.yanlis'), role: 'zarar' }
  return { text: DASH, role: 'soluk' }
}
/** READ RIGHT in the gain colour only with at least one right read («0 / 1» is not green, ACIK-2). */
export const rightRole = (right: number | null): Role => (right != null && right > 0 ? 'kazanc' : 'metin')

/** I-P09c: the EXPIRED round's line (`tur.sureSatiri` = `{anahtar: train:p09.sure.kapandi, degerler: {p1 read, p2 days}}`):
 *  both numbers the server's, the words the catalog's. Key, template or a number missing → null (no line). */
export function expiredLine(c: unknown, w: Words): string | null {
  const o = obj(c)
  if (text(o.anahtar) !== 'train:p09.sure.kapandi' || fromCatalog(w, 'p09.sure.kapandi') == null) return null
  const d = obj(o.degerler)
  const value = (name: string) => {
    const v = obj(d[name])
    const x = num(v.deger)
    return x == null ? null : fmtNumber(x, w.lang, { min: num(v.ondalik) ?? 0, max: num(v.ondalik) ?? 0 })
  }
  const p1 = value('p1')
  const p2 = value('p2')
  return p1 == null || p2 == null ? null : w.t('p09.sure.kapandi', { p1, p2 })
}

/** Z1: while the campaign runs, the scorecard only once a read exists (no empty card under the lock panel; «NO ROUND YET»
 *  is frame 4's own state). The count is the server's `tur.okunan`, only compared with zero. */
export const hasRead = (k: unknown): boolean => {
  const n = num(obj(obj(k).tur).okunan)
  return n != null && n > 0
}

/** Frame 4. `k` = the whole scorecard (`tur` · `ders`); `gold` the campaign's reward (not in the scorecard). */
export function roundPart(k: unknown, gold: number | null, w: Words): RoundPart {
  const t = obj(obj(k).tur)
  const all = obj(obj(obj(k).ders).tum)
  // Pilot `real = all.length > 0`: no read at all → every value «—».
  const real = (num(t.okunan) ?? 0) > 0
  const n = (x: number | null) => (real && x != null ? n0(x, w) : DASH)
  const ratio = (a: number | null, b: number | null) => (real && a != null && b != null && b > 0 ? `${n0(a, w)} / ${n0(b, w)}` : DASH)
  const yer = num(t.yer)
  const closed = num(t.kapanan)
  const size = num(t.boyu)
  const title = real && yer != null && closed != null && size != null ? w.t('p09.tur', { p1: n0(yer, w), p2: n0(closed, w), p3: n0(size, w) }) : w.t('p09.henuzTurYok')
  const reads: ReadRow[] = (Array.isArray(t.okumalar) ? t.okumalar : []).flatMap((v): ReadRow[] => {
    const z = obj(v)
    const no = num(z.n)
    const st = text(z.st)
    if (no == null || st == null) return []
    const decision = text(z.rejim)
    const h = num(z.yukseklikAtr)
    return [[
      { text: `#${n0(no, w)}`, role: st === 'run' ? 'veri' : 'soluk' },
      { text: decision === 'TREND' ? w.t('p09.karar.TREND') : decision === 'YATAY' ? w.t('p09.karar.YATAY') : DASH, role: 'soluk' },
      { text: h == null ? DASH : fmtNumber(h, w.lang, { min: 1, max: 1 }), role: 'metin' },
      resultCell(st, z.dogru, w),
      markCell(z.dogru, w),
    ]]
  })
  const hit = obj(t.isabet)
  const tr = obj(hit.trend)
  const ya = obj(hit.yatay)
  const atr = num(t.atrOrt)
  const lines: Line[] = [
    { label: w.t('p09.okunan'), value: n(num(t.okunan)), role: 'metin' },
    { label: w.t('p09.puanlanan'), value: n(num(t.puanlanan)), role: 'metin' },
    { label: w.t('p09.dogruOkuma'), value: ratio(num(t.dogru), num(t.puanlanan)), role: rightRole(num(t.dogru)) },
    { label: w.t('p09.isabet.trend'), value: ratio(num(tr.dogru), num(tr.toplam)), role: 'metin' },
    { label: w.t('p09.isabet.yatay'), value: ratio(num(ya.dogru), num(ya.toplam)), role: 'metin' },
    { label: w.t('p09.atrOrt'), value: real && atr != null ? price2(atr, w) : DASH, role: 'veri' },
  ]
  // Pilot :601: DAILY STREAK (up) · VOID (accent) · OPEN (muted) · EXPIRED (I-P09c) · no read → «—».
  let badge: Cell
  let note: string | null
  switch (real ? text(t.rozet) : null) {
    case 'SERI':
      badge = { text: w.t('etiket.seri'), role: 'kazanc' }
      note = streakLine(gold, w)
      break
    case 'VOID':
      badge = { text: w.t('p09.durum.void'), role: 'vurgu' }
      note = w.t('p09.seriYok')
      break
    case 'ACIK':
      badge = { text: w.t('p09.acik'), role: 'soluk' }
      note = w.t('p09.turKapanir')
      break
    case 'SURESI_DOLDU':
      badge = { text: fromCatalog(w, 'durum.suresiDoldu') ?? DASH, role: 'soluk' }
      note = expiredLine(t.sureSatiri, w)
      break
    default:
      // No read → the pilot's empty state; a read with an unknown badge (I-P09c): «—», no line (no «closes when…» lie).
      badge = { text: DASH, role: 'soluk' }
      note = real ? null : w.t('p09.turKapanir')
  }
  const ao = num(all.okunan)
  const ap = num(all.puanlanan)
  const ad = num(all.dogru)
  const allRounds = ao != null && ao > 0 && ap != null && ad != null ? w.t('p09.tumTurlarSatir', { p1: n0(ao, w), p2: n0(ap, w), p3: n0(ad, w) }) : DASH
  return { title, reads, lines, badge, note, allRounds }
}

/** Frame 5. `hazir` is the server's (≥ 3 scored reads); not ready → the four values «—» and the honest empty line. */
export function lessonPart(k: unknown, w: Words): LessonPart {
  const d = obj(obj(k).ders)
  const end = obj(d.bitis)
  const scored = num(d.puanlanan)
  const ready = d.hazir === true
  const n = (x: number | null) => (ready && x != null ? n0(x, w) : DASH)
  const p = scored == null ? DASH : n0(scored, w)
  const r = num(d.dogru)
  const atr = num(d.atrOrt)
  return {
    title: ready && scored != null ? w.plural('p09.cumleSonra', scored, { p1: p }) : w.t('p09.sonuclar'),
    right: ready && r != null && scored != null ? { text: `${n0(r, w)} / ${n0(scored, w)}`, role: rightRole(r) } : { text: DASH, role: 'soluk' },
    lines: [
      { label: w.t('p09.kutudaBiten'), value: n(num(end.yatay)), role: 'metin' },
      { label: w.t('p09.kutudanCikan'), value: n(num(end.trend)), role: 'metin' },
      { label: w.t('p09.durum.mixed'), value: n(num(end.kararsiz)), role: 'metin' },
      { label: w.t('p09.atrOrt'), value: ready && atr != null ? price2(atr, w) : DASH, role: 'veri' },
    ],
    empty: ready ? null : w.t('p09.cumleBos', { p1: p }),
  }
}

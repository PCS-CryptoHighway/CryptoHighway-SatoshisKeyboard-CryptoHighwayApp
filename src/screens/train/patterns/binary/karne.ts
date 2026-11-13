// TRAIN · P10 `ikili` — the scorecard's pure layer (frame 4 the correlation table + the guess ledger · frame 5 the round
// card), the web twin of iOS `SKP10KarneSunum` (SKP10Karnesi.swift, the P10-SAF block; I-P10b). Pinned to iOS's own guard
// (sk_p10_karne_guard.py: the pilot oracle `kahin`, the hand-read TR table `TR_ELLE`) on iOS's fixture
// (sk_p10_karne_fikstur.json, the Server's own `ikiliEki.karne`) by tests/w-x183-p10-karne.test.ts.
// NO MATH (§3.11 · KARAR 61): every number is the scorecard's — the r's, the average, the gap, hits, lazy hits, the rate,
// the counts. Here only format (the rate 0–1 → % unit change), the order and the first 6 rows (pilot `slice`). A field
// absent or not a number → «—» (muted).
import { fmtNumber, fmtPercent } from '@ch/sk-core/core/format'
import { ratePercent } from '../../ledger/sunum'
import { lockClock } from '../BinaryParts'
import type { Words } from '../regime/sunum'

export type Role = 'metin' | 'soluk' | 'veri' | 'kazanc' | 'zarar' | 'vurgu'
export type Cell = { text: string; role: Role }
/** A table row: the pair + 15 · 30 · 90 · 120 · AVG (AVG the data role, pilot `.orta.veri`). */
export type TableRow = { pair: string; cells: Cell[] }
/** A ledger row (pilot `.olay`): lock time · pair · `guess → measure` · result. */
export type LedgerRow = { time: string; pair: string; value: Cell; result: Cell; void: boolean }
export type Frame4 = { table: TableRow[]; tableEmpty: string | null; roundBadge: string; ledger: LedgerRow[]; ledgerEmpty: string | null; voidNote: string | null; hitRate: Cell; avgGap: Cell; void: Cell }
export type Frame5 = { done: boolean; scored: Cell; hits: Cell; lazy: Cell; avgGap: Cell; shortGap: Cell; won: Cell | null; badge: Cell | null; line: string | null }

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] | null => (Array.isArray(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** The table's and the ledger's row cap (pilot `slice(-6)` · `slice(0,6)`). */
export const MAX_ROWS = 6
/** The measure columns (Server `IkiliTabloSatiri` fields, pilot `WINS` + `avg`). */
export const COLUMNS = ['r15', 'r30', 'r90', 'r120', 'ort'] as const
export const EMPTY: Cell = { text: '—', role: 'soluk' }
const cellOf = (x: number | null, role: Role, f: (x: number) => string): Cell => (x == null ? EMPTY : { text: f(x), role })

/** Pilot `pairL`: `BTC · PAXG`. */
export const pairText = (a: string, b: string) => `${a} · ${b}`
/** Pilot `rS`: signed, 2 digits; one rounding to zero carries no sign (EN `+0.94` · TR `+0,94`). */
export const rText = (x: number | null, w: Words) => (x == null ? '—' : fmtNumber(x, w.lang, { min: 2, max: 2 }, true))
/** Pilot `dec`: 2 digits (EN `0.21` · TR `0,21`). */
export const decText = (x: number | null, w: Words) => (x == null ? '—' : fmtNumber(x, w.lang, { min: 2, max: 2 }))
const whole = (x: number, w: Words) => fmtNumber(x, w.lang, { min: 0, max: 0 })
/** A catalog word, or null when the catalog lacks it (the key name or an empty text is never printed). */
const fromCatalog = (w: Words, key: string): string | null => {
  const m = w.t(key)
  return m === '' || m === key || m === `train:${key}` ? null : m
}
/** Pilot `isabet` badge: HIT gain · MISS loss · unmeasured «—» (colour = rightness). */
export const markCell = (v: unknown, w: Words): Cell => (v === true ? { text: w.t('p10.isabet'), role: 'kazanc' } : v === false ? { text: w.t('p10.iska'), role: 'zarar' } : EMPTY)

/** Frame 4. `nowMs` = the app clock (a lock today shows its time only, another day's day + time, K24); `timeZone` the
 *  device's (the test gives UTC). */
export function frame4(k: unknown, w: Words, nowMs: number, timeZone?: string): Frame4 {
  const t = obj(obj(k).tur)
  const d = obj(obj(k).ders)
  const rows: TableRow[] = (arr(d.tablo) ?? []).flatMap((v) => {
    const z = obj(v)
    const a = str(z.a)
    const b = str(z.b)
    if (a == null || b == null) return []
    return [{ pair: pairText(a, b), cells: COLUMNS.map((c) => cellOf(num(z[c]), c === 'ort' ? 'veri' : 'metin', (x) => rText(x, w))) }]
  })
  // Pilot `s.slice(-6).reverse()`: the server gives rows in last-measure order → the newest 6, newest on top.
  const table = rows.slice(-MAX_ROWS).reverse()
  const guesses = (arr(t.tahminler) ?? []).flatMap((v) => {
    const z = obj(v)
    const lock = num(z.kilitMs)
    const n = num(z.n)
    return lock == null || n == null ? [] : [{ lock, n, z }]
  })
  // Pilot: by the lock moment, newest on top, the first 6.
  const ledger: LedgerRow[] = guesses
    .sort((x, y) => (x.lock !== y.lock ? y.lock - x.lock : y.n - x.n))
    .slice(0, MAX_ROWS)
    .flatMap(({ lock, z }): LedgerRow[] => {
      const a = str(z.a)
      const b = str(z.b)
      const st = str(z.st)
      if (a == null || b == null || st == null) return []
      const time = lockClock(lock, w.lang, nowMs, timeZone)
      if (st === 'void') return [{ time, pair: pairText(a, b), value: EMPTY, result: { text: w.t('p10.void'), role: 'soluk' }, void: true }]
      const value = `${rText(num(z.tahmin), w)} → ${rText(num(obj(z.olcum).ort), w)}`
      return [{ time, pair: pairText(a, b), value: { text: value, role: 'metin' as const }, result: markCell(z.isabet, w), void: false }]
    })
  const measured = num(t.olculen)
  const size = num(t.boyu)
  const rate = num(d.isabetOrani)
  const hits = num(d.isabet)
  const guessCount = num(d.tahminSayisi)
  return {
    table,
    tableEmpty: table.length === 0 ? w.t('p10.tablo.bos') : null,
    roundBadge: measured != null && size != null ? `${whole(measured, w)}/${whole(size, w)}` : '—',
    ledger,
    ledgerEmpty: ledger.length === 0 ? w.t('p10.defter.bos') : null,
    voidNote: ledger.some((r) => r.void) ? w.t('p10.voidAciklama') : null,
    // Pilot `pc0`: the rate (0…1) in percent units (format, not math). K10: the server's two numbers `isabet/tahminSayisi`
    // in front; one missing → the percent alone (the client derives no count from the rate).
    hitRate: cellOf(rate, 'metin', (o) => {
      const pct = fmtPercent(ratePercent(o), w.lang, { min: 0, max: 0 })
      return hits != null && guessCount != null ? `${whole(hits, w)}/${whole(guessCount, w)} · ${pct}` : pct
    }),
    avgGap: cellOf(num(d.ortFark), 'metin', (x) => decText(x, w)),
    void: { text: num(d.void) != null ? whole(num(d.void)!, w) : '—', role: 'soluk' },
  }
}

/** Frame 5. The numbers only once the round is done (pilot `done`); before it «—» + the empty line. */
export function frame5(k: unknown, w: Words): Frame5 {
  const t = obj(obj(k).tur)
  const measured = num(t.olculen)
  const size = num(t.boyu)
  const done = measured != null && size != null && size > 0 ? measured >= size : false
  const expired = str(t.rozet) === 'SURESI_DOLDU'
  const say = (name: string, role: Role): Cell => {
    const x = num(t[name])
    return done && x != null ? { text: whole(x, w), role } : EMPTY
  }
  const hits = num(t.isabet)
  const won: Cell | null = done && t.kazandi === true ? { text: w.t('p10.karne.evet'), role: 'kazanc' } : done && t.kazandi === false ? { text: w.t('p10.karne.hayir'), role: 'zarar' } : null
  let line: string | null
  if (expired) line = expiredLine(obj(t.sureSatiri), w)
  else if (done) line = null
  else line = w.plural('p10.karne.bos', size ?? 0, { p1: size != null ? whole(size, w) : '—' })
  const badgeWord = fromCatalog(w, 'durum.suresiDoldu')
  return {
    done,
    scored: say('olculen', 'metin'),
    // Colour = rightness (P09 OPEN-2): no hit, no gain colour.
    hits: say('isabet', (hits ?? 0) > 0 ? 'kazanc' : 'metin'),
    lazy: say('tembel', 'vurgu'),
    avgGap: done ? cellOf(num(t.ortFark), 'metin', (x) => decText(x, w)) : EMPTY,
    shortGap: done ? cellOf(num(t.kisaUzaklik), 'metin', (x) => decText(x, w)) : EMPTY,
    won,
    badge: expired ? { text: badgeWord ?? '—', role: 'soluk' } : null,
    line,
  }
}

/** Z1: no two «Your guesses» ledgers on one screen — while the campaign runs the play surface owns it; the scorecard's ledger
 *  only on an ended campaign. HIT RATE · AVERAGE GAP · VOID stay in both. */
export const ledgerShown = (campaignOpen: boolean) => !campaignOpen
/** While the campaign runs the scorecard only once a guess exists (the server's `tur.tahminler`; a waiting one counts). */
export const hasGuess = (k: unknown): boolean => (arr(obj(obj(k).tur).tahminler)?.length ?? 0) > 0

/** The expired round's line (`{anahtar: train:p10.sure.kapandi, degerler: {p1 measured, p2 days}}`): both numbers the
 *  server's, the words the catalog's. Key, template or a number missing → null. */
export function expiredLine(c: unknown, w: Words): string | null {
  const o = obj(c)
  if (str(o.anahtar) !== 'train:p10.sure.kapandi' || fromCatalog(w, 'p10.sure.kapandi') == null) return null
  const d = obj(o.degerler)
  const value = (name: string) => {
    const v = obj(d[name])
    const x = num(v.deger)
    const dig = num(v.ondalik) ?? 0
    return x == null ? null : fmtNumber(x, w.lang, { min: dig, max: dig })
  }
  const p1 = value('p1')
  const p2 = value('p2')
  return p1 == null || p2 == null ? null : w.t('p10.sure.kapandi', { p1, p2 })
}

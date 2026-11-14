// TRAIN · P16 `itki` «Impulse: four paths» — the pure layer, the web twin of iOS SKP16Sunum (SKP16Parcalari.swift
// `P16-SAF:BAS…SON` + its words extension) and SKP16KarneSunum (SKP16Karnesi.swift `P16K-SAF:BAS…SON`). Pinned to iOS's own
// probe `sk_p16_itki_probe.swift` and fixture `sk_p16_t9_fikstur.json` (tests/w-train-p16.test.ts).
// NO MATH (§3.11 · KARAR 61 · plan I-P16a «the client computes no impulse and no path»): the range unit, price, average volume,
// «this candle»'s measure, the last impulses and their paths are the server's `p16Izleme`; the call's measure, last decision
// moment, candle count and record wait are `gorunurDurum`; path, hit and j are `sonuc`; the scorecard and the market paths are
// the server's `karne` / `onizleme`. Here: format, order (the three symbols' last impulses newest first) and the role.
// THE ONE DISPLAY EXCEPTION (pilot :713-715 «✓», the same as iOS): a ✓ on «this candle»'s row = the server's measure ≥ the
// lesson's threshold constant (`RANGE_K` · `VOL_K` strictly > · `BODY_MIN`). Display only — the server opens the call.
import { fmtMultiplier, fmtNumber, fmtPercent, fmtPrice, priceDigits, type MoneyLang } from '@ch/sk-core/core/format'
import { reader, type ItkiOlcu, type ItkiSatiri } from '../../../../api/train-sozlesme'
import { ratePercent } from '../../ledger/sunum'
import { appWords, clock, type Words } from '../flow/sunum'

export { appWords, type Words }
export const DASH = '—'

// ═══ SKP16Sunum ══════════════════════════════════════════════════════════════════════════════════════════════════════
/** The server's «this candle» / call measure. */
export type Measure = { aralikBirim: number; hacimKati: number; govdeYuzdesi: number }
/** The server's last-impulse row; path null = its 12 candles are not done (pilot `path:null`); j = the path's deciding candle. */
export type Impulse = { sembol: string; mumMs: number; yon: number; yol: string | null; cagri: boolean; j: number | null }
/** A running impulse card of the campaign (for the tab word). `secim` = `gorunurDurum.yol` (YOK = ran out); null = awaited. */
export type CardRef = { sembol: string; yon: number; secim: string | null; mumSayisi: number; kayitBekleniyor: boolean }
export type Role = 'soluk' | 'amber' | 'veri' | 'metin' | 'zarar'

const whole = (n: number, lang: MoneyLang) => fmtNumber(n, lang, { min: 0, max: 0 })
export const wholeText = whole

/** «BTCUSDT» → «BTC» (pilot `base`); «USDT» alone stays. */
export const short = (s: string) => (s.endsWith('USDT') && s.length > 4 ? s.slice(0, -4) : s)
/** The side arrow (pilot `dirL`): + ↑ · − ↓ · 0 "". */
export const arrow = (yon: number) => (yon > 0 ? '↑' : yon < 0 ? '↓' : '')
/** A multiple (pilot `xK`, KARAR 62 c): two digits + ASCII x — EN 1.53x · TR 1,53x. */
export const times = (x: number, lang: MoneyLang) => (Number.isFinite(x) ? fmtMultiplier(x, lang, { min: 2, max: 2 }) : DASH)
/** The body percent (pilot `pc0`; the server gives 0–100): EN 71% · TR %71. */
export const bodyText = (p: number, lang: MoneyLang) => (Number.isFinite(p) ? fmtPercent(p, lang, { min: 0, max: 0 }) : DASH)
/** «n/m» (pilot `after+'/'+M`). */
export const counter = (n: number, m: number, lang: MoneyLang) => `${whole(n, lang)}/${whole(m, lang)}`

// ── the screen mode (pilot renderK2 :711)
export type Mode = 'cevrimdisi' | 'isinma' | 'bekleme' | 'cagri'
/** A failed read → OFFLINE; an open call → the call (the server's round); the watch null → OFFLINE (Server N4: all dropped →
 *  null); the chosen symbol has no row → warming up; else waiting. */
export function mode(readFailed: boolean, watchOn: boolean, rowOn: boolean, callOn: boolean): Mode {
  if (readFailed) return 'cevrimdisi'
  if (callOn) return 'cagri'
  if (!watchOn) return 'cevrimdisi'
  return rowOn ? 'bekleme' : 'isinma'
}

// ── the tab (pilot :698-705)
export type Tab = { kind: 'itki'; arrow: string } | { kind: 'mum'; counter: string } | { kind: 'kayit'; counter: string } | { kind: 'olcu'; text: string } | { kind: 'yok' }
export function tab(symbol: string, cards: readonly CardRef[], forming: Measure | null, m: number, lang: MoneyLang): Tab {
  const mine = cards.filter((c) => c.sembol === symbol)
  const call = mine.find((c) => c.secim == null)
  if (call) return { kind: 'itki', arrow: arrow(call.yon) }
  const p = mine[0]
  if (p) {
    const s = counter(Math.min(p.mumSayisi, m), m, lang)
    return p.kayitBekleniyor ? { kind: 'kayit', counter: s } : { kind: 'mum', counter: s }
  }
  if (forming) return { kind: 'olcu', text: `${times(forming.aralikBirim, lang)} · ${bodyText(forming.govdeYuzdesi, lang)}` }
  return { kind: 'yok' }
}
/** The P03 tab role (role rule): decision / score / record amber · measure data · none muted. */
export const tabRole = (t: Tab): Role => (t.kind === 'olcu' ? 'veri' : t.kind === 'yok' ? 'soluk' : 'amber')

// ── «this candle» rows (pilot :713-715)
export type MeasureRows = { aralik: string; hacim: string; govde: string; aralikTik: boolean; hacimTik: boolean; govdeTik: boolean }
/** No measure → «—»; ✓ = the server's measure passed the lesson's threshold (the display exception) — no constant, no ✓. */
export function measureRows(o: Measure | null, rangeK: number | null, volK: number | null, bodyMin: number | null, lang: MoneyLang): MeasureRows {
  if (!o) return { aralik: DASH, hacim: DASH, govde: DASH, aralikTik: false, hacimTik: false, govdeTik: false }
  return {
    aralik: times(o.aralikBirim, lang),
    hacim: times(o.hacimKati, lang),
    govde: bodyText(o.govdeYuzdesi, lang),
    aralikTik: rangeK != null && o.aralikBirim >= rangeK,
    hacimTik: volK != null && o.hacimKati > volK,
    govdeTik: bodyMin != null && o.govdeYuzdesi >= ratePercent(bodyMin),
  }
}
/** The call card's three measures (no ✓, pilot :672). */
export const callMeasures = (o: Measure, lang: MoneyLang): MeasureRows => ({ aralik: times(o.aralikBirim, lang), hacim: times(o.hacimKati, lang), govde: bodyText(o.govdeYuzdesi, lang), aralikTik: false, hacimTik: false, govdeTik: false })

// ── last impulses (pilot :719-723)
/** The three symbols' last impulses in one list, newest first, at most 3. */
export const lastImpulses = (rows: readonly (readonly Impulse[])[]): Impulse[] => rows.flat().sort((a, b) => b.mumMs - a.mumMs).slice(0, 3)
/** The PATH column role: an uncalled impulse muted («grey = no call»), a path still awaited muted. */
export const impulseRole = (i: Impulse): Role => (i.cagri && i.yol != null ? 'metin' : 'soluk')
/** The CANDLE cell (pilot :725, S-P16-3): the server's j; none «—» (the client derives nothing). */
export const candleCell = (i: Impulse, lang: MoneyLang) => (i.j == null ? DASH : whole(i.j, lang))

// ── the counter bar (pilot :675-676)
/** Left ÷ the lesson's `CALL_S` (pilot `sec/CALL_S`), seconds rounded up, 0…1; no data → null. */
export function callRatio(leftSec: number | null, callS: number | null): number | null {
  if (leftSec == null || callS == null || !(callS > 0) || !Number.isFinite(leftSec)) return null
  return Math.min(1, Math.max(0, Math.ceil(leftSec)) / callS)
}

// ── the call's bottom line (pilot :680-686)
export type Alt =
  | { kind: 'talimat' }
  | { kind: 'secimsiz' }
  | { kind: 'void'; reason: string | null }
  | { kind: 'kayit'; secim: string }
  | { kind: 'puan'; secim: string; mum: number }
  | { kind: 'kararsiz'; secim: string }
  | { kind: 'yol'; secim: string; yol: string; isabet: boolean | null }
const voidReason = (r: string | null) => (r === 'offline' || r === 'nodata' ? r : null)
/** `secim` = `gorunurDurum.yol`; `resultPath` / `hit` = `sonuc`; `isVoid` = the round VOID; `reason` = `sonuc.void`. */
export function alt(secim: string | null, isVoid: boolean, reason: string | null, resultPath: string | null, hit: boolean | null, candles: number, recordWait: boolean): Alt {
  if (isVoid) return { kind: 'void', reason: voidReason(reason) }
  if (secim == null) return { kind: 'talimat' }
  if (secim === 'YOK') return { kind: 'secimsiz' }
  if (resultPath != null) return resultPath === 'KARARSIZ' ? { kind: 'kararsiz', secim } : { kind: 'yol', secim, yol: resultPath, isabet: hit }
  return recordWait ? { kind: 'kayit', secim } : { kind: 'puan', secim, mum: candles }
}
/** Instruction muted · HIT data · MISS loss · the rest muted (UNDECIDED / VOID carry no verdict, KARAR 10). */
export const altRole = (a: Alt): Role => (a.kind === 'yol' && a.isabet != null ? (a.isabet ? 'veri' : 'zarar') : 'soluk')

// ── the four paths (pilot :344-347, Server ITKI_YOLLARI order)
export const PATHS = ['DOGRUDAN', 'GERI_TEST', 'DINLENME', 'BASARISIZ'] as const
export type Path = (typeof PATHS)[number]
export type KeyRole = 'secilebilir' | 'secildi' | 'dogru' | 'secildiVeDogru' | 'soluk'
/** After the lock (pilot :677-679): the picked accent · the path that played out data (only once the score is written) · the
 *  rest muted; in the decision window all pickable (no default, full colour). */
export function keyRole(path: string, secim: string | null, resultPath: string | null): KeyRole {
  if (secim == null) return 'secilebilir'
  const picked = secim === path
  const right = resultPath === path
  if (picked && right) return 'secildiVeDogru'
  if (picked) return 'secildi'
  if (right) return 'dogru'
  return 'soluk'
}

// ── the close line `c-kap` (pilot kapTxt :645-651 · :341, under the measure block, one line)
export type Kap = { kind: 'kapanis' } | { kind: 'void'; reason: string | null } | { kind: 'kayit' } | { kind: 'okunuyor'; mum: number } | { kind: 'kararsiz' } | { kind: 'karar'; j: number | null }
/** No choice (the window included): «Closes only · M candles or no score» — the no-score state BEFORE the lock (P09 D7 b).
 *  The candle read = `mumSayisi + 1`, capped at M (the server reads no more than M; the cap is drawing safety only). */
export function kap(secim: string | null, isVoid: boolean, reason: string | null, resultPath: string | null, j: number | null, candles: number, recordWait: boolean, m: number): Kap {
  if (secim == null) return { kind: 'kapanis' }
  if (isVoid) return { kind: 'void', reason: voidReason(reason) }
  if (resultPath != null) return resultPath === 'KARARSIZ' ? { kind: 'kararsiz' } : { kind: 'karar', j }
  if (recordWait) return { kind: 'kayit' }
  return { kind: 'okunuyor', mum: Math.min(Math.max(candles, 0) + 1, Math.max(m, 1)) }
}

// ── the call line (pilot :668-669 · `c-satir`)
/** Range order: an up impulse low–high, a down one high–low (pilot `e.dir>0 ? L–H : H–L`). */
export const rangeOrder = (yon: number, low: number, high: number): [number, number] => (yon > 0 ? [low, high] : [high, low])

// ── the words (iOS SKP16Sunum extension; Server `train:p16.*` + the shared role words)
/** The path's short word (`p16.yolKisa.<path>`); UNDECIDED `p09.durum.mixed` · NO CHOICE `p03.secilmedi` (same role, same word,
 *  I-P16b); unknown «—». */
export function pathShort(code: string | null, w: Words): string {
  if (code === 'KARARSIZ') return w.t('p09.durum.mixed')
  if (code === 'YOK') return w.t('p03.secilmedi')
  return code != null && (PATHS as readonly string[]).includes(code) ? w.t(`p16.yolKisa.${code}`) : DASH
}
/** The key's full word (`p16.yol.<path>`). */
export const pathFull = (code: string, w: Words) => ((PATHS as readonly string[]).includes(code) ? w.t(`p16.yol.${code}`) : DASH)
export function tabWord(t: Tab, w: Words): string {
  switch (t.kind) {
    case 'itki':
      return w.t('p16.itki', { p1: t.arrow })
    case 'mum':
      return w.t('p16.mum', { p1: t.counter })
    case 'kayit':
      return w.t('p15.sekme.kayit', { p1: t.counter })
    case 'olcu':
      return t.text
    default:
      return DASH
  }
}
/** «You chose X» (pilot `chose`; Server `p15.sectin`, the shared word). */
export const choseText = (secim: string, w: Words) => w.t('p15.sectin', { p1: pathShort(secim, w) })
export function altText(a: Alt, m: number, w: Words): string {
  switch (a.kind) {
    case 'talimat':
      return w.t('p16.secTalimat')
    case 'secimsiz':
      return w.t('p16.secimsiz')
    case 'void':
      return a.reason === 'offline' ? w.t('p16.void.offline') : a.reason === 'nodata' ? w.t('p16.void.nodata') : 'VOID'
    case 'kayit':
      return `${choseText(a.secim, w)} · ${w.t('p16.durum.kayit')}`
    case 'puan':
      return `${choseText(a.secim, w)} · ${w.t('p16.durum.puan', { p1: counter(a.mum, m, w.lang) })}`
    case 'kararsiz':
      return `${choseText(a.secim, w)} · ${w.t('p16.durum.kararsiz')}`
    case 'yol': {
      const h = a.isabet == null ? null : a.isabet ? w.t('p10.isabet') : w.t('p10.iska')
      return [choseText(a.secim, w), w.t('p16.durum.yol', { p1: pathShort(a.yol, w) }), h].filter((x) => x != null).join(' · ')
    }
  }
}
/** The `c-kap` word — Server `p16.kapanisNotu` · `okunuyor` · `kararYok` · `kararMumu`; VOID and record the bottom line's word. */
export function kapText(k: Kap, m: number, w: Words): string {
  const M = whole(m, w.lang)
  switch (k.kind) {
    case 'kapanis':
      return w.t('p16.kapanisNotu', { p1: M })
    case 'void':
      return altText({ kind: 'void', reason: k.reason }, m, w)
    case 'kayit':
      return w.t('p16.kayitBorsa')
    case 'okunuyor':
      return w.t('p16.okunuyor', { p1: whole(k.mum, w.lang), p2: M })
    case 'kararsiz':
      return w.t('p16.kararYok', { p1: M })
    case 'karar':
      return w.t('p16.kararMumu', { p1: k.j == null ? DASH : whole(k.j, w.lang) })
  }
}
export const dollars = (p: number | null, lang: MoneyLang) => (p == null || !Number.isFinite(p) ? DASH : `${p < 0 ? '-' : ''}$${fmtPrice(Math.abs(p), lang)}`)
/** `c-satir` — `p16.cagri.satir`: p1 the impulse candle's time (HH:mm, the device's clock), p2 the close, p3–p4 the range
 *  (`rangeOrder`; the server's `tur.karar.kapanis/alt/ust`). A missing price «—». */
export function callLine(candleMs: number, yon: number, close: number | null, low: number | null, high: number | null, w: Words, timeZone?: string): string {
  const [a, b] = low != null && high != null ? rangeOrder(yon, low, high) : [low, high]
  return w.t('p16.cagri.satir', { p1: clock(candleMs, timeZone), p2: dollars(close, w.lang), p3: dollars(a, w.lang), p4: dollars(b, w.lang) })
}
/** The call header «IMPULSE ↑ BTC». */
export const callTitle = (yon: number, sym: string, w: Words) => w.t('p16.itki', { p1: `${arrow(yon)} ${short(sym)}` })
/** «hh:mm BTC ↑» (pilot `.defter.d3`). */
export const impulseText = (i: Impulse, timeZone?: string) => `${clock(i.mumMs, timeZone)} ${short(i.sembol)} ${arrow(i.yon)}`

// ── the triple (pilot :124-128): RANGE UNIT (data) · PRICE · AVG VOLUME (data), the server's `p16Izleme` row
/** A price DIFFERENCE carries the REFERENCE price's digits (X156 · KARAR 154; iOS `SKSayi.fark`): none / 0 → 2 digits. */
export function gapText(d: number, reference: number | null, lang: MoneyLang): string {
  if (!Number.isFinite(d)) return DASH
  const digits = reference != null && Number.isFinite(reference) && reference !== 0 ? priceDigits(reference) : 2
  const s = fmtNumber(d, lang, { min: digits, max: digits })
  return s.startsWith('-') ? `-$${s.slice(1)}` : `$${s}`
}
export type WatchRow = { sembol: string; aralikBirim: number; fiyat: number; ortHacim: number; buMum: Measure | null; sonItkiler: Impulse[] }
export const tripleText = (r: WatchRow | null, lang: MoneyLang) =>
  r ? { unit: gapText(r.aralikBirim, r.fiyat, lang), price: dollars(r.fiyat, lang), volume: fmtNumber(r.ortHacim, lang, { min: 0, max: 2 }) } : { unit: null, price: null, volume: null }

// ── the readers (the generated Server shape; a row that does not read is dropped, the field null → OFFLINE)
const readRow = reader('P16IzlemeSatiri')
const impulseOf = (s: ItkiSatiri): Impulse => ({
  sembol: short(s.sembol),
  mumMs: s.mumMs,
  yon: s.yon,
  // a path this build does not know (iOS `.bilinmeyen`) → null, not a made-up word
  yol: s.yol != null && ([...PATHS, 'KARARSIZ'] as readonly string[]).includes(s.yol) ? s.yol : null,
  cagri: s.cagri,
  j: s.j,
})
const measureOf = (o: ItkiOlcu | null): Measure | null => (o ? { aralikBirim: o.aralikBirim, hacimKati: o.hacimKati, govdeYuzdesi: o.govdeYuzdesi } : null)
/** `SeferDto.p16Izleme`: null / absent → null (OFFLINE). The symbol in the chart's form («BTCUSDT» → «BTC»). */
export function readWatch(v: unknown): WatchRow[] | null {
  if (!Array.isArray(v)) return null
  return v.flatMap((x) => {
    const r = readRow(x)
    return r ? [{ sembol: short(r.sembol), aralikBirim: r.aralikBirim, fiyat: r.fiyat, ortHacim: r.ortHacim, buMum: measureOf(r.buMum), sonItkiler: r.sonItkiler.map(impulseOf) }] : []
  })
}

// ═══ SKP16KarneSunum (frames 4–5) ════════════════════════════════════════════════════════════════════════════════════
export type KRole = 'metin' | 'soluk' | 'veri' | 'kazanc' | 'zarar' | 'vurgu'
export type Cell = { text: string; role: KRole }
export type KRow = { label: string; value: Cell; wide?: boolean }
export type Frame4 = {
  callsTitle: string
  roundBadge: string
  pickColumns: string[]
  pickRows: Cell[][]
  totals: KRow[]
  notes: string[]
  marketTitle: string
  marketBadge: string
  marketColumns: string[]
  marketRows: Cell[][]
}
export type Frame5 = { done: boolean; title: string; triple: KRow[]; cardTitle: string; card: KRow[]; empty: string | null }
type Raw = Record<string, unknown>

/** Pilot `PATHS` + `none` (:621). */
export const PICK_ORDER = ['DOGRUDAN', 'GERI_TEST', 'DINLENME', 'BASARISIZ', 'YOK'] as const
/** Pilot `PATHS.concat(['U'])` (:777). */
export const MARKET_ORDER = ['DOGRUDAN', 'GERI_TEST', 'DINLENME', 'BASARISIZ', 'KARARSIZ'] as const
export const EMPTY: Cell = { text: DASH, role: 'soluk' }

const obj = (v: unknown): Raw => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {})
/** The server's non-negative integer; else null (no made-up 0). */
const count = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && Number.isInteger(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

/** The path's short name (pilot `PL`). */
export const pathName = (y: string, w: Words) => (y === 'KARARSIZ' || y === 'YOK' || (PATHS as readonly string[]).includes(y) ? pathShort(y, w) : DASH)

/** Frame 4. `market` = the preview's `piyasaYollari` + `piyasaPayi` + `piyasaToplam` flat (only on an open campaign; else
 *  null). `place` = the server's last round place, `roundSize` = the lesson's `ROUND`. `voidReasons` = the campaign's VOID
 *  rounds' `sonuc.void`; null → no VOID footnote (no wrong reason said, P15 precedent). */
export function frame4(k: Raw, market: Raw | null, place: { turNo: number; yer: number } | null, roundSize: number | null, voidReasons: readonly string[] | null, w: Words): Frame4 {
  const l = w.lang
  const secim = obj(k.secim)
  const pickRows = PICK_ORDER.map((y): Cell[] => {
    const s = obj(secim[y])
    const name: Cell = { text: pathName(y, w), role: y === 'YOK' ? 'soluk' : 'metin' }
    const n = count(s.n)
    if (n == null || n <= 0) return [name, EMPTY, EMPTY, EMPTY]
    if (y === 'YOK') return [name, { text: whole(n, l), role: 'soluk' }, EMPTY, EMPTY]
    const h = count(s.isabet)
    const x = count(s.iska)
    return [name, { text: whole(n, l), role: 'metin' }, h == null ? EMPTY : { text: whole(h, l), role: 'veri' }, x == null ? EMPTY : { text: whole(x, l), role: 'zarar' }]
  })
  const voidN = count(obj(k.void).n)
  const notes: string[] = []
  if (voidReasons && (voidN ?? 0) > 0) {
    if (voidReasons.some((s) => s !== 'offline' && s !== 'closed')) notes.push(w.t('p16.void.nodata'))
    if (voidReasons.includes('offline')) notes.push(w.t('p16.void.offline'))
  }
  if ((count(obj(secim.YOK).n) ?? 0) > 0) notes.push(w.t('p15.griSatir'))
  const roundBadge = place && roundSize != null ? w.t('p15.tur', { p1: whole(place.turNo, l), p2: whole(place.yer, l), p3: whole(roundSize, l) }) : DASH
  const marketRows = MARKET_ORDER.map((y): Cell[] => {
    const name: Cell = { text: pathName(y, w), role: y === 'KARARSIZ' ? 'soluk' : 'metin' }
    const n = market ? count(market[y]) : null
    if (n == null) return [name, EMPTY, EMPTY]
    // SHARE: the server's ratio (S-P16-3 `piyasaPayi`; KARARSIZ has no key → «—», pilot).
    return [name, { text: whole(n, l), role: 'metin' }, shareCell(obj(market!.piyasaPayi)[y], l)]
  })
  const total = market ? count(market.piyasaToplam) : null
  return {
    callsTitle: w.t('p16.defter.cagri'),
    roundBadge,
    pickColumns: [w.t('ikiplan.secimin'), 'N', w.t('p10.isabet'), w.t('p10.iska')],
    pickRows,
    totals: [
      { label: w.t('p10.isabetOrani'), value: hitRate(k, l) },
      { label: w.t('durum.void'), value: voidN != null && voidN > 0 ? { text: whole(voidN, l), role: 'soluk' } : EMPTY },
    ],
    notes,
    marketTitle: w.t('p16.defter.piyasa'),
    marketBadge: total == null ? DASH : `${whole(total, l)} · ${w.t('p16.ucCoin')}`,
    marketColumns: [w.t('p16.tablo.yol'), 'N', w.t('p16.tablo.pay')],
    marketRows,
  }
}

/** Frame 5. Values only on an ended campaign (the server's `kazandi` set — Server: «`kazandi` only in the scorecard»); while
 *  it runs every value «—» + `p16.karne.bos` (pilot `real`). */
export function frame5(k: Raw, w: Words): Frame5 {
  const l = w.lang
  const won = typeof k.kazandi === 'boolean' ? k.kazandi : null
  const scored = count(k.puanlanan)
  const hits = count(k.isabet)
  const lazy = obj(k.tembel)
  const lazyPath = str(lazy.yol)
  const lazyHits = count(lazy.isabet)
  const done = won != null && scored != null && hits != null
  const say = (x: number | null, r: KRole): Cell => (done && x != null ? { text: whole(x, l), role: r } : EMPTY)
  const lazyPick: Cell = done && lazyPath != null && lazyHits != null && scored != null ? { text: `${pathName(lazyPath, w)} · ${whole(lazyHits, l)}/${whole(scored, l)}`, role: 'soluk' } : EMPTY
  const wonCell: Cell = done && won != null ? (won ? { text: w.t('p10.karne.evet'), role: 'kazanc' } : { text: w.t('p10.karne.hayir'), role: 'zarar' }) : EMPTY
  return {
    done,
    title: w.t('p16.karne.baslik'),
    triple: [
      { label: w.t('p10.karne.puanlanan'), value: say(scored, 'metin') },
      // colour = correctness (P09 ACIK-2 · P10): no hits, no gain colour
      { label: w.t('p10.karne.isabetin'), value: say(hits, (hits ?? 0) > 0 ? 'kazanc' : 'metin') },
      { label: w.t('p10.karne.tembel'), value: say(lazyHits, 'vurgu') },
    ],
    cardTitle: w.t('p10.karne.baslik'),
    card: [
      { label: w.t('p10.isabetOrani'), value: done ? hitRate(k, l) : EMPTY },
      { label: w.t('p16.karne.tembelSecim'), value: lazyPick },
      { label: w.t('p09.durum.mixed'), value: say(count(k.kararsiz), 'soluk') },
      { label: w.t('p10.karne.kazandi'), value: wonCell, wide: true },
      { label: w.t('durum.void'), value: say(count(obj(k.void).n), 'soluk') },
    ],
    empty: done ? null : w.t('p16.karne.bos'),
  }
}

/** SHARE: the server's 0–1 ratio → % (pilot `pc0`, 0 digits; EN 30% · TR %30). None / out of range → «—». The unit
 *  conversion is the shared `ratePercent` (P10 `isabetOrani` precedent; the ✓'s BODY_MIN ratio is the other one). */
export function shareCell(v: unknown, lang: MoneyLang): Cell {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) return EMPTY
  return { text: fmtPercent(ratePercent(v), lang, { min: 0, max: 0 }), role: 'soluk' }
}

/** The waiting line (pilot renderK5 k5-c1/c2, P15 precedent): while the campaign runs and no sentence came, `p16.karakter.
 *  bekliyor` + «Counted so far: n» (`p03.karakter.sayilan`); n is the scorecard's `sayilan` (S-P16-3; none «—»). */
export function waitingLines(open: boolean, k: Raw, w: Words): [string, string] | null {
  if (!open) return null
  if (Array.isArray(k.cumle)) return null
  const n = count(k.sayilan)
  return [w.t('p16.karakter.bekliyor'), w.t('p03.karakter.sayilan', { p1: n == null ? DASH : whole(n, w.lang) })]
}

/** HIT `h/s` (pilot `d-hit`): nothing scored → «—». */
export function hitRate(k: Raw, lang: MoneyLang): Cell {
  const s = count(k.puanlanan)
  const h = count(k.isabet)
  if (s == null || s <= 0 || h == null) return EMPTY
  return { text: `${whole(h, lang)}/${whole(s, lang)}`, role: 'metin' }
}

/** The preview's market part flat (iOS SKP16Karnesi.piyasaOku): `piyasaYollari` null → null («—»). */
export function marketOf(p: { piyasaYollari: Record<string, number> | null; piyasaPayi: Record<string, number | null> | null; piyasaToplam: number | null } | null): Raw | null {
  if (!p?.piyasaYollari) return null
  return { ...p.piyasaYollari, piyasaPayi: p.piyasaPayi ?? undefined, piyasaToplam: p.piyasaToplam ?? undefined }
}

// TRAIN · P10 `ikili` «Correlation: moving together» — the pure layer and the small parts, the web twin of iOS
// SKP10Parcalari.swift (the P10-SAF block `SKP10Saf` + `SKP10Sunum` + SKP10Sayac · SKP10CiftSecici · SKP10TahminSurgusu ·
// SKKorelasyonOlcegi · SKP10OlcumAlani · SKP10TahminSatiri) and the model readers `SKTrainIkiliOnizlemeDTO` /
// `SKTrainIkiliGorunurDurumu` / `SKTrainIkiliIstek` (SKTrainModelleri.swift). Pinned to iOS's own probes
// (sk_p10_tahmin_probe.swift · sk_p10_t9_probe.swift) and fixture (sk_p10_t9_fikstur.json) by tests/w-train-p10.test.ts.
// NO MATH (KARAR 61): the two lines (first = 100, the SERVER divides), r15 … r120 · ort · zone · hit · gap, the window and
// every moment are the server's; the client's only number is the player's own input: guess = step × STEP (display).
// NOTHING MADE UP (KARAR 97): OFFLINE → no chart, no lock, a price is «—». Every word is the Server `train:p10.*` catalog.
import { fmtNumber, type MoneyLang } from '@ch/sk-core/core/format'
import type { FeedStatus } from '../../../sim/prices'
import { readPreview as readPreviewShape, readVisible as readVisibleShape } from '../../../api/train/ikili'
import { reader, type CumleSatiri, type IkiliGorunurDurum, type IkiliOnizlemeDto, type TurYeri } from '../../../api/train-sozlesme'
import { i18n } from '../../../i18n'
import { Slider } from '../widgets/Slider'
import { Segments } from '../widgets/Segments'
import { marketPrice } from './zamana-yayma/sunum'
import { FitValue } from '../../../components/layout/FitValue'

export const DASH = '—'
const readSentence = reader('CumleSatiri')
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
/** iOS `Int(exactly:)`: a whole number (5.0 included), else null. */
const int = (v: unknown): number | null => {
  const n = num(v)
  return n != null && Number.isInteger(n) ? n : null
}
const known = <T extends string>(xs: readonly T[], v: unknown): v is T => typeof v === 'string' && (xs as readonly string[]).includes(v)

// ── words (iOS AppLocale.t; `sk.train.X` → `train:X`; the language is a parameter → EN and TR in one test run) ────────
export type Words = { lang: MoneyLang; t: (key: string, values?: Record<string, string>) => string }
export const appWords = (lang: MoneyLang): Words => ({ lang, t: (key, values) => i18n.t(`train:${key}`, { ...values, lng: lang }) })

// ── the model (Server IkiliOnizlemeDtoSemasi / IkiliGorunurDurumSemasi; iOS SKTrainIkili*) ───────────────────────────────
export const ZONES = ['BIRLIKTE', 'GEVSEK', 'TERS'] as const
export type Zone = (typeof ZONES)[number]
export const STATES = ['bekliyor', 'olculdu', 'void'] as const
export type GuessState = (typeof STATES)[number]
export const MISSING = ['a', 'b', 'ikisi'] as const
export type Missing = (typeof MISSING)[number]
export const LOCK_REASONS = ['AYNI_COIN', 'BEKLEYEN_VAR', 'TUR_DOLU', 'OFFLINE'] as const
/** A lock reason this build does not know (iOS `.bilinmeyen`): the lock stays closed, no reason line is written. */
export type LockReason = (typeof LOCK_REASONS)[number] | 'unknown'
/** iOS `SKTrainIkiliReddi` (400 INVALID_DECISION · `details.neden`). */
export const REFUSALS = ['LISTE_DISI', 'AYNI_COIN', 'ADIM', 'BEKLEYEN_VAR', 'TUR_DOLU'] as const

export type Measure = { r15: number; r30: number; r90: number; r120: number; ort: number }
export type LivePoint = { fiyat: number; zamanMs: number }
export type Live = { a: LivePoint | null; b: LivePoint | null }
export type Guess = {
  id: string
  n: number
  a: string
  b: string
  pencereMs: number
  kilitMs: number
  tahminAdim: number
  tahmin: number
  deneme: number
  st: GuessState
  olcum: Measure | null
  bolge: Zone | null
  tahminBolge: Zone
  isabet: boolean | null
  fark: number | null
  eksikSeri: Missing | null
  olay: CumleSatiri | null
}
export type Counter = { olculen: number; boyu: number; isabet: number; sonCift: { a: string; b: string } | null; sonOlcum: number | null }
export type Visible = { tahminler: Guess[]; sayac: Counter; turYeri: TurYeri | null; canli: Live | null }
export type Preview = Omit<IkiliOnizlemeDto, 'neden' | 'eksik'> & { neden: LockReason | null; eksik: Missing | null }

// iOS `SKTrainIkiliCanli(h)` (the visible state's branch): a malformed point is absent, a non-object is no live part.
const pointOf = (v: unknown): LivePoint | null => {
  const o = obj(v)
  const f = num(o?.fiyat)
  const z = num(o?.zamanMs)
  return f != null && z != null ? { fiyat: f, zamanMs: z } : null
}
const liveOf = (v: unknown): Live | null => {
  const o = obj(v)
  return o ? { a: pointOf(o.a), b: pointOf(o.b) } : null
}
const placeOf = (v: unknown): TurYeri | null => {
  const o = obj(v)
  const a = int(o?.turNo)
  const b = int(o?.yer)
  return a != null && b != null ? { turNo: a, yer: b } : null
}
const pairOf = (v: unknown): { a: string; b: string } | null => {
  const o = obj(v)
  return o && typeof o.a === 'string' && typeof o.b === 'string' ? { a: o.a, b: o.b } : null
}
const measureOf = (v: unknown): Measure | null => {
  const o = obj(v)
  const [r15, r30, r90, r120, ort] = [num(o?.r15), num(o?.r30), num(o?.r90), num(o?.r120), num(o?.ort)]
  return r15 != null && r30 != null && r90 != null && r120 != null && ort != null ? { r15, r30, r90, r120, ort } : null
}
const empty = (v: unknown) => v === undefined || v === null
// iOS `SKCumleSatiri(h)`: an unreadable sentence is no event (the guess stays).
const sentenceOf = (v: unknown): CumleSatiri | null => readSentence(v)

/** One guess (iOS `SKTrainIkiliGorunurDurumu.Tahmin.init?`): the required fields and codes, `n ≥ 1`; a FILLED result field
 *  that cannot be read (olcum · bolge · eksikSeri) drops the whole guess (no half row); isabet / fark / olay tolerant. */
function guessOf(v: unknown): Guess | null {
  const h = obj(v)
  if (!h) return null
  const n = int(h.n)
  const [pencereMs, kilitMs, tahmin] = [num(h.pencereMs), num(h.kilitMs), num(h.tahmin)]
  const [tahminAdim, deneme] = [int(h.tahminAdim), int(h.deneme)]
  if (typeof h.id !== 'string' || n == null || n < 1 || typeof h.a !== 'string' || typeof h.b !== 'string') return null
  if (pencereMs == null || kilitMs == null || tahminAdim == null || tahmin == null || deneme == null) return null
  if (!known(STATES, h.st) || !known(ZONES, h.tahminBolge)) return null
  const olcum = measureOf(h.olcum)
  if (!empty(h.olcum) && olcum == null) return null
  const bolge = known(ZONES, h.bolge) ? h.bolge : null
  if (!empty(h.bolge) && bolge == null) return null
  let eksikSeri: Missing | null = null
  if (typeof h.eksikSeri === 'string') {
    if (!known(MISSING, h.eksikSeri)) return null
    eksikSeri = h.eksikSeri
  }
  return {
    id: h.id, n, a: h.a, b: h.b, pencereMs, kilitMs, tahminAdim, tahmin, deneme, st: h.st, olcum, bolge, tahminBolge: h.tahminBolge,
    isabet: typeof h.isabet === 'boolean' ? h.isabet : null, fark: num(h.fark), eksikSeri, olay: sentenceOf(h.olay),
  }
}

/** `gorunurDurum` of a P10 round (iOS `SKTrainIkiliGorunurDurumu.init?`): `tahminler` an array, `sayac` whole counts with
 *  `boyu ≥ 1`; one guess that cannot be read → the WHOLE state null (no half list, the P09 rule). `sonCift` · `sonOlcum` ·
 *  `turYeri` · `canli` tolerant (absent or malformed → null). The generated reader checks the normalised shape too. */
export function readVisible(v: unknown): Visible | null {
  const raw = obj(v)
  const s = obj(raw?.sayac)
  if (!raw || !s || !Array.isArray(raw.tahminler)) return null
  const [olculen, boyu, isabet] = [int(s.olculen), int(s.boyu), int(s.isabet)]
  if (olculen == null || boyu == null || boyu < 1 || isabet == null) return null
  const tahminler: Guess[] = []
  for (const x of raw.tahminler) {
    const g = guessOf(x)
    if (!g) return null
    tahminler.push(g)
  }
  const out: Visible = { tahminler, sayac: { olculen, boyu, isabet, sonCift: pairOf(s.sonCift), sonOlcum: num(s.sonOlcum) }, turYeri: placeOf(raw.turYeri), canli: liveOf(raw.canli) }
  // The normalised state must still be the Server's shape (generated from train.schema.ts): a field iOS reads as a Double
  // but the Server writes whole stays the Server's word.
  return readVisibleShape(out as unknown as IkiliGorunurDurum) ? out : null
}

/** `GET /sefer/:id/onizleme?a=&b=` (iOS `SKTrainIkiliOnizlemeDTO`, Decodable): `canli` required; an absent optional key =
 *  null; an unknown `eksik` code → null (the series is not called missing: in-between state 2 stays honest); an unknown lock
 *  reason → 'unknown' (iOS `.bilinmeyen`). A malformed live point fails the whole answer (Decodable throws; the generated
 *  reader's shape check). */
export function readPreview(v: unknown): Preview | null {
  const raw = obj(v)
  const c = obj(raw?.canli)
  if (!raw || !c) return null
  const neden = empty(raw.neden) ? null : typeof raw.neden === 'string' ? (known(LOCK_REASONS, raw.neden) ? raw.neden : 'unknown') : undefined
  const eksik = empty(raw.eksik) ? null : typeof raw.eksik === 'string' ? (known(MISSING, raw.eksik) ? raw.eksik : null) : undefined
  if (neden === undefined || eksik === undefined) return null
  const shaped = readPreviewShape({ ...raw, seri: raw.seri ?? null, eksik: null, neden: null, canli: { a: c.a ?? null, b: c.b ?? null } })
  return shaped ? { ...shaped, neden, eksik } : null
}

// ═══ SKTrainIkiliIstek · SKP10Saf ═══════════════════════════════════════════════════════════════════════════════════

/** «BTCUSDT» → «BTC»; a coin code stays (the Server's Zod is the format gate; no upper-casing). */
export const coin = (symbol: string) => (symbol.endsWith('USDT') && symbol.length > 4 ? symbol.slice(0, -4) : symbol)
/** `GET /sefer/:id/onizleme` query (order a, b). */
export const previewQuery = (a: string, b: string) => ({ a: coin(a), b: coin(b) })

/** The lesson constant «BTC, ETH,SOLUSDT,» → ['BTC', 'ETH', 'SOL'] (order kept, empty dropped, `USDT` cut). */
export const list = (s: string | null | undefined): string[] => (s ?? '').split(',').map((x) => coin(x.trim())).filter((x) => x !== '')
/** «120,15,30,90,15» → [15, 30, 90, 120] (sorted, no repeat, positive whole numbers; Swift `Int(String)`). */
export const windows = (s: string | null | undefined): number[] =>
  [...new Set((s ?? '').split(',').map((x) => x.trim()).filter((x) => /^[+-]?\d+$/.test(x)).map(Number).filter((n) => n > 0))].sort((a, b) => a - b)

/** Why the lock is closed (in-between states 1–3 · 6; the first that holds). null = open. */
export type Reason = { kind: 'noPair' } | { kind: 'loading' } | { kind: 'gate'; neden: LockReason } | { kind: 'untouched' }
/** Pilot frame 2 order: pair → same coin → unreadable → a waiting guess → is the preview this pair's → the server's reason →
 *  the slider. `pendingAny` from the visible state (the server's `bekliyor` guess). */
export function reason(a: string | null, b: string | null, o: Preview | null, unreadable: boolean, pendingAny: boolean, touched: boolean): Reason | null {
  if (a == null || b == null) return { kind: 'noPair' }
  if (a === b) return { kind: 'gate', neden: 'AYNI_COIN' }
  if (unreadable) return { kind: 'gate', neden: 'OFFLINE' }
  if (pendingAny) return { kind: 'gate', neden: 'BEKLEYEN_VAR' }
  if (!o || o.a !== a || o.b !== b) return { kind: 'loading' }
  if (o.neden != null && o.neden !== 'unknown') return { kind: 'gate', neden: o.neden }
  if (!o.kilitAcik) return { kind: 'loading' }
  return touched ? null : { kind: 'untouched' }
}

/** The slider's end step (P10 KUYRUK K7): the Server's `adimSiniri = Math.round(1 / STEP)`; an invalid STEP → 0. */
export const stepLimit = (step: number): number => (step > 0 && Number.isFinite(step) ? Math.round(1 / step) : 0)

export type LockBody = { a: string; b: string; pencereMs: number; tahminAdim: number }
/** The lock body, only with the gate open; the window is the preview's (sent back as it came; one builder). */
export function lockBody(a: string | null, b: string | null, o: Preview | null, step: number | null, r: Reason | null): LockBody | null {
  if (r != null || a == null || b == null || o == null || step == null) return null
  return { a: coin(a), b: coin(b), pencereMs: o.pencereMs, tahminAdim: step }
}

/** Pilot `drawChart` :529: the 15 · 30 · 90 day windows' starts = the server's bar time `t[n − w]` (the client divides
 *  nothing). The longest window (the chart's left edge) is not drawn; a window past the series is not drawn. */
export function verticals(t: readonly number[], ws: readonly number[]): { day: number; timeMs: number }[] {
  const n = t.length
  if (ws.length === 0) return []
  const longest = Math.max(...ws)
  return ws.filter((w) => w < longest && w < n).map((w) => ({ day: w, timeMs: t[n - w]! }))
}
/** Pilot :592 `ymd(end − NMAX×DAY) → ymd(end − DAY)`: the server's `pencereMs` and the lesson constants. */
export const windowRange = (pencereMs: number, nmax: number, ivms: number) => ({ startMs: pencereMs - nmax * ivms, endMs: pencereMs - ivms })
/** UTC «YYYY-MM-DD». */
export function utcDate(ms: number): string {
  const d = new Date(ms)
  const p = (n: number, l = 2) => String(n).padStart(l, '0')
  return `${p(d.getUTCFullYear(), 4)}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`
}
/** Pilot `hhmm`: the server's moment on the device's zone (a zone can be given: the test pins Istanbul). */
export function clock(ms: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).formatToParts(new Date(ms))
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '00'
  return `${get('hour')}:${get('minute')}`
}
/** On the scale (0…1): −1 → 0, +1 → 1 (pilot `pos`, bounded). */
export const scalePos = (v: number) => (Math.max(-1, Math.min(1, v)) + 1) / 2

/** The focus guess: the latest locked (largest n; the first of equals, Swift `max(by:)`). */
export const focus = (ts: readonly Guess[]): Guess | null => ts.reduce<Guess | null>((m, t) => (m == null || t.n > m.n ? t : m), null)

/** P10 KUYRUK K2: the player strip's pair in a P10 round — the focus guess's, else the server's `sonCift`, else null. */
export function stripPair(g: Visible | null): { a: string; b: string } | null {
  if (!g) return null
  const f = focus(g.tahminler)
  return f ? { a: f.a, b: f.b } : g.sayac.sonCift
}
/** TF 2015 T1: the strip's count = the counter card's (the server's `olculen / boyu`); no round → 0 / ROUND; a round whose
 *  state cannot be read → null. */
// KARAR 97 Ek 1 · X252 (iOS SKKalipIkili.rozetDurumu): the badge tells the state of the PAIR PRICE ON SCREEN. That price is
// written only from the preview (re-read once at the window's day boundary — hours of the same number); the spot feed never
// feeds it → on screen it is LAST TRADE (no pulse), never LIVE. OFFLINE first · a pair chosen and the number on its way →
// CONNECTING · no pair chosen (no price on screen) → null: the badge reads the feed.
export function p10Badge(offline: boolean, a: string | null, b: string | null, prices: Readonly<Record<string, number>>): FeedStatus | null {
  if (offline) return 'offline'
  if (a == null || b == null || a === b) return null
  return prices[a] != null || prices[b] != null ? 'lastTrade' : 'connecting'
}

export function stripCount(g: Visible | null, hasRound: boolean, roundSize: number | null): { n: number; of: number } | null {
  if (g) return { n: g.sayac.olculen, of: g.sayac.boyu }
  if (hasRound || roundSize == null || roundSize < 1) return null
  return { n: 0, of: roundSize }
}
/** TF 2015 T3: ONE price line for the chosen pair, «BTC $76,099.67 · PAXG $4,057.59»; an unread coin «—»; no pair → null. */
export function priceLine(a: string | null, b: string | null, prices: Readonly<Record<string, number>>, fmt: (n: number) => string): string | null {
  if (a == null || b == null) return null
  const f = (c: string) => (prices[c] != null ? fmt(prices[c]!) : DASH)
  return `${a} ${f(a)} · ${b} ${f(b)}`
}
/** P10 KUYRUK K14: the live badge's coin in a P10 round — the strip pair's FIRST leg. */
export const badgeCoin = (g: Visible | null) => stripPair(g)?.a ?? null

/** The delayed event: was `bekliyor` in the previous trace, now `olculdu` / `void` (on opening `old` is null → none). */
export function newResults(old: Readonly<Record<string, GuessState>> | null, next: readonly Guess[]): Guess[] {
  if (!old) return []
  return next.filter((t) => old[t.id] === 'bekliyor' && t.st !== 'bekliyor')
}
/** id → state (a repeated id does not break it: the last row wins, Q6). */
export const trace = (ts: readonly Guess[]): Record<string, GuessState> => Object.fromEntries(ts.map((t) => [t.id, t.st]))
export type Sound = 'win' | 'loss' | 'dismiss'
/** Hit `win` · miss `loss` · VOID `dismiss` (KARAR 143). */
export const sound = (t: Pick<Guess, 'st' | 'isabet'>): Sound => (t.st === 'void' ? 'dismiss' : t.isabet === true ? 'win' : 'loss')
/** The preview is asked again once, 2 s after the next UTC day edge (`pencereMs + IVMS`), never sooner than 5 s. */
export const refreshWaitSec = (pencereMs: number, ivms: number, nowMs: number) => Math.max(5, (pencereMs + ivms - nowMs) / 1_000 + 2)

// ═══ SKP10Sunum ═══════════════════════════════════════════════════════════════════════════════════════════════════════

/** Correlation «+0.62» · «-0.41» (two digits, signed when above 0; the language's format); null «—». */
export const rText = (v: number | null | undefined, lang: MoneyLang): string => (v == null ? DASH : `${v > 0 ? '+' : ''}${fmtNumber(v, lang, { min: 2, max: 2 })}`)
export const pairText = (a: string, b: string) => `${a}/${b}`
export const zoneText = (z: Zone | null, w: Words) => (z == null ? DASH : w.t(`p10.bolge.${z}`))
export type Role = 'kazanc' | 'zarar' | 'veri' | 'soluk' | 'metin' | 'amber'
/** TOGETHER data · OPPOSITE loss · LOOSE / none muted (no new colour role). */
export const zoneRole = (z: Zone | null): Role => (z === 'BIRLIKTE' ? 'veri' : z === 'TERS' ? 'zarar' : 'soluk')
/** The reason line (iOS `SKP10Sunum.sebep`); OFFLINE is the general offline line; an unknown reason → no line. */
export function reasonText(r: Reason, w: Words): string | null {
  switch (r.kind) {
    case 'noPair':
      return w.t('p10.ciftSec')
    case 'loading':
      return w.t('p10.yukleniyor')
    case 'untouched':
      return w.t('p10.surguyuKaydir')
    case 'gate':
      return r.neden === 'OFFLINE' ? w.t('p10.offline') : r.neden === 'unknown' ? null : w.t(`p10.kilit.${r.neden}`)
  }
}
/** The reason line's role: the untouched slider is a hint (muted), the rest a closed gate (amber). */
export const reasonRole = (r: Reason): Role => (r.kind === 'untouched' ? 'soluk' : 'amber')

/** The lock's answer line (iOS `SKTrainHatasi.metin` in the ikili lesson, `dersle`): 400 INVALID_DECISION with a P10 reason
 *  (AYNI_COIN · BEKLEYEN_VAR · TUR_DOLU) → its `p10.kilit.*` line; LISTE_DISI · ADIM · none → the general 400 line; 409
 *  PENCERE_ESKI → its line. `loss` = a refused decision (iOS `kararReddi` → rdlZarar); a new window is muted. Not a P10
 *  answer → null (the player's own line). */
export function refusalText(failure: string | null, neden: string | null | undefined, w: Words): { text: string; loss: boolean } | null {
  if (failure === 'PENCERE_ESKI') return { text: w.t('hata.PENCERE_ESKI'), loss: false }
  if (failure !== 'INVALID_DECISION') return null
  if (neden === 'AYNI_COIN' || neden === 'BEKLEYEN_VAR' || neden === 'TUR_DOLU') return { text: w.t(`p10.kilit.${neden}`), loss: true }
  return { text: w.t('hata.INVALID_DECISION'), loss: true }
}

/** iOS `SKP10KarneSunum.saatMetni` (K24 · TF 2015 T2): today «14:56», another day «5 Kas 14:56» / «Nov 5 14:56». */
export function lockClock(ms: number, lang: MoneyLang, nowMs: number, timeZone?: string): string {
  const day = (x: number) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(new Date(x))
  const hm = clock(ms, timeZone)
  if (day(ms) === day(nowMs)) return hm
  const dm = new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short', timeZone }).format(new Date(ms))
  return `${dm} ${hm}`
}
/** The series that never came: first · second · both (the server's `eksikSeri`; absent → the pair). */
export const missingText = (t: Pick<Guess, 'a' | 'b' | 'eksikSeri'>) => (t.eksikSeri === 'a' ? t.a : t.eksikSeri === 'b' ? t.b : pairText(t.a, t.b))
/** The measure of window w (15 · 30 · 90 · 120); another window → null. */
export const windowR = (o: Measure, w: number): number | null => (w === 15 ? o.r15 : w === 30 ? o.r30 : w === 90 ? o.r90 : w === 120 ? o.r120 : null)
/** Pilot :595: OPPOSITE the left quarter · LOOSE the middle half · TOGETHER the right quarter (start, width). */
export const zoneSpan = (z: Zone): [number, number] => (z === 'TERS' ? [0, 0.25] : z === 'GEVSEK' ? [0.25, 0.5] : [0.75, 0.25])
/** Pilot frame 1 counter cells: LAST PAIR · LAST MEASURE · YOUR ROUND (the server's `sayac`; none → «—»). */
export function counterCells(c: Counter | null, lang: MoneyLang): [string, string, string] {
  const whole = (n: number) => fmtNumber(n, lang, { min: 0, max: 0 })
  return [c?.sonCift ? pairText(c.sonCift.a, c.sonCift.b) : DASH, rText(c?.sonOlcum, lang), c ? `${whole(c.olculen)}/${whole(c.boyu)}` : DASH]
}
export const wholeText = (n: number, lang: MoneyLang) => fmtNumber(n, lang, { min: 0, max: 0 })
export const priceText = (f: number, lang: MoneyLang) => marketPrice(f, lang)

// ═══ the small parts (drawn from the numbers above; no fetch) ═════════════════════════════════════════════════════════

export const ROLE_TEXT: Readonly<Record<Role, string>> = { kazanc: 'text-amber', zarar: 'text-ember', veri: 'text-data', soluk: 'text-amber-dim', metin: 'text-fg', amber: 'text-gold' }
const ROLE_FILL: Readonly<Record<Role, string>> = { kazanc: 'bg-amber', zarar: 'bg-ember', veri: 'bg-data', soluk: 'bg-amber-dim', metin: 'bg-fg', amber: 'bg-gold' }
const LABEL = 'truncate text-[10px] tracking-[0.15em] text-amber-dim'

/** Pilot frame 1: LAST PAIR · LAST MEASURE · YOUR ROUND. */
export function CounterRow({ c, w }: { c: Counter | null; w: Words }) {
  const cells = counterCells(c, w.lang)
  const labels = [w.t('p10.sayac.sonCift'), w.t('p10.sayac.sonOlcum'), w.t('p10.sayac.tur')]
  return (
    <div className="grid grid-cols-3 gap-2" data-p10-counter>
      {labels.map((l, i) => (
        <div key={l} className="flex min-w-0 flex-col gap-0.5">
          <span className={LABEL}>{l}</span>
          <FitValue className="text-lg font-bold tabular-nums text-fg">{cells[i]}</FitValue>
        </div>
      ))}
    </div>
  )
}

/** Pilot frame 2 FIRST COIN · SECOND COIN (the second cannot be the first) + the chosen pair's ONE price line. */
export function PairPicker({ firsts, seconds, a, b, prices, open, w, onA, onB }: { firsts: readonly string[]; seconds: readonly string[]; a: string | null; b: string | null; prices: Readonly<Record<string, number>>; open: boolean; w: Words; onA: (c: string) => void; onB: (c: string) => void }) {
  const line = priceLine(a, b, prices, (f) => priceText(f, w.lang))
  return (
    <div className="flex flex-col gap-1.5" data-p10-pair={a && b ? `${a}/${b}` : 'none'}>
      <span className={LABEL}>{w.t('p10.birinciCoin')}</span>
      <Segments items={firsts.map((c) => ({ value: c, label: c }))} selected={a} onSelect={onA} open={open} />
      <span className={LABEL}>{w.t('p10.ikinciCoin')}</span>
      <Segments items={seconds.map((c) => ({ value: c, label: c }))} selected={b} onSelect={onB} open={open} closed={a ? [a] : []} />
      {line && <span className="truncate text-xs tabular-nums text-fg" data-p10-prices>{line}</span>}
    </div>
  )
}

/** Pilot slider −1…+1: steps ±1/STEP, the value shown = step × STEP (the player's own input); untouched «—». */
export function GuessSlider({ step, stepValue, open, w, onStep }: { step: number; stepValue: number | null; open: boolean; w: Words; onStep: (n: number) => void }) {
  const label = w.t('p10.tahminEtiketi')
  const value = rText(stepValue == null ? null : stepValue * step, w.lang)
  const lim = stepLimit(step)
  return (
    <div className="flex flex-col gap-1" data-p10-slider={stepValue == null ? 'untouched' : String(stepValue)}>
      <div className="flex items-baseline gap-2">
        <span className={LABEL}>{label}</span>
        <span className="flex-1" />
        <span className="shrink-0 text-lg font-bold tabular-nums text-fg">{value}</span>
      </div>
      <Slider value={stepValue ?? 0} min={-lim} max={lim} step={1} label={label} valueText={value} open={open} onChange={onStep} onRelease={onStep} />
    </div>
  )
}

/** Pilot frame 3 scale: −1…+1 with 0 and ±0.5 ticks; two marks from the server's numbers (measured `ort` + the guess);
 *  the zone strip in the measured zone's colour. */
export function CorrelationScale({ measured, guess, zone }: { measured: number | null; guess: number | null; zone: Zone | null }) {
  const span = zone ? zoneSpan(zone) : null
  return (
    <div className="relative h-6 w-full" aria-hidden="true" data-p10-scale={zone ?? 'none'}>
      <div className="absolute inset-x-0 top-2.5 h-1 rounded-full bg-line" />
      {span && <div className={`absolute top-2.5 h-1 opacity-35 ${ROLE_FILL[zoneRole(zone)]}`} style={{ left: `${100 * span[0]}%`, width: `${100 * span[1]}%` }} />}
      {[-0.5, 0, 0.5].map((c) => (
        <div key={c} className="absolute top-[7px] h-2.5 w-px bg-amber-dim" style={{ left: `${100 * scalePos(c)}%` }} />
      ))}
      {guess != null && <div className="absolute top-[7px] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-fg" style={{ left: `${100 * scalePos(guess)}%` }} data-p10-mark="guess" />}
      {measured != null && <div className={`absolute top-[7px] h-2.5 w-2.5 -translate-x-1/2 rounded-full ${ROLE_FILL[zoneRole(zone)]}`} style={{ left: `${100 * scalePos(measured)}%` }} data-p10-mark="measured" />}
    </div>
  )
}

/** «{start} → {end} · {n} closed days» (UTC dates from the server's window). */
export function windowLine(pencereMs: number, nmax: number, ivms: number, w: Words): string {
  const p = windowRange(pencereMs, nmax, ivms)
  return w.t('p10.pencereTarihi', { p1: utcDate(p.startMs), p2: utcDate(p.endMs), p3: wholeText(nmax, w.lang) })
}

/** Frame 3: before the lock «The measure is closed» + why; after it 15/30/90/120/AVG · zone · your guess · gap · the scale ·
 *  HIT / MISS · the window dates · «pair · locked hh:mm». All the server's; unmeasured «—». The rule line under both. */
export function MeasureArea({ guess: t, ws, nmax, ivms, nowMs, w }: { guess: Guess | null; ws: readonly number[]; nmax: number; ivms: number; nowMs: number; w: Words }) {
  const o = t?.olcum
  return (
    <section className="flex flex-col gap-2" data-p10-measure={t && o ? 'open' : 'closed'}>
      {t && o ? (
        <>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${ws.length + 1}, minmax(0, 1fr))` }}>
            {[...ws.map((x) => [w.t('p10.gun', { p1: wholeText(x, w.lang) }), rText(windowR(o, x), w.lang)] as const), [w.t('p10.ort'), rText(o.ort, w.lang)] as const].map(([l, v]) => (
              <div key={l} className="flex min-w-0 flex-col items-center gap-0.5">
                <span className={LABEL}>{l}</span>
                <span className="truncate text-xs tabular-nums text-fg">{v}</span>
              </div>
            ))}
          </div>
          <Row label={w.t('p10.ortalama')} value={rText(o.ort, w.lang)} />
          <Row label={w.t('p10.bolgeEtiketi')} value={zoneText(t.bolge, w)} role={zoneRole(t.bolge)} />
          <Row label={w.t('p10.tahminin')} value={`${rText(t.tahmin, w.lang)} · ${zoneText(t.tahminBolge, w)}`} />
          <Row label={w.t('p10.fark')} value={t.fark == null ? DASH : fmtNumber(t.fark, w.lang, { min: 2, max: 2 })} />
          <CorrelationScale measured={o.ort} guess={t.tahmin} zone={t.bolge} />
          <span className={`text-[10px] font-bold tracking-[0.12em] ${t.isabet === true ? ROLE_TEXT.kazanc : ROLE_TEXT.zarar}`}>{w.t(t.isabet === true ? 'p10.isabet' : 'p10.iska')}</span>
          <span className={LABEL}>{windowLine(t.pencereMs, nmax, ivms, w)}</span>
          <span className={LABEL}>{w.t('p10.kilitlendi', { p1: pairText(t.a, t.b), p2: lockClock(t.kilitMs, w.lang, nowMs) })}</span>
        </>
      ) : (
        <>
          <span className="truncate text-sm font-bold text-fg">{w.t('p10.olcumKapali')}</span>
          <p className="text-xs text-amber-dim">{w.t('p10.olcumKapaliAciklama')}</p>
        </>
      )}
      <p className="text-xs text-amber-dim">{w.t('p10.kural')}</p>
    </section>
  )
}

function Row({ label, value, role = 'metin' }: { label: string; value: string; role?: Role }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className={LABEL}>{label}</span>
      <span className="flex-1" />
      <span className={`shrink-0 text-xs tabular-nums ${ROLE_TEXT[role]}`}>{value}</span>
    </div>
  )
}

/** One guess: «#n · A/B · guess» + its badge (HIT / MISS · VOID) and the lower line (waiting «try n of 10» from the
 *  server's `deneme` · VOID's missing series · the measured AVG · zone) with the lock moment on its right (TF 2015 T2). */
export function GuessRow({ t, cap, nowMs, w }: { t: Guess; cap: number | null; nowMs: number; w: Words }) {
  const badge = t.st === 'olculdu' ? (
    <span className={`shrink-0 text-[10px] font-bold tracking-[0.12em] ${t.isabet === true ? ROLE_TEXT.kazanc : ROLE_TEXT.zarar}`}>{w.t(t.isabet === true ? 'p10.isabet' : 'p10.iska')}</span>
  ) : t.st === 'void' ? (
    <span className={`shrink-0 text-[10px] font-bold tracking-[0.12em] ${ROLE_TEXT.soluk}`}>{w.t('p10.void')}</span>
  ) : null
  const lower =
    t.st === 'bekliyor' ? (
      <span className="min-w-0 text-xs text-gold">{w.t('p10.bekliyor', { p1: pairText(t.a, t.b), p2: wholeText(t.deneme, w.lang), p3: cap == null ? DASH : wholeText(cap, w.lang) })}</span>
    ) : t.st === 'void' ? (
      <span className="min-w-0 truncate text-xs text-amber-dim">{w.t('p10.voidSeri', { p1: missingText(t) })}</span>
    ) : (
      <span className={`min-w-0 ${LABEL}`}>{`${w.t('p10.ort')} ${rText(t.olcum?.ort, w.lang)} · ${zoneText(t.bolge, w)}`}</span>
    )
  return (
    <div className="flex flex-col gap-1 border-b border-line py-2" data-p10-guess={t.st}>
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-xs text-fg">{`#${wholeText(t.n, w.lang)} · ${pairText(t.a, t.b)}`}</span>
        <span className="flex-1" />
        <span className="shrink-0 text-xs tabular-nums text-fg">{rText(t.tahmin, w.lang)}</span>
        {badge}
      </div>
      <div className="flex items-baseline gap-2">
        {lower}
        <span className="flex-1" />
        <span className="shrink-0 text-xs tabular-nums text-amber-dim">{lockClock(t.kilitMs, w.lang, nowMs)}</span>
      </div>
    </div>
  )
}

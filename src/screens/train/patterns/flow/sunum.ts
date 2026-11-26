// TRAIN · P18 `akis` «Delta reading» — the pure layer (no React, no colour), the web twin of iOS SKP18Parcalari.swift
// (the P18-SAF block `SKP18Kapi` + `SKP18Sunum`), SKP18PiyasaTablosu.swift (`SKP18PiyasaSayimi`), SKP18Karnesi.swift
// (`SKP18KarneSunum`) and the model readers `SKTrainAkis*` / `SKTrainP18IzlemeSatiri` / `SKTrainAkisIstek`
// (SKTrainModelleri.swift). Pinned to iOS's probes (sk_p18_akis_probe.swift · sk_p18_t9_probe.swift) and fixture
// (sk_p18_t9_fikstur.json) by tests/w-train-p18.test.ts.
// NO MATH (§3.11 · KARAR 61 · KARAR 146): the reading, dX, pX, bought / sold, ATR, hit, the try count, the bands and the
// card's W are the server's (`gorunurDurum`, `p18Izleme`, `onizleme`). The client only formats, places and COUNTS the
// server's verdict rows (the market table). The window start is cut from the device clock only for «has this window a card».
import { fmtCountPair, fmtNumber, fmtPercent, type MoneyLang } from '@ch/sk-core/core/format'
import { readPreview as readPreviewShape, readScorecard as readScorecardShape, readVisible as readVisibleShape } from '../../../../api/train/akis'
import { reader, type AkisGorunurDurum, type AkisOlusanPenceresi, type CumleSatiri, type TurYeri } from '../../../../api/train-sozlesme'
import { i18n } from '../../../../i18n'
import { ratePercent } from '../../ledger/sunum'

export const DASH = '—'
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const int = (v: unknown): number | null => {
  const n = num(v)
  return n != null && Number.isInteger(n) ? n : null
}
const known = <T extends string>(xs: readonly T[], v: unknown): v is T => typeof v === 'string' && (xs as readonly string[]).includes(v)
const readSentence = reader('CumleSatiri')
const readWatchShape = reader('P18Izleme')

// ── words (iOS AppLocale.t; `sk.train.X` → `train:X`; the language is a parameter → EN and TR in one test run) ────────
export type Words = { lang: MoneyLang; t: (key: string, values?: Record<string, string>) => string; plural: (key: string, n: number, values?: Record<string, string>) => string }
export const appWords = (lang: MoneyLang): Words => ({
  lang,
  t: (key, values) => i18n.t(key.includes(':') ? key : `train:${key}`, { ...values, lng: lang }),
  plural: (key, n, values) => i18n.t(`train:${key}`, { ...values, count: n, lng: lang }),
})

// ── the model (Server AKIS_* lists; iOS SKTrainAkis*) ────────────────────────────────────────────────────────────────
export const READINGS = ['H', 'A', 'D', 'B'] as const
export type Reading = (typeof READINGS)[number]
/** A reading this build does not know (iOS `.bilinmeyen`): no name is made up («—»). */
export type AnyReading = Reading | 'unknown'
export const CARD_STATES = ['PENCERE', 'KAYIT', 'CAGRI', 'KILITLI', 'SECILMEDI', 'VOID'] as const
export type CardState = (typeof CARD_STATES)[number] | 'unknown'
export const VOID_REASONS = ['nodata', 'offline'] as const
export type VoidReason = (typeof VOID_REASONS)[number] | 'unknown'
const reading = (v: unknown): AnyReading => (known(READINGS, v) ? v : 'unknown')
const cardState = (v: unknown): CardState => (known(CARD_STATES, v) ? v : 'unknown')

export type StripPoint = { dakikaMs: number; birikimli: number | null }
export type Band = { fiyatAlt: number; fiyatUst: number; farkAlt: number; farkUst: number }
export type ActiveCard = { sym: string; W: number; durum: CardState; sonKararMs: number | null; bant: Band | null; seri: StripPoint[]; deneme: { n: number; tavan: number } | null }
export type BookRow = { W: number; sym: string; durum: CardState; okuma: AnyReading | null; secim: AnyReading | null; isabet: boolean | null; voidNeden: VoidReason | null }
export type Measure = { dX: number; pX: number; alinan: number; satilan: number; atr: number; okuma: AnyReading }
export type Last = { W: number; sym: string; secim: AnyReading; ol: Measure; isabet: boolean }
export type Visible = { etkinKart: ActiveCard | null; son: Last | null; kartlar: BookRow[]; turYeri: TurYeri | null }
export type Verdict = { kind: 'hukum'; W: number; sym: string; okuma: AnyReading; dX: number; pX: number } | { kind: 'kesik'; W: number; sym: string }
export type WatchRow = { sembol: string; atr: number | null; mumlar: { dakikaMs: number; o: number; h: number; l: number; c: number }[]; serit: StripPoint[]; olusan: StripPoint | null; hukumler: Verdict[]; pencere: WindowMeasure | null }
/** Server X223 `p18Izleme[].pencere`: the forming window's live measure (KARAR 146: the server's numbers); null = none yet. */
export type WindowMeasure = AkisOlusanPenceresi
export type Share = { H: number | null; A: number | null; D: number | null; B: number | null }
export type Preview = { kalip: string; piyasa: Verdict[] | null; piyasaPayi: Share | null }

const nulls = (o: Obj, keys: readonly string[]) => {
  const c = { ...o }
  for (const k of keys) if (c[k] === undefined) c[k] = null
  return c
}
const placeOf = (v: unknown): TurYeri | null => {
  const o = obj(v)
  const a = int(o?.turNo)
  const b = int(o?.yer)
  return a != null && b != null ? { turNo: a, yer: b } : null
}
// iOS `SKTrainAkisHukumSatiri`: `kesik: true` → a break; else it must be a verdict (else the whole answer fails).
const verdictOf = (v: Obj): Verdict => (v.kesik === true ? { kind: 'kesik', W: v.W as number, sym: v.sym as string } : { kind: 'hukum', W: v.W as number, sym: v.sym as string, okuma: reading(v.okuma), dX: v.dX as number, pX: v.pX as number })

/** `gorunurDurum` of a P18 round (iOS `SKTrainAkisGorunurDurumu.init?`, Decodable): an absent optional key = null; an
 *  unknown card state / reading / VOID reason is tolerated (→ 'unknown', the DTO stays, no name is made up); `turYeri`
 *  malformed → null; any other broken field → the WHOLE state null. */
export function readVisible(v: unknown): Visible | null {
  const raw = obj(v)
  if (!raw) return null
  const e = obj(raw.etkinKart)
  const s = obj(raw.son)
  const shaped: Obj = {
    etkinKart: e ? nulls(e, ['sonKararMs', 'bant', 'deneme']) : (raw.etkinKart ?? null),
    son: raw.son ?? null,
    kartlar: Array.isArray(raw.kartlar) ? raw.kartlar.map((k) => (obj(k) ? nulls(obj(k)!, ['okuma', 'secim', 'isabet', 'voidNeden']) : k)) : raw.kartlar,
    turYeri: placeOf(raw.turYeri),
  }
  const g = readVisibleShape(shaped as unknown as AkisGorunurDurum)
  if (!g) return null
  return {
    etkinKart: g.etkinKart ? { ...g.etkinKart, durum: cardState(g.etkinKart.durum), seri: g.etkinKart.seri.map((p) => ({ ...p })) } : null,
    son: g.son && s ? { W: g.son.W, sym: g.son.sym, secim: reading(g.son.secim), ol: { ...g.son.ol, okuma: reading(g.son.ol.okuma) }, isabet: g.son.isabet } : null,
    kartlar: g.kartlar.map((k) => ({
      W: k.W, sym: k.sym, durum: cardState(k.durum), okuma: k.okuma == null ? null : reading(k.okuma), secim: k.secim == null ? null : reading(k.secim), isabet: k.isabet,
      voidNeden: k.voidNeden == null ? null : known(VOID_REASONS, k.voidNeden) ? k.voidNeden : 'unknown',
    })),
    turYeri: g.turYeri,
  }
}

/** `SeferDto.p18Izleme` (iOS `[SKTrainP18IzlemeSatiri]`, Decodable): `atr` · `olusan` absent → null; a broken row fails all. */
export function readWatch(v: unknown): WatchRow[] | null {
  if (!Array.isArray(v)) return null
  // X224: `pencere` (Server X223, add-only) absent on an older answer → null («—»), as iOS's mirror reads it optional
  const rows = v.map((r) => (obj(r) ? nulls(obj(r)!, ['atr', 'olusan', 'pencere']) : r))
  const w = readWatchShape(rows)
  if (!w) return null
  return w.map((r) => ({ ...r, mumlar: r.mumlar.map((m) => ({ ...m })), serit: r.serit.map((p) => ({ ...p })), hukumler: r.hukumler.map((h) => verdictOf(h as Obj)) }))
}

/** `GET /sefer/:id/onizleme` (iOS `SKTrainAkisOnizlemeDTO`): `piyasaPayi` absent (an older Server) → null («—»). */
export function readPreview(v: unknown): Preview | null {
  const raw = obj(v)
  if (!raw) return null
  const p = readPreviewShape(nulls(raw, ['piyasa', 'piyasaPayi']))
  if (!p) return null
  return { kalip: p.kalip, piyasa: p.piyasa ? p.piyasa.map((h) => verdictOf(h as Obj)) : null, piyasaPayi: p.piyasaPayi ? { ...p.piyasaPayi } : null }
}

export type Scorecard = {
  tur: {
    sayilan: number; isabet: number; tembel: { okuma: AnyReading; isabet: number } | null; kazandi: boolean | null
    secim: Record<Reading, { n: number; isabet: number }>; piyasa: Record<Reading, number>; secilmedi: number; void: { n: number; nodata: number; offline: number }
    cumle: CumleSatiri[] | null; rozet: 'SURESI_DOLDU' | null; sureSatiri: CumleSatiri | null
  }
  ders: { sayilan: number; isabet: number; sefer: number; cumle: CumleSatiri[] | null }
}
// iOS `cumleCoz`: one unreadable row → the whole sentence list null (no half sentence), the scorecard stays.
const sentences = (v: unknown): CumleSatiri[] | null => {
  if (!Array.isArray(v)) return null
  const rows = v.map((x) => readSentence(x))
  return rows.every((x) => x != null) ? (rows as CumleSatiri[]) : null
}
/** `SeferDto.karne` / `araKarne` (iOS `SKTrainAkisKarnesi`): `puan` always null; `rozet` only SURESI_DOLDU; `sureSatiri` and
 *  `cumle` unreadable → null (the scorecard stays); any count broken → null («—», no made-up number). */
export function readScorecard(v: unknown): Scorecard | null {
  const raw = obj(v)
  const t = obj(raw?.tur)
  const d = obj(raw?.ders)
  if (!raw || !t || !d) return null
  const tur: Obj = { ...nulls(t, ['tembel', 'kazandi']), cumle: sentences(t.cumle), puan: null }
  delete tur.rozet
  delete tur.sureSatiri
  const ders: Obj = { ...nulls(d, ['tembel', 'kazandi']), cumle: sentences(d.cumle), puan: null }
  const k = readScorecardShape({ tur, ders, puan: null })
  if (!k) return null
  return {
    tur: {
      sayilan: k.tur.sayilan, isabet: k.tur.isabet, tembel: k.tur.tembel ? { okuma: reading(k.tur.tembel.okuma), isabet: k.tur.tembel.isabet } : null, kazandi: k.tur.kazandi,
      secim: { ...k.tur.secim }, piyasa: { ...k.tur.piyasa }, secilmedi: k.tur.secilmedi, void: { ...k.tur.void }, cumle: k.tur.cumle,
      rozet: t.rozet === 'SURESI_DOLDU' ? 'SURESI_DOLDU' : null, sureSatiri: readSentence(t.sureSatiri),
    },
    ders: { sayilan: k.ders.sayilan, isabet: k.ders.isabet, sefer: k.ders.sefer, cumle: k.ders.cumle },
  }
}

// ═══ SKTrainAkisIstek — the ONE builder of the two P18 bodies (AkisKarariSemasi, strict) ══════════════════════════════
/** Open a card `{islem:'kart', sym}` — the SERVER picks W by its own clock; a malformed symbol is not sent. */
export const cardBody = (sym: string): { islem: 'kart'; sym: string } | null => (/^[A-Z0-9]{2,20}$/.test(sym) ? { islem: 'kart', sym } : null)
/** Pick `{islem:'sec', okuma}` — one of the four; an unknown reading is not sent. */
export const pickBody = (o: AnyReading): { islem: 'sec'; okuma: Reading } | null => (known(READINGS, o) ? { islem: 'sec', okuma: o } : null)

// ═══ SKP18Kapi (P18-SAF) ═════════════════════════════════════════════════════════════════════════════════════════════
/** The short rhythm after the close (pilot `DUE_MS` + the record's margin). */
export const SHORT_MARGIN_MS = 30_000
export const SHORT_RHYTHM_S = 2
export const LONG_RHYTHM_S = 15

/** The wait (s) while the card's window runs or its record is awaited: up to the close at the close (1…15 s), 2 s for the 30 s
 *  after it; else null (the long rhythm). */
export function rhythm(durum: CardState | null, W: number | null, winMs: number | null, nowMs: number): number | null {
  if (durum == null || W == null || winMs == null || winMs <= 0 || (durum !== 'PENCERE' && durum !== 'KAYIT')) return null
  const close = W + winMs
  if (nowMs < close) return Math.min(LONG_RHYTHM_S, Math.max(1, (close - nowMs) / 1_000))
  return nowMs - close <= SHORT_MARGIN_MS ? SHORT_RHYTHM_S : null
}
/** The client's window start (only for «has this window a card»; the card's W is the server's). */
export const windowStart = (nowMs: number, winMs: number) => (winMs > 0 ? Math.floor(nowMs / winMs) * winMs : nowMs)
/** The card opens by itself (pilot H:558-570 · d1 E2): open campaign · the read did not fail · no active card · no card for
 *  this window · this window not being tried / done on this screen · the clock set. */
export const cardOpens = (open: boolean, readFailed: boolean, active: boolean, cardsW: readonly number[], win: number, tried: ReadonlySet<number>) =>
  open && !readFailed && !active && win > 0 && !cardsW.includes(win) && !tried.has(win)
/** N1: the idempotency scope of an action — the card: the last card the client saw; the pick: the call's card. */
export function idemScope(islem: string | null, activeW: number | null, lastW: number | null): string {
  if (islem === 'kart') return `kart:${lastW ?? -1}`
  if (islem === 'sec') return `sec:${activeW ?? -1}`
  return islem ?? ''
}
/** The active card's strip axis W … W + WIN_MS − 1 min; WIN_MS ≤ 1 min or absent → none. */
/** X195 (iOS SKP18Kapi.seritNoktalari, sk-x195): the CUM. DELTA strip's points. While the card is in its WINDOW the server
 *  sends `seri: []` (`akis.ts`: measured only at the close), so the card's symbol's watch strip (`serit` + `olusan`) is
 *  filtered to the card's window [W, W + WIN_MS) — the same formula (cumulative bought − sold from the window start), so at
 *  the close it hands over to the card's own `seri` without a jump. No card → the whole watch strip; a card with a series →
 *  that series (every other state speaks with the card's own measure). */
export function stripPoints(card: { W: number; durum: CardState; seri: readonly StripPoint[] } | null, winMs: number | null, serit: readonly StripPoint[], olusan: StripPoint | null): StripPoint[] {
  const watch = [...serit, ...(olusan ? [olusan] : [])]
  if (!card) return watch
  if (card.seri.length > 0 || card.durum !== 'PENCERE') return [...card.seri]
  return watch.filter((n) => n.dakikaMs >= card.W && (winMs == null || n.dakikaMs < card.W + winMs))
}
/** X195 (iOS SKP18Kapi.buPencereGorunur): «This window» (the forming minute) shows with no card and while the card is in
 *  its WINDOW; in record / call / lock the card's own measure speaks. */
export const thisWindowShown = (state: CardState | null) => state == null || state === 'PENCERE'
export const stripAxis = (W: number, winMs: number | null): [number, number] | null => (winMs != null && winMs > 60_000 ? [W, W + winMs - 60_000] : null)
/** 566: tries per window (the first + 3). */
export const CARD_TRY_CAP = 4
/** 566: a transient answer (lost request · limited · simultaneous) tries the same window again after 2 · 4 · 8 s; at the cap
 *  or on a lasting answer (accepted · a 409 refusal · campaign closed) → null (no flood). */
export const cardBackoff = (transient: boolean, tries: number): number | null => (transient && tries >= 1 && tries < CARD_TRY_CAP ? 2 ** tries : null)

// ═══ SKP18Sunum ══════════════════════════════════════════════════════════════════════════════════════════════════════
/** The window clock on the device's zone `HH:mm` (566 · KARAR 16: the player sees their own clock; W stays the server's). */
export function clock(ms: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).formatToParts(new Date(ms))
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '00'
  return `${get('hour')}:${get('minute')}`
}
/** `BTCUSDT` → `BTC`. */
export const short = (sym: string) => (sym.endsWith('USDT') ? sym.slice(0, -4) : sym)
/** «WINDOW 14:15 · BTC». */
export const windowText = (W: number, sym: string, w: Words, timeZone?: string) => `${w.t('p18.pencere', { p1: clock(W, timeZone) })} · ${short(sym)}`
/** The reading's name — only the server's key; an unknown reading «—». */
export const readingName = (o: AnyReading | null | undefined, w: Words) => (o == null || o === 'unknown' ? DASH : w.t(`p18.okuma.${o}`))

export type Role = 'vurgu' | 'amber' | 'veri' | 'zarar' | 'soluk' | 'metin' | 'kazanc'
/** The active card's badge (in-between states 5–7). issue 435 (iOS SKP18Sunum.rozetSozu): a shut call (`callClosed`, the
 *  keys' gate) is not «CALL OPEN» — muted WAITING, no dot, until the server writes NOT PICKED / VOID. */
export function badgeOf(d: CardState, w: Words, callClosed = false): { text: string; role: Role; dot: boolean } | null {
  if (d === 'CAGRI' && callClosed) return { text: w.t('durum.bekliyor'), role: 'soluk', dot: false }
  if (d === 'PENCERE') return { text: w.t('p18.pencereSuruyor'), role: 'soluk', dot: true }
  if (d === 'KAYIT') return { text: w.t('p15.kayitBekleniyor'), role: 'soluk', dot: false }
  if (d === 'CAGRI') return { text: w.t('p18.cagriAcik'), role: 'amber', dot: true }
  return null
}
/** The book row's right word and role (pilot frame 4). The reading and the hit come only on a terminal card. issue 435 (iOS
 *  SKP18Sunum.defterSozu): the shut call's row says the badge's muted WAITING. */
export function bookText(k: BookRow, w: Words, callClosed = false): { text: string; role: Role } {
  if (k.durum === 'CAGRI' && callClosed) return { text: w.t('durum.bekliyor'), role: 'soluk' }
  switch (k.durum) {
    case 'PENCERE':
      return { text: w.t('p18.pencereSuruyor'), role: 'soluk' }
    case 'KAYIT':
      return { text: w.t('p15.kayitBekleniyor'), role: 'soluk' }
    case 'CAGRI':
      return { text: w.t('p18.cagriAcik'), role: 'amber' }
    case 'SECILMEDI':
      return { text: w.t('p03.secilmedi'), role: 'soluk' }
    // «VOID · NO DATA» only for nodata; an offline VOID is bare VOID, its reason in the footnote (375 frame).
    case 'VOID':
      return { text: k.voidNeden === 'nodata' ? w.t('durum.void') : w.t('p12.void'), role: 'soluk' }
    case 'unknown':
      return { text: DASH, role: 'soluk' }
    case 'KILITLI': {
      const name = readingName(k.secim, w)
      if (k.isabet == null) return { text: name, role: 'metin' }
      return { text: `${name} · ${w.t(k.isabet ? 'p10.isabet' : 'p10.iska')}`, role: k.isabet ? 'kazanc' : 'zarar' }
    }
  }
}
/** The VOID footnote by its reason; none / unknown → the general VOID line. */
export const voidNote = (n: VoidReason | null, w: Words) => (n === 'nodata' ? w.t('p18.void.nodata') : n === 'offline' ? w.t('p18.void.offline') : w.t('durum.void'))
/** «Bands: flat < 0.3 units · no push < 10%» — P_FLAT (range units) · D_FLAT (a share → percent units, the unit only). */
export function bandText(pFlat: number | null, dFlat: number | null, w: Words): string | null {
  if (pFlat == null || dFlat == null) return null
  return w.t('p18.bant', { p1: fmtNumber(pFlat, w.lang, { min: 0, max: 2 }), p2: fmtNumber(ratePercent(dFlat), w.lang, { min: 0, max: 1 }) })
}
/** The watch's forming minute's cumulative delta; null (or a hole) «—». */
/** X216 (iOS d2439be4 `SKP18Kapi.olusanHanesi` / `olusanMetni`): «This window» at a FIXED 2 digits (the role of BOUGHT / SOLD,
 *  X196); signed as iOS `(v > 0 ? "+" : "") + SKSayi.sayi(v, hane: 2)` — a zero body is unsigned («0.00», never «-0.00»). */
export const FORMING_DIGITS = 2
export function formingText(n: StripPoint | null | undefined, lang: MoneyLang): string {
  const v = n?.birikimli
  if (v == null) return DASH
  const d = { min: FORMING_DIGITS, max: FORMING_DIGITS }
  const body = fmtNumber(Math.abs(v), lang, d)
  return (v > 0 ? '+' : v < 0 && /[1-9]/.test(body) ? '-' : '') + body
}
/** X210 (iOS sk-x211 `SKP18Kapi.kayitliSecim` / `secimKaydiSilinir`, KARAR 155 b spirit: the player's choice is not wiped
 *  silently): the NEXT choice survives a page reload while the run lasts — one slot local record "<runId>|<symbol>"
 *  (the iOS key `SKKalipAkis.siradakiSecim`; the web keeps its `sk:` prefix so the demo reset clears it). */
export const CHOICE_KEY = 'sk:p18.siradakiSecim'
export const choiceRecord = (runId: string, symbol: string) => `${runId}|${symbol}`
const splitRecord = (r: string): { run: string; sym: string } | null => {
  const i = r.lastIndexOf('|')
  if (i < 0) return null
  const run = r.slice(0, i)
  const sym = r.slice(i + 1)
  return run && sym ? { run, sym } : null
}
/** Read back only for the SAME open run and a symbol of the lesson's `SYMS`; otherwise null (today's behaviour). */
export function savedChoice(record: string | null, runId: string, runOpen: boolean, symbols: readonly string[]): string | null {
  const k = runOpen && record != null ? splitRecord(record) : null
  return k && k.run === runId && symbols.includes(k.sym) ? k.sym : null
}
/** Removed when it is this run's record and the run is no longer open; an unreadable record too; another run's never. */
export function choiceRecordCleared(record: string | null, runId: string, runOpen: boolean): boolean {
  if (record == null) return false
  const k = splitRecord(record)
  return k == null ? true : !runOpen && k.run === runId
}
/** X211 (iOS sk-x211 `SKP18Kapi.farkHanesi`; pilot P18-T095 prints every delta share with 0 digits): DELTA · SHARE at a FIXED 0 digits — the old
 *  0…1 put «−13%» beside «−10.6%» in one role. */
export const DELTA_DIGITS = 0
/** iOS `SKSayi.yuzde(p, hane: DELTA_DIGITS)`: signed, a zero body unsigned; EN +11% · TR +%11. */
export function signedPercent(p: number, lang: MoneyLang): string {
  if (!Number.isFinite(p)) return DASH
  const d = { min: DELTA_DIGITS, max: DELTA_DIGITS }
  const sign = /[1-9]/.test(fmtNumber(Math.abs(p), lang, d)) ? (p < 0 ? '-' : '+') : ''
  return sign + fmtPercent(Math.abs(p), lang, d)
}
/** iOS `SKP18Kapi.farkPayi`: the delta share (`dX`, a 0…1 fraction) as a signed percent at DELTA_DIGITS. */
export const deltaShare = (dX: number, lang: MoneyLang) => signedPercent(ratePercent(dX), lang)
/** The measure rows after the lock (the server's `ol`). */
export function measureRows(o: Measure, lang: MoneyLang) {
  return {
    fiyat: `${o.pX > 0 ? '+' : ''}${fmtNumber(o.pX, lang, { min: 2, max: 2 })}`,
    fark: deltaShare(o.dX, lang),
    // X196 (iOS sk-x195 `hane: 2`): both sides fixed at two digits («80.06 / 99.10», never «80.06 / 99.1»).
    // X224 (KARAR 158 a): the pair in the count look, its digits from the larger number (< 100 two digits = X196's «80.06 / 99.10»)
    alinanSatilan: fmtCountPair(o.alinan, o.satilan, lang),
    atr: `$${fmtNumber(o.atr, lang, { min: 2, max: 2 })}`,
  }
}
/** X224 (KARAR 158 d · pilot `:127-134`): the «This window» card's three rows in pilot order — PRICE · UNITS (`pX`, signed, 2
 *  digits as the locked card) · DELTA · SHARE (`dX`, 0 digits, X211) · BOUGHT / SOLD (the count pair); no window → «—». */
export function windowRows(p: WindowMeasure | null, lang: MoneyLang): { fiyat: string; fark: string; alinanSatilan: string } {
  if (!p) return { fiyat: DASH, fark: DASH, alinanSatilan: DASH }
  return {
    fiyat: p.pX == null ? DASH : `${p.pX > 0 ? '+' : ''}${fmtNumber(p.pX, lang, { min: 2, max: 2 })}`,
    fark: deltaShare(p.dX, lang),
    alinanSatilan: fmtCountPair(p.alinan, p.satilan, lang),
  }
}
/** X224 (iOS d2cb76cb `SKP18Kapi.pencereGecerli`): the window measure is shown only while it is the CURRENT window's (its `W`
 *  is the window start the clock divides now into; no clock, or the window turned → none → «—»). */
export const windowValid = (W: number | null | undefined, nowW: number) => W != null && nowW > 0 && W === nowW
export const currentWindow = (row: WatchRow | null, nowW: number): WindowMeasure | null => (row?.pencere && windowValid(row.pencere.W, nowW) ? row.pencere : null)
/** X224 (KARAR 158 c · pilot `:811` · iOS `SKP18Kapi.cipAlti`): a chip's second line — the coin whose call is open says CALL
 *  (`cagri.kisa`); otherwise its current window's `dX` at 0 digits; no measure → «—». */
export function chipLine(sym: string, p: WindowMeasure | null, active: { sym: string; durum: string } | null, w: Words): string {
  if (active && active.sym === sym && active.durum === 'CAGRI') return w.t('p18.cagri.kisa')
  return p ? deltaShare(p.dX, w.lang) : DASH
}
/** The call bar's ratio (iOS SKP16Sunum.sayacOrani): seconds left rounded UP over CALL_S, bounded; unknown → null. */
export const callRatio = (leftS: number | null, callS: number | null) => (leftS == null || callS == null || callS <= 0 || !Number.isFinite(leftS) ? null : Math.min(1, Math.max(0, Math.ceil(leftS)) / callS))

// ═══ SKP18PiyasaSayimi — a COUNT of the server's verdict rows (no reading derived) ══════════════════════════════════════
export type MarketCount = { okuma: Record<Reading, number>; kesik: number; tam: number }
export function marketCount(rows: readonly Verdict[] | null | undefined): MarketCount | null {
  if (!rows) return null
  const okuma: Record<Reading, number> = { H: 0, A: 0, D: 0, B: 0 }
  let kesik = 0
  for (const r of rows) {
    if (r.kind === 'kesik') kesik += 1
    else if (r.okuma !== 'unknown') okuma[r.okuma] += 1
  }
  return { okuma, kesik, tam: okuma.H + okuma.A + okuma.D + okuma.B }
}
/** The SHARE cell: the server's 0–1 share in percent units (pilot `pcS(…, 0)`; EN 30% · TR %30); none / out of range «—». */
export const shareText = (v: number | null | undefined, lang: MoneyLang) => (v == null || !Number.isFinite(v) || v < 0 || v > 1 ? DASH : fmtPercent(ratePercent(v), lang, { min: 0, max: 0 }))

// ═══ SKP18KarneSunum ═════════════════════════════════════════════════════════════════════════════════════════════════
const whole = (n: number, lang: MoneyLang) => fmtNumber(n, lang, { min: 0, max: 0 })
/** «hit / counted» — two server numbers (no rate is written). */
export const hitText = (hit: number, counted: number, lang: MoneyLang) => `${whole(hit, lang)} / ${whole(counted, lang)}`
/** The lazy reading + its hits; none «—». */
export const lazyText = (t: Scorecard['tur']['tembel'], w: Words) => (t ? `${readingName(t.okuma, w)} · ${whole(t.isabet, w.lang)}` : DASH)
/** «n · hits HIT» — two server numbers. */
export const pickText = (s: { n: number; isabet: number }, w: Words) => `${whole(s.n, w.lang)} · ${whole(s.isabet, w.lang)} ${w.t('p10.isabet')}`
export const wholeText = whole

// ═══ SKP18FarkSeridi geometry (pilot frames 2–3): one point a minute, 0 at the window start, broken at a hole ════════════
// SVG path data (not read as text): a tenth of a unit is enough.
const tenth = (v: number) => String(Math.round(v * 10) / 10)
export type StripGeometry = { zeroY: number; band: { y: number; h: number } | null; d: string; broken: boolean }
/** The strip in a `w × h` box: the scale is the largest |value| of the points, the band and 0, × 1.1; x from the axis (else
 *  the points' own range). A hole (`birikimli` null), a skipped minute or a window start (WIN_MS) opens a new segment. */
export function stripGeometry(points: readonly StripPoint[], band: { alt: number; ust: number } | null, axis: [number, number] | null, winMs: number | null, w = 1000, h = 64, pad = 6, inset = 4): StripGeometry {
  const values = [...points.flatMap((p) => (p.birikimli == null ? [] : [p.birikimli])), ...(band ? [band.alt, band.ust] : []), 0]
  const top = Math.max(Math.max(...values.map(Math.abs)), Number.MIN_VALUE) * 1.1
  const times = points.map((p) => p.dakikaMs)
  const first = axis?.[0] ?? (times.length ? Math.min(...times) : 0)
  const last = axis?.[1] ?? (times.length ? Math.max(...times) : first)
  const width = Math.max(1, w - 2 * pad)
  const x = (ms: number) => pad + width * (last > first ? (ms - first) / (last - first) : 0)
  const y = (v: number) => h / 2 - (v / top) * (h / 2 - inset)
  const parts: string[] = []
  let open = false
  let prev: number | null = null
  for (const p of [...points].sort((a, b) => a.dakikaMs - b.dakikaMs)) {
    if (p.birikimli == null) {
      open = false
      prev = null
      continue
    }
    const start = winMs != null && winMs > 0 && p.dakikaMs % winMs === 0
    parts.push(`${open && prev != null && p.dakikaMs - prev <= 60_000 && !start ? 'L' : 'M'}${tenth(x(p.dakikaMs))} ${tenth(y(p.birikimli))}`)
    open = true
    prev = p.dakikaMs
  }
  const b = band ? { y: y(Math.max(band.alt, band.ust)), h: Math.max(1, y(Math.min(band.alt, band.ust)) - y(Math.max(band.alt, band.ust))) } : null
  return { zeroY: y(0), band: b, d: parts.join(' '), broken: points.some((p) => p.birikimli == null) }
}

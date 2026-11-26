// TRAIN · P09 `rejim` «Trend or Range» — the pure layer (no React, no colour), the web twin of iOS `SKP09Saf` +
// `SKP09Sunum` (SKP09Parcalari.swift, the P09-SAF block) and the model readers `SKTrainRejimGorunurDurumu` /
// `SKTrainRejimOnizlemeDTO` (SKTrainModelleri.swift). Pinned to iOS's own probe (sk_p09_okuma_probe.swift) and fixture
// (sk_p09_t9_fikstur.json) by tests/w-train-p09.test.ts.
// NO MATH (KARAR 61 · T1): the box, ATR, position, thresholds, measures, `k`, the result and right/wrong (`olay.anahtar`)
// are the server's (`gorunurDurum` / `onizleme`); the client only picks and formats. NOTHING MADE UP (KARAR 97): OFFLINE →
// the lock is closed, a price is «—».
import { fmtNumber, fmtPercent, type MoneyLang } from '@ch/sk-core/core/format'
import { readPreview as readPreviewShape, readVisible as readVisibleShape } from '../../../../api/train/rejim'
import type { CumleSatiri, RejimGorunurDurum, RejimOnizlemeDto, TurYeri } from '../../../../api/train-sozlesme'
import { i18n } from '../../../../i18n'
import { ratePercent } from '../../ledger/sunum'
import { countdownText, spokenCountdown } from '../../../../core/sayac'

export const DASH = '—'
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const int = (v: unknown): number | null => {
  const n = num(v)
  return n != null && Number.isInteger(n) ? n : null
}

// ── words (iOS AppLocale.t; `sk.train.X` → `train:X`; the language is a parameter → EN and TR in one test run) ────────
export type Words = { lang: MoneyLang; t: (key: string, values?: Record<string, string>) => string; plural: (key: string, n: number, values?: Record<string, string>) => string }
export const appWords = (lang: MoneyLang): Words => ({
  lang,
  t: (key, values) => i18n.t(`train:${key}`, { ...values, lng: lang }),
  plural: (key, n, values) => i18n.t(`train:${key}`, { ...values, count: n, lng: lang }),
})

// ── the model (Server RejimGorunurDurumSemasi / RejimOnizlemeDtoSemasi; iOS SKTrainRejim*) ───────────────────────────
export const DECISIONS = ['TREND', 'YATAY'] as const
export type Decision = (typeof DECISIONS)[number]
export const STATES = ['run', 'range', 'trend', 'mixed', 'void'] as const
export type State = (typeof STATES)[number]
export const PLACES = ['ICERIDE', 'UST', 'ALT'] as const
export type Place = (typeof PLACES)[number]
export type Position = { yer: Place; atr: number }
export const LOCK_REASONS = ['MAXO', 'SPACE', 'HAZIR_DEGIL', 'TUR_DOLU', 'OFFLINE'] as const
/** A lock reason this build does not know (iOS `.bilinmeyen`): the lock stays closed, no reason line is written. */
export type LockReason = (typeof LOCK_REASONS)[number] | 'unknown'
export const REFUSALS = ['MAXO', 'SPACE', 'HAZIR_DEGIL', 'TUR_DOLU'] as const
export type Refusal = (typeof REFUSALS)[number]
export const BOX_CHANGED_REASONS = ['KAPANIS', 'OTURUYOR'] as const
export type Waiting = 'PUANLANIYOR' | 'KAYIT_BEKLENIYOR'

type RawRead = RejimGorunurDurum['okumalar'][number]
export type Read = Omit<RawRead, 'rejim' | 'st' | 'konum' | 'sonKonum'> & { rejim: Decision; st: State; konum: Position | null; sonKonum: Position | null }
export type Visible = { okumalar: Read[]; sayac: { acik: number; puanlanan: number; dogru: number; serbest: number | null }; turYeri: TurYeri | null; bekliyor: Waiting | null; canli: { fiyat: number; zamanMs: number } | null }
export type Preview = Omit<RejimOnizlemeDto, 'neden'> & { neden: LockReason | null }
export type Box = NonNullable<RejimOnizlemeDto['kutu']>
export type Interval = '15m' | '1h'

const known = <T extends string>(xs: readonly T[], v: unknown): v is T => typeof v === 'string' && (xs as readonly string[]).includes(v)
const fill = (o: Obj, keys: readonly string[]) => {
  const c = { ...o }
  for (const k of keys) if (!(k in c)) c[k] = null
  return c
}
const READ_NULLABLE = ['konum', 'sonKonum', 'sonKapanis', 'resT', 'endClose', 'olay'] as const
const VISIBLE_NULLABLE = ['turYeri', 'bekliyor', 'canli'] as const
const PREVIEW_NULLABLE = ['kutu', 'atr', 'neden', 'kalanMum', 'sonrakiKilitMs', 'canli'] as const
// iOS `Konum(h)`: an unknown place or a negative distance is no position (the read stays, the row says «—»).
const positionOf = (v: unknown): Position | null => {
  const o = obj(v)
  const a = num(o?.atr)
  return o && known(PLACES, o.yer) && a != null && a >= 0 ? { yer: o.yer, atr: a } : null
}
// iOS `SKTrainCanliFiyat(h)` / `SKTrainTurYeri(h)`: a malformed optional part is absent, not a broken state.
const liveOf = (v: unknown) => {
  const o = obj(v)
  const f = num(o?.fiyat)
  const z = num(o?.zamanMs)
  return f != null && z != null ? { fiyat: f, zamanMs: z } : null
}
const placeOf = (v: unknown): TurYeri | null => {
  const o = obj(v)
  const a = int(o?.turNo)
  const b = int(o?.yer)
  return a != null && b != null ? { turNo: a, yer: b } : null
}

/** `gorunurDurum` of a P09 round (iOS `SKTrainRejimGorunurDurumu.init?`): the generated reader + iOS's own refusals —
 *  an unknown decision or state code, `n < 1`, `pencereMum < 1` or a non-whole count → the WHOLE state is null (no half
 *  list); an absent optional key = null; `sayac.serbest` absent → null (the «x OF 3 FREE» row is not drawn, the client
 *  never computes MAXO − open). */
export function readVisible(v: unknown): Visible | null {
  const raw = obj(v)
  if (!raw || !Array.isArray(raw.okumalar) || !obj(raw.sayac)) return null
  const reads: Obj[] = []
  for (const x of raw.okumalar) {
    const o = obj(x)
    if (!o) return null
    reads.push(fill({ ...o, konum: positionOf(o.konum), sonKonum: positionOf(o.sonKonum) }, READ_NULLABLE))
  }
  const sayac = obj(raw.sayac)!
  const serbest = int(sayac.serbest)
  const o = fill({ ...raw, okumalar: reads, sayac: { ...sayac, serbest: serbest ?? 0 }, turYeri: placeOf(raw.turYeri), canli: liveOf(raw.canli) }, VISIBLE_NULLABLE)
  if (o.bekliyor != null && !known(['PUANLANIYOR', 'KAYIT_BEKLENIYOR'] as const, o.bekliyor)) o.bekliyor = null
  const g = readVisibleShape(o)
  if (!g) return null
  for (const z of g.okumalar) if (!known(DECISIONS, z.rejim) || !known(STATES, z.st) || z.n < 1 || z.pencereMum < 1) return null
  return { ...g, okumalar: g.okumalar as Read[], sayac: { ...g.sayac, serbest }, bekliyor: g.bekliyor as Waiting | null }
}

/** `GET /sefer/:id/onizleme` (iOS `SKTrainRejimOnizlemeDTO`, Decodable): absent optional key = null; an unknown lock
 *  reason → 'unknown' (iOS `.bilinmeyen`). */
export function readPreview(v: unknown): Preview | null {
  const raw = obj(v)
  if (!raw) return null
  const p = readPreviewShape(fill(raw, PREVIEW_NULLABLE))
  if (!p) return null
  return { ...p, neden: p.neden == null ? null : known(LOCK_REASONS, p.neden) ? p.neden : 'unknown' }
}

// ═══ SKP09Saf ═══════════════════════════════════════════════════════════════════════════════════════════════════════

/** The draft band's id (before the lock) — the locked reads carry their own. */
export const DRAFT_BAND = 'train.p09.taslak'

/** A running read (pilot `isAct`): only `run`. */
export const running = (o: Pick<Read, 'st'>) => o.st === 'run'

/** Right or wrong — from the SERVER's event sentence (`train:p09.olay.<st>.dogru|yanlis`); running, UNDECIDED, VOID null. */
export function right(o: Pick<Read, 'olay'>): boolean | null {
  const a = o.olay?.anahtar
  if (a == null) return null
  if (a.endsWith('.dogru')) return true
  if (a.endsWith('.yanlis')) return false
  return null
}

const byResultNewest = (a: Read, b: Read) => (b.resT ?? 0) - (a.resT ?? 0)
/** The list (pilot `listCalls`): running reads by `n`, then the results newest first; at most 3. */
export function list(zs: readonly Read[]): Read[] {
  const r = zs.filter(running).sort((a, b) => a.n - b.n)
  const done = zs.filter((z) => !running(z)).sort(byResultNewest)
  return [...r, ...done].slice(0, 3)
}

/** Frame 3's read (pilot `focusCall`): the latest locked running read; none → the latest result. */
export function focus(zs: readonly Read[]): Read | null {
  const maxBy = (xs: readonly Read[], k: (z: Read) => number) => xs.reduce<Read | null>((m, z) => (m == null || k(z) > k(m) ? z : m), null)
  return maxBy(zs.filter(running), (z) => z.lockT) ?? maxBy(zs.filter((z) => !running(z)), (z) => z.resT ?? 0)
}

/** Why the lock is closed (in-between state 2); open → null. No preview yet → `waiting` (the first load: no line, the
 *  buttons wait); the preview request failed → OFFLINE. */
export type Reason = { kind: 'gate'; neden: LockReason; kalanMum: number | null; sonrakiKilitMs: number | null } | { kind: 'waiting' }
export function reason(o: Preview | null, unreadable: boolean): Reason | null {
  if (!o) return unreadable ? { kind: 'gate', neden: 'OFFLINE', kalanMum: null, sonrakiKilitMs: null } : { kind: 'waiting' }
  if (o.kilitAcik && o.kutu != null && o.atr != null) return null
  return { kind: 'gate', neden: o.neden ?? 'HAZIR_DEGIL', kalanMum: o.kalanMum, sonrakiKilitMs: o.sonrakiKilitMs }
}

/** d1 Z3 · P10 KUYRUK K8: the server answered the preview but it could not be read — 429 `limited` · another 4xx
 *  `refused` · else `server` (not OFFLINE: the server is up, KARAR 97). */
export type ServerFailure = 'limited' | 'refused' | 'server'
export function serverFailure(status: number): ServerFailure {
  if (status === 429) return 'limited'
  if (status >= 400 && status <= 499) return 'refused'
  return 'server'
}

/** `POST /sefer/:id/tur` decision: `{rejim, kutuSonMumMs}` — the last candle of the box on screen (S7: seen = locked). */
export function lockBody(r: Decision, o: Preview | null): { rejim: Decision; kutuSonMumMs: number } | null {
  const k = o?.kutu
  if (!k || o?.kilitAcik !== true) return null
  return { rejim: r, kutuSonMumMs: k.sonMumMs }
}

/** The bar time of the chart's interval (`15m` · `1h`, the server's `baslangic`); another interval → null. */
export const barOf = (b: Box['baslangic'], interval: string): number | null => (interval === '15m' ? b['15m'] : interval === '1h' ? b['1h'] : null)

/** Chart bands: before the lock the draft box (label «LAST 4H», the server's box) + the running reads' boxes. The start
 *  is the server's bar time (`baslangic[interval]`, O6); the client never divides. */
export type Band = { id: string; top: number; bottom: number; startSec: number | null; draft: boolean }
export function bands(o: Preview | null, zs: readonly Read[], interval: string, offline: boolean): Band[] {
  const sec = (ms: number | null) => (ms == null ? null : ms / 1_000)
  const b: Band[] = zs
    .filter(running)
    .sort((a, c) => a.n - c.n)
    .map((z) => ({ id: `train.p09.okuma.${z.id}`, top: z.ust, bottom: z.alt, startSec: sec(barOf(z.baslangic, interval)), draft: false }))
  const k = o?.kutu
  if (!offline && k) b.push({ id: DRAFT_BAND, top: k.ust, bottom: k.alt, startSec: sec(barOf(k.baslangic, interval)), draft: true })
  return b
}
/** The draft box's «LAST 4H» label INSIDE the band (pilot `plot` :465, `b.draft`: 4 px right of the band start, baseline
 *  `max(top + 11, bottom - 4)`). Inputs are the chart's own scale (TrainChart `onApi`: the bar's x and the previous candle's
 *  x, the edges' y); the band start is the midpoint of the two candles (the layer's own rule), none → the left edge. The
 *  band entirely off the price area → null (the chart's edge label «↑/↓» speaks then). Display arithmetic only. */
export const LABEL_PAD = 4
export function labelSpot(xBar: number | null, xPrev: number | null, yTop: number | null, yBottom: number | null, height: number): { x: number; y: number } | null {
  if (yTop == null || yBottom == null || !(height > 0)) return null
  const top = Math.min(yTop, yBottom)
  const bottom = Math.max(yTop, yBottom)
  if (bottom < 0 || top > height) return null
  const start = xBar != null && xPrev != null ? Math.max(0, (xBar + xPrev) / 2) : 0
  return { x: start + LABEL_PAD, y: Math.min(height - 2, Math.max(11, top + 11, bottom - 4)) }
}
/** iOS `bant(_:)`: the draft .09, a locked read .16 (the data role). */
export const bandOpacity = (b: Pick<Band, 'draft'>) => (b.draft ? 0.09 : 0.16)

/** The event diff's trace: read id → state. On opening null (no old event plays, KARAR 143 «only fresh»). */
export const trace = (zs: readonly Read[]): Record<string, State> => {
  const t: Record<string, State> = {}
  for (const z of zs) if (!(z.id in t)) t[z.id] = z.st
  return t
}
/** Running → result transitions (the server's `rejimGecisleri` mirror): reads `run` in the previous trace, now a result. */
export function newResults(old: Readonly<Record<string, State>> | null, next: readonly Read[]): Read[] {
  if (!old) return []
  return next.filter((z) => !running(z) && old[z.id] === 'run')
}
/** The event sound (KARAR 143 · P04 table): right `win` · wrong `loss` · UNDECIDED / VOID `dismiss`. */
export type Sound = 'win' | 'loss' | 'dismiss'
export function sound(o: Pick<Read, 'olay'>): Sound {
  const r = right(o)
  return r === true ? 'win' : r === false ? 'loss' : 'dismiss'
}
/** The preview is read again once at the next 15m close (`sonrakiKapanisMs`, the server's moment); wait ≥ 1 s. */
export const refreshWait = (nextCloseMs: number, nowMs: number, delaySec: number) => Math.max(1, (nextCloseMs - nowMs) / 1_000) + Math.max(0, delaySec)

/** The event that a read's results say once (the latest by `resT`). */
export const latest = (zs: readonly Read[]): Read | null => zs.reduce<Read | null>((m, z) => (m == null || (z.resT ?? 0) > (m.resT ?? 0) ? z : m), null)

// ═══ SKP09Sunum (format) ═══════════════════════════════════════════════════════════════════════════════════════════

const whole = (n: number, w: Words) => fmtNumber(n, w.lang, { min: 0, max: 0 })
/** A count (iOS `SKSayi.sayi(_, hane: 0)`). */
export const countText = whole
/** iOS `SKSayi.fiyat(_, hane: 0)`: `$` in front, ASCII minus before it; not finite → «—». */
export const price0 = (f: number, w: Words) => (Number.isFinite(f) ? (f < 0 && whole(f, w).startsWith('-') ? `-$${whole(-f, w)}` : `$${whole(f, w)}`) : DASH)
/** The box's edges «$lo – hi» (pilot `$f0(lo) – f0(hi)`). */
export const boxText = (top: number, bottom: number, w: Words) => `${price0(bottom, w)} – ${whole(top, w)}`
export const priceText = (f: number | null | undefined, w: Words) => (f == null ? DASH : price0(f, w))
export const atrText = (a: number, w: Words) => `${fmtNumber(a, w.lang, { min: 2, max: 2 })} ATR`
/** DIRECTION SHARE: the server's 0…1 share as a whole percent (iOS `SKSayi.bps(yonPayi * 10_000, hane: 0...0)`). */
export const shareText = (s: number, w: Words) => fmtPercent(ratePercent(s), w.lang, { min: 0, max: 0 })

/** The position line (pilot `posTxt`): INSIDE · «+x ATR» · «-x ATR»; none → «—» (OFFLINE / record pending). */
export function positionText(k: Position | null, w: Words): string {
  if (!k) return DASH
  const x = fmtNumber(k.atr, w.lang, { min: 2, max: 2 })
  if (k.yer === 'ICERIDE') return w.t('p09.konum.ICERIDE')
  return w.t(k.yer === 'UST' ? 'p09.konum.UST' : 'p09.konum.ALT', { p1: x })
}
export const decisionText = (r: Decision, w: Words) => w.t(r === 'TREND' ? 'p09.karar.TREND' : 'p09.karar.YATAY')
/** iOS `SKTrainRejimDurumu.metinAnahtari`: `p09.durum.<code>`. */
export const stateText = (s: State, w: Words) => w.t(`p09.durum.${s}`)

/** The server's moment (ms) → «HH:mm» on the device clock (pilot `hm`); display only. */
export function clockText(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}`
}

/** The reason line (in-between state 2). SPACE plural with the server's remaining candles; no number → no line (no made
 *  up number), the countdown still from the server's moment. An unknown reason → no line (the lock stays closed). */
export function reasonText(s: Reason, w: Words): string | null {
  if (s.kind === 'waiting') return null
  switch (s.neden) {
    case 'MAXO':
      return w.t('p09.kilit.MAXO')
    case 'SPACE':
      return s.kalanMum == null ? null : w.plural('p09.kilit.SPACE', s.kalanMum, { p1: whole(s.kalanMum, w) })
    case 'HAZIR_DEGIL':
      return w.t('p09.kilit.HAZIR_DEGIL')
    case 'TUR_DOLU':
      return w.t('p09.kilit.TUR_DOLU')
    case 'OFFLINE':
      return w.t('p09.kilit.OFFLINE')
    default:
      return null
  }
}
const leftSeconds = (targetMs: number, nowMs: number) => Math.max(0, Math.ceil((targetMs - nowMs) / 1_000))
const currentLang = (): MoneyLang => (i18n.language === 'tr' ? 'tr' : 'en')
/** The countdown to the server's moment, rounded up, never below 0 — at the cadence's resolution through the one gate
 *  (iOS SKP09Sunum.kalan → TimeWindow.sayac, X341 · X347): «mm:ss» in the last 5 minutes, before that the far form. */
export function left(targetMs: number, nowMs: number, l: MoneyLang = currentLang()): string {
  return countdownText(leftSeconds(targetMs, nowMs), l, (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`)
}
/** `left` for the screen reader (iOS SKP09Sunum.kalanSesli, X347): the same second, unabbreviated. */
export const leftSpoken = (targetMs: number, nowMs: number, l: MoneyLang = currentLang()) => spokenCountdown(leftSeconds(targetMs, nowMs), l)
/** The countdown runs only on SPACE with the server's next-lock moment. */
export const spaceTarget = (s: Reason | null): number | null => (s?.kind === 'gate' && s.neden === 'SPACE' ? s.sonrakiKilitMs : null)

/** The preview's server-answer line (iOS `SunucuHatasi.metin`): 429 · another 4xx · 5xx. */
export function serverFailureText(f: ServerFailure, w: Words): string {
  if (f === 'limited') return i18n.t('trainScreen:rateLimited', { lng: w.lang })
  if (f === 'refused') return i18n.t('trainScreen:requestRefused', { lng: w.lang })
  return i18n.t('trainScreen:serverError', { lng: w.lang })
}

/** The lock's refusal line (iOS `SKTrainHatasi.rejimReddi` / `.kutuDegisti`): 400 INVALID_DECISION with a P09 reason
 *  (SPACE plural with `details.kalanMum`; without it the general 400 line) and 409 BOX_CHANGED's two reasons (none → the
 *  general BOX_CHANGED line). Not a P09 answer → null (the player's own line). `loss`: a refused decision (iOS
 *  `kararReddi` → rdlZarar); the changed box is not the player's error → muted. */
export function refusalText(failure: string | null, neden: string | null | undefined, kalanMum: unknown, w: Words): { text: string; loss: boolean } | null {
  if (failure === 'BOX_CHANGED') return { text: known(BOX_CHANGED_REASONS, neden) ? w.t(`p09.kutuDegisti.${neden}`) : w.t('hata.BOX_CHANGED'), loss: false }
  if (failure !== 'INVALID_DECISION') return null
  // X58 N2: the simultaneous write (ESZAMANLI) is its own line, not the player's error → muted.
  if (neden === 'ESZAMANLI') return { text: w.t('hata.ESZAMANLI'), loss: false }
  if (!known(REFUSALS, neden)) return null
  if (neden === 'SPACE') {
    const n = int(kalanMum)
    return { text: n == null ? w.t('hata.INVALID_DECISION') : w.plural('p09.kilit.SPACE', n, { p1: whole(n, w) }), loss: true }
  }
  return { text: w.t(`p09.kilit.${neden}`), loss: true }
}

/** Frame 1 counter (pilot `OPEN READS n/3 · SCORED · READ RIGHT r/n`); no campaign / round → «—». READ RIGHT only once
 *  something is scored. An open campaign without a round: zero reads is an honest count (pilot 0/3, d1 Z5). */
export type Counter = { acik: number; puanlanan: number; dogru: number }
export function counterCells(c: Counter | null, maxo: number | null, w: Words): [string, string, string] {
  return [
    c && maxo != null ? `${whole(c.acik, w)} / ${whole(maxo, w)}` : DASH,
    c ? whole(c.puanlanan, w) : DASH,
    c && c.puanlanan > 0 ? `${whole(c.dogru, w)} / ${whole(c.puanlanan, w)}` : DASH,
  ]
}
/** «x OF 3 FREE» — only with the server's `sayac.serbest` and the lesson's MAXO. */
export const slotsText = (free: number | null, maxo: number | null, w: Words) => (free == null || maxo == null ? null : w.t('p09.yuva', { p1: whole(free, w), p2: whole(maxo, w) }))

/** The list row's state cell for a running read: STARTS hh:mm before the window opens, else «k/16 · position». */
export const runningCell = (z: Read, nowMs: number, w: Words) =>
  z.k < 1 && nowMs < z.winStart ? w.t('p09.basliyor', { p1: clockText(z.winStart) }) : `${z.k}/${z.pencereMum} · ${positionText(z.konum, w)}`
/** The window bar's share (both numbers the server's; the width is drawing only). */
export const windowShare = (k: number, of: number) => Math.min(k, of) / Math.max(1, of)

/** The result role — ONE table (badge + WINDOW number, d1 D2): colour only from rightness (the server's event key);
 *  TREND / RANGE is the result's name, not right / wrong. */
export type Role = 'kazanc' | 'zarar' | 'veri' | 'soluk'
export function role(z: Pick<Read, 'olay' | 'st'>): Role {
  const r = right(z)
  if (r === true) return 'kazanc'
  if (r === false) return 'zarar'
  return running(z) ? 'veri' : 'soluk'
}

/** The lesson's constants the view needs (SYM → the market symbol is the chart's own read; MAXO). */
export type Constants = Readonly<Record<string, { value: unknown } | undefined>>
export const symbolOf = (k: Constants): string | null => (typeof k.SYM?.value === 'string' && k.SYM.value !== '' ? k.SYM.value : null)
export const maxoOf = (k: Constants): number | null => int(k.MAXO?.value)

export type { CumleSatiri }

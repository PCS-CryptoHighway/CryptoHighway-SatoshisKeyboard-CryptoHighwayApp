// TRAIN · P17 `kabul-ret` «Accepted or rejected» — the pure presenter, the web twin of iOS `SKP17Sunum` (SKP17Parcalari.swift,
// the P17-SAF block; I-P17a) and `SKP17KarneSunum` (SKP17Karnesi.swift, the P17K-SAF block; I-P17b). No React, no colour:
// what to show is decided here and pinned to the iOS guard's own probe (sk_p17_kabul_ret_probe.swift on the Server-schema
// fixture sk_p17_t9_fikstur.json) by tests/w-train-p17.test.ts.
// NO MATH (§3.11 · KARAR 61): the band y0–y1, side, ATR, the lock measures (wick · bodies 1h/4h · visits), distance, move
// back, the turn threshold, the through close, scored closes, right/wrong, counters, the lock reason, the draft's clipped
// range and its refusal — ALL the server's (`gorunurDurum` · `GET /sefer/:id/onizleme`). The one unit change: the wick share
// 0–1 → % (`wickText`). CANDLE n/K is only a drawing clamp (pilot `min(closes+1, K)`), not a measure. Orchestra N1: the
// «ATR(14)» header is `gorunurDurum.atr`, else the preview's `atr` (`atrHeader`); the client computes no ATR.
// P04's shared parts (band fills, window, closeness, move away, the event diff, the pulse) are P04's own (zones/sunum.ts):
// iOS P17 calls `SKBolgeSunum` for them too — one home, not written twice.
import { fmtNumber, fmtPercent, fmtPrice } from '@ch/sk-core/core/format'
import type { MoneyLang } from '@ch/sk-core/core/format'
import type { KabulRetGorunurDurum, KabulRetOnizlemeDto } from '../../../../api/train-sozlesme'
import { ratePercent } from '../../ledger/sunum'
import { FILL_DRAFT, FILL_ENDED, FILL_WATCHED } from '../zones/sunum'

export type Visible = KabulRetGorunurDurum
export type Preview = KabulRetOnizlemeDto
export type RawZone = KabulRetGorunurDurum['bolgeler'][number]
export type Role = 'soluk' | 'amber' | 'veri' | 'metin' | 'zarar' | 'kazanc'
const DASH = '—'
const fin = (x: number | null | undefined): x is number => typeof x === 'number' && Number.isFinite(x)
const n0 = (x: number, l: MoneyLang) => fmtNumber(x, l, { min: 0, max: 0 })
const n2 = (x: number, l: MoneyLang) => fmtNumber(x, l, { min: 2, max: 2 })

/** The server's lock measure (iOS `SKP17Sunum.Olcu`): wick 0–1 or null («—»). */
export type Measure = { fitil: number | null; govde1: number; govde4: number; ziyaret: number }
/** The server's zone, flat (iOS `SKP17Sunum.Bolge`; field by field, no math). */
export type Zone = {
  id: string
  n: number
  side: string
  st: string
  okuma: string | null
  y0: number
  y1: number
  ol: Measure
  lockT: number
  lockP: number
  touchT: number | null
  touchP: number | null
  resT: number | null
  closes: number | null
  bestAtr: number | null
  uzaklikAtr: number | null
  uzaklikFiyat: number | null
  tutmaEsigi: number
  kirilmaKapanisi: number
  puanMumu: number
  dogru: boolean | null
}
/** DTO → the flat zone (iOS `SKP17Sunum.bolge`): an unknown read is null (no word, «—»). */
export const zoneOf = (z: RawZone): Zone => ({
  id: z.id,
  n: z.n,
  side: String(z.side),
  st: String(z.st),
  okuma: z.okuma === 'KABUL' || z.okuma === 'RET' ? z.okuma : null,
  y0: z.y0,
  y1: z.y1,
  ol: { fitil: z.ol.fitil, govde1: z.ol.govde1, govde4: z.ol.govde4, ziyaret: z.ol.ziyaret },
  lockT: z.lockT,
  lockP: z.lockP,
  touchT: z.touchT,
  touchP: z.touchP,
  resT: z.resT,
  closes: z.closes,
  bestAtr: z.bestAtr,
  uzaklikAtr: z.uzaklik?.atr ?? null,
  uzaklikFiyat: z.uzaklik?.fiyat ?? null,
  tutmaEsigi: z.tutmaEsigi,
  kirilmaKapanisi: z.kirilmaKapanisi,
  puanMumu: z.puanMumu,
  dogru: z.dogru,
})

// ── the state (Server `BOLGE_DURUMLARI`; pilot `isAct` · `isTested`) ──────────────────────────────────────────────────
export const active = (st: string) => st === 'wait' || st === 'eval'
export const tested = (st: string) => st === 'held' || st === 'broken' || st === 'flat'

/** The state's word — held · broken are P17's own (TURNED · THROUGH); the other five P04's same-role words (plan §4 S7).
 *  The keys are iOS's minus the `sk.train.` prefix (the web `train` namespace). */
export function stateKey(st: string): string {
  switch (st) {
    case 'wait':
      return 'durum.bekliyor'
    case 'eval':
      return 'p04.durum.eval'
    case 'held':
      return 'p17.durum.held'
    case 'broken':
      return 'p17.durum.broken'
    case 'flat':
      return 'p04.durum.flat'
    case 'expired':
      return 'p04.durum.expired'
    default:
      return 'p04.durum.void'
  }
}
/** The state's role = P04's table: waiting / no reaction / not tested / VOID dim · scoring amber · TURNED data · THROUGH loss
 *  (S7: the colour says the market, the right/wrong says the read). */
export function stateRole(st: string): Role {
  if (st === 'eval') return 'amber'
  if (st === 'held') return 'veri'
  if (st === 'broken') return 'zarar'
  return 'soluk'
}
/** RIGHT / WRONG — only when the server wrote `dogru` (P09's shared words). */
export const rightKey = (d: boolean | null | undefined): string | null => (d == null ? null : d ? 'p09.dogru' : 'p09.yanlis')
/** X102 · S7: the read's result is `kazanc` (the P09/P10/P16 scorecard role); the market's result (TURNED) `veri`. */
export const rightRole = (d: boolean): Role => (d ? 'kazanc' : 'zarar')
/** The toast's tail (pilot `toast` :597-598 · d2 Q5): from the server's `dogru`; none → no tail. */
export const tailKey = (d: boolean | null | undefined): string | null => (d == null ? null : d ? 'p17.olay.dogru' : 'p17.olay.yanlis')
/** The read's word (`p17.okuma.{code}`); unknown → null («—»). */
export const readKey = (r: string | null | undefined): string | null => (r === 'KABUL' || r === 'RET' ? `p17.okuma.${r}` : null)
/** The side's word (P04's shared words). */
export const sideKey = (side: string) => (side === 'S' ? 'p04.taraf.S' : 'p04.taraf.R')

// ── format ──────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Pilot `zname`: side + place in the campaign («S1» · «R2») — the server's two fields side by side. */
export const nameOf = (side: string, n: number) => `${side}${n}`
/** iOS `SKSanalDolar.fiyat` — a market price with its own digits (KARAR 154: the price table, not a fixed count). */
export const priceText = (p: number, l: MoneyLang) => `$${fmtPrice(p, l)}`
/** «$97,150.00 – $97,420.50» (P04's zone row). */
export const rangeText = (y0: number, y1: number, l: MoneyLang) => `${priceText(y0, l)} – ${priceText(y1, l)}`
/** The wick share: the server's 0–1 → % (the ONE unit change; pilot `CK.yuzde` on the share, 0 digits); none or out of range «—». */
export function wickText(f: number | null | undefined, l: MoneyLang): string {
  if (!fin(f) || f < 0 || f > 1) return DASH
  return fmtPercent(ratePercent(f), l, { min: 0, max: 0 })
}
/** BODY CLOSES «1h · 4h» (pilot `bodyC+' · '+bodyC4`). */
export const bodyText = (g1: number, g4: number, l: MoneyLang) => `${n0(g1, l)} · ${n0(g4, l)}`
export const visitText = (n: number, l: MoneyLang) => n0(n, l)
/** DISTANCE TO FIRST TOUCH «2.01 ATR · $830» — the server's two numbers (pilot :629: the gap a whole dollar, P17's fixed
 *  table, KARAR 154 b); none → «—». */
export function distanceText(atr: number | null, price: number | null, l: MoneyLang): string {
  if (!fin(atr) || !fin(price)) return DASH
  return `${n2(atr, l)} ATR · $${n0(price, l)}`
}
/** MOVE BACK FROM THE EDGE «0.29 / 1.00 ATR» — the server's `bestAtr`, the lesson's `AWAY`. */
export const moveBackText = (best: number | null, away: number | null, l: MoneyLang) => `${fin(best) ? n2(best, l) : DASH} / ${fin(away) ? n2(away, l) : DASH} ATR`
/** CANDLE n/K (pilot :571 · :634): scoring reads `closes + 1`, ended `closes`; clamped at K (a drawing guard — the server
 *  reads no more than K). Waiting / not tested / VOID → null (no row). */
export function candleOf(st: string, closes: number | null, k: number): number | null {
  const top = Math.max(k, 1)
  if (st === 'eval') return Math.min(Math.max(closes ?? 0, 0) + 1, top)
  if (tested(st)) return Math.min(Math.max(closes ?? 0, 0), top)
  return null
}
export const candleText = (n: number, k: number, l: MoneyLang) => `${n0(n, l)} / ${n0(k, l)}`
/** LOCKED / TOUCHED «10:00 · $98,250.10» (pilot `hm(z.lockT)+' · $'+f0(z.lockP)`); a time or a price missing → «—». */
export const atAndPrice = (ms: number | null, price: number | null, clock: (ms: number) => string, l: MoneyLang) => (ms == null || price == null ? DASH : `${clock(ms)} · ${priceText(price, l)}`)
/** «x ATR tall» number (the preview's `wAtr`, pilot `CK.fmt(j.wAtr,2)`). */
export const tallText = (wAtr: number, l: MoneyLang) => n2(wAtr, l)
/** N1: the «ATR(14)» header — `gorunurDurum.atr`, else the preview's; neither → null («—»). */
export const atrHeader = (visibleAtr: number | null | undefined, previewAtr: number | null | undefined): number | null => (fin(visibleAtr) ? visibleAtr : fin(previewAtr) ? previewAtr : null)
/** The ATR header's dollars: a whole dollar (pilot `'$'+f0(atrNow)` :540; P09's ATR row). */
export const atrHeaderText = (atr: number | null, l: MoneyLang) => (atr == null ? DASH : `$${n0(atr, l)}`)

// ── list and focus (pilot `listZones` :575-579 · `focusZone` :608-612) ─────────────────────────────────────────────────
/** The open ones by `n` first, then the ended (latest result on top); at most 3. */
export function list(zones: readonly Zone[]): Zone[] {
  const open = zones.filter((z) => active(z.st)).sort((a, b) => a.n - b.n)
  const ended = zones.filter((z) => !active(z.st)).sort((a, b) => (b.resT ?? 0) - (a.resT ?? 0))
  return [...open, ...ended].slice(0, 3)
}
/** Scoring (latest touch) › latest tested › among waiting the smallest server ATR distance (none without one). */
export function focus(zones: readonly Zone[]): Zone | null {
  const maxBy = (xs: readonly Zone[], k: (z: Zone) => number) => xs.reduce<Zone | null>((m, z) => (m == null || k(z) > k(m) ? z : m), null)
  const e = maxBy(zones.filter((z) => z.st === 'eval'), (z) => z.touchT ?? 0)
  if (e) return e
  const d = maxBy(zones.filter((z) => tested(z.st)), (z) => z.resT ?? 0)
  if (d) return d
  return zones.filter((z) => z.st === 'wait' && z.uzaklikAtr != null).reduce<Zone | null>((m, z) => (m == null || (z.uzaklikAtr ?? Infinity) < (m.uzaklikAtr ?? Infinity) ? z : m), null)
}

// ── the band (P04's rule and fills: iOS `SKP17Sunum.dolgu*` = `SKBolgeSunum.dolgu*`, the guard checks the equality) ─────
export type BandRole = 'destek' | 'direnc' | 'soluk' | 'taslak'
export type Band = { id: string; top: number; bottom: number; role: BandRole; fill: number }
export const FILLS = { watched: FILL_WATCHED, ended: FILL_ENDED, draft: FILL_DRAFT } as const
/** Watched in its side's colour .16; an ended / void zone muted .10 only when its result is in the chart's window. */
export function bands(zones: readonly Zone[], windowStartMs: number | null): Band[] {
  return zones.flatMap((z): Band[] => {
    const top = Math.max(z.y0, z.y1)
    const bottom = Math.min(z.y0, z.y1)
    if (active(z.st)) return [{ id: z.id, top, bottom, role: z.side === 'S' ? 'destek' : 'direnc', fill: FILL_WATCHED }]
    if (windowStartMs == null || z.resT == null || z.resT < windowStartMs) return []
    return [{ id: z.id, top, bottom, role: 'soluk', fill: FILL_ENDED }]
  })
}
/** The server's clipped draft (preview `taslak`) as the amber band (pilot `st:'draft'`). */
export const draftBand = (y0: number, y1: number): Band => ({ id: 'taslak', top: Math.max(y0, y1), bottom: Math.min(y0, y1), role: 'taslak', fill: FILL_DRAFT })

// ── the panel mode (pilot `renderPanel` :554-566) ──────────────────────────────────────────────────────────────────────
export type Panel = { kind: 'offline' } | { kind: 'record' } | { kind: 'draft' } | { kind: 'loading' } | { kind: 'lock'; reason: string } | { kind: 'empty'; free: number | null }
/** Order: OFFLINE (read failed · chart offline · preview OFFLINE) › record pending › draft › no preview (loading) › lock
 *  reason › empty. An unknown lock reason is a lock too (no made-up word). */
export function panel(p: { readFailed: boolean; chartOffline: boolean; hasPreview: boolean; previewReason: string | null; recordPending: boolean; hasDraft: boolean; free: number | null }): Panel {
  if (p.readFailed || p.chartOffline || p.previewReason === 'OFFLINE') return { kind: 'offline' }
  if (p.recordPending) return { kind: 'record' }
  if (p.hasDraft) return { kind: 'draft' }
  if (!p.hasPreview) return { kind: 'loading' }
  if (p.previewReason != null) return { kind: 'lock', reason: p.previewReason }
  return { kind: 'empty', free: p.free }
}
/** The lock reason's word: MAXZ · TUR_DOLU the SAME word as the 400 refusal (`p17.ret.*`), HAZIR_DEGIL · OFFLINE `p17.kilit.*`. */
export function lockKey(reason: string): string | null {
  if (reason === 'MAXZ' || reason === 'TUR_DOLU') return `p17.ret.${reason}`
  if (reason === 'HAZIR_DEGIL' || reason === 'OFFLINE') return `p17.kilit.${reason}`
  return null
}
export const REFUSALS = ['MAXZ', 'FIYATI_KAPSIYOR', 'FIYATA_YAKIN', 'TUR_DOLU', 'ZIYARET_YOK'] as const
/** The draft's refusal (`KABUL_RET_RET_NEDENLERI`) → `p17.ret.{code}`; unknown → null (the general 400 line, KARAR 149). */
export const refusalKey = (r: string): string | null => ((REFUSALS as readonly string[]).includes(r) ? `p17.ret.${r}` : null)
/** The three buttons' order (pilot :562 · 535-a T): ACCEPTED · REJECTED · REDRAW, one under the other. */
export const BUTTONS = ['KABUL', 'RET', 'YENIDEN'] as const
/** ACCEPTED / REJECTED open ⇔ the server's `kilitAcik` ∧ no draft refusal (an unknown one closes too) ∧ no request running ∧
 *  not offline. REDRAW is always open (local). */
export const buttonsOpen = (lockOpen: boolean, refusal: string | null, busy: boolean, offline: boolean) => lockOpen && refusal == null && !busy && !offline
/** Drawing locked: offline · the preview said closed · no preview (ATR and gate unknown, pilot `ready`) · not on the drawing
 *  interval (drawing on the lesson's `IV` only; 4H is a look). */
export const drawLocked = (offline: boolean, lockOpen: boolean | null, drawInterval: boolean) => offline || lockOpen !== true || !drawInterval
/** The draft's side while dragging (P04's `draftSideY`, the Server's `bolgeYargisi`): the band's middle below the live price's
 *  y (y grows down) → SUPPORT, else RESISTANCE; no price y → no label. */
export function draftSide(start: number, end: number, liveY: number | null): 'S' | 'R' | null {
  if (liveY == null || !Number.isFinite(liveY) || !Number.isFinite(start) || !Number.isFinite(end)) return null
  return (start + end) / 2 > liveY ? 'S' : 'R'
}
/** The request bodies (iOS `SKTrainKabulRetIstek`): the preview query `a · b · dokunus` (empty without a draft) and the decision
 *  `{cizim: {a, b, dokunus}, okuma}` — both from the same three raw values. */
export type Draft = { a: number; b: number; tap: boolean }
export const previewQuery = (d: Draft | null): Record<string, string> => (d ? { a: String(d.a), b: String(d.b), dokunus: d.tap ? '1' : '0' } : {})
export const decisionBody = (d: Draft, read: 'KABUL' | 'RET') => ({ cizim: { a: d.a, b: d.b, dokunus: d.tap }, okuma: read })

// ═══ the scorecard (frames 4–5; iOS SKP17KarneSunum) ═══════════════════════════════════════════════════════════════════
export type CardRole = Role | 'vurgu'
export type Cell = { text: string; role: CardRole }
export type Line = { label: string; value: Cell }
export type ZoneRow = { name: Cell; read: Cell; wick: Cell; result: Cell; mark: Cell }
export type Words = { lang: MoneyLang; t: (key: string, values?: Record<string, string>) => string }
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

/** A read exists — the scorecard's server count (`tur.okunan`); while the campaign runs the section shows only then. */
export const hasRead = (k: unknown): boolean => (num(obj(obj(k).tur).okunan) ?? 0) > 0

/** The server's zone record → a table row. A record of the wrong shape drops (no made-up row). The state word and role are
 *  the screen's; right / wrong only when the server wrote `dogru`. */
export function zoneRows(raw: readonly unknown[], w: Words): ZoneRow[] {
  return raw.flatMap((h): ZoneRow[] => {
    const o = obj(h)
    const n = num(o.n)
    const side = str(o.side)
    const st = str(o.st)
    if (n == null || side == null || st == null) return []
    const rk = readKey(str(o.okuma))
    const mark: Cell = o.dogru === true ? { text: w.t('p09.dogru'), role: 'kazanc' } : o.dogru === false ? { text: w.t('p09.yanlis'), role: 'zarar' } : { text: DASH, role: 'soluk' }
    return [
      {
        name: { text: nameOf(side, Math.trunc(n)), role: side === 'S' ? 'veri' : 'zarar' },
        read: { text: rk ? w.t(rk) : DASH, role: 'soluk' },
        wick: { text: wickText(num(obj(o.ol).fitil), w.lang), role: 'metin' },
        result: { text: w.t(stateKey(st)), role: stateRole(st) },
        mark,
      },
    ]
  })
}
/** The VOID footnote per VOID zone — the server's word (`p17.olay.void`; KARAR 140: a round is VOID only with three). */
export function voidNotes(raw: readonly unknown[], w: Words): string[] {
  return raw.flatMap((h) => {
    const o = obj(h)
    const n = num(o.n)
    const side = str(o.side)
    return str(o.st) === 'void' && n != null && side != null ? [w.t('p17.olay.void', { p1: nameOf(side, Math.trunc(n)) })] : []
  })
}
/** The round scorecard (`KabulRetTurKarnesi`), field by field. */
export type RoundIn = { okunan: number; ulasti: number; dogruA: number; dogruB: number; retA: number; retB: number; kabulA: number; kabulB: number; kilitAtr: number | null; voidN: number }
export function roundIn(k: unknown): RoundIn | null {
  const t = obj(k)
  const pair = (v: unknown) => [num(obj(v).a), num(obj(v).b)] as const
  const [da, db] = pair(t.dogru)
  const [ra, rb] = pair(t.retDondu)
  const [ka, kb] = pair(t.kabulDonmedi)
  const okunan = num(t.okunan)
  const ulasti = num(t.ulasti)
  const voidN = num(obj(t.void).n)
  if (okunan == null || ulasti == null || da == null || db == null || ra == null || rb == null || ka == null || kb == null || voidN == null) return null
  return { okunan, ulasti, dogruA: da, dogruB: db, retA: ra, retB: rb, kabulA: ka, kabulB: kb, kilitAtr: num(t.kilitAtrOrt), voidN }
}
/** The lesson scorecard (`KabulRetKarnesi`). */
export type LessonIn = { okunan: number; puanlanan: number; dogruSayisi: number; dogruOk: number | null; dogruN: number | null; ortFitil: number | null; ortZiyaret: number | null; hicUlasilmadi: number; kilitAtr: number | null }
export function lessonIn(k: unknown): LessonIn | null {
  const d = obj(k)
  const okunan = num(d.okunan)
  const puanlanan = num(d.puanlanan)
  const dogruSayisi = num(d.dogruSayisi)
  const hic = num(d.hicUlasilmadi)
  if (okunan == null || puanlanan == null || dogruSayisi == null || hic == null) return null
  const r = d.dogru == null ? null : obj(d.dogru)
  return { okunan, puanlanan, dogruSayisi, dogruOk: r ? num(r.ok) : null, dogruN: r ? num(r.n) : null, ortFitil: num(d.ortFitil), ortZiyaret: num(d.ortZiyaret), hicUlasilmadi: hic, kilitAtr: num(d.kilitAtrOrt) }
}
/** iOS `SKSanalDolar.metin`: the ATR average in virtual dollars, two decimals; none → «—». */
export const atrAvgText = (x: number | null, l: MoneyLang) => (fin(x) ? `$${n2(x, l)}` : DASH)
/** Frame 4's numbers. No read → all «—»; `b` 0 → the ratio «—» (pilot `nd` · `fr`); VOID row only with a VOID zone. */
export function roundLines(t: RoundIn, w: Words): Line[] {
  const l = w.lang
  const has = t.okunan > 0
  const n = (x: number) => (has ? n0(x, l) : DASH)
  const ratio = (a: number, b: number) => (has && b > 0 ? `${n0(a, l)} / ${n0(b, l)}` : DASH)
  const line = (k: string, v: string, r: CardRole = 'metin'): Line => ({ label: w.t(k), value: { text: v, role: v === DASH ? 'soluk' : r } })
  const out = [
    line('p17.karne.okunan', n(t.okunan)),
    line('p17.karne.ulasti', n(t.ulasti)),
    line('p09.dogruOkuma', ratio(t.dogruA, t.dogruB), 'kazanc'),
    line('p17.karne.retDondu', ratio(t.retA, t.retB)),
    line('p17.karne.kabulDonmedi', ratio(t.kabulA, t.kabulB)),
    line('p17.karne.kilitAtr', has ? atrAvgText(t.kilitAtr, l) : DASH, 'veri'),
  ]
  if (t.voidN > 0) out.push(line('p12.void', n0(t.voidN, l), 'soluk'))
  return out
}
/** The «Round close» badge — the server's campaign and round state; its line the server's sentence. Order: ACIK · SURESI_DOLDU
 *  · (round VOID or campaign VOID) · BITTI. Unknown → «—», no line. */
export function closing(p: { campaign: string; roundVoid: boolean; roundSentence: string | null; expiredLine: string | null; streakLine: string | null }, w: Words): { badge: Cell; note: string | null } {
  if (p.campaign === 'ACIK') return { badge: { text: w.t('p09.acik'), role: 'soluk' }, note: p.roundSentence }
  if (p.campaign === 'SURESI_DOLDU') return { badge: { text: w.t('durum.suresiDoldu'), role: 'soluk' }, note: p.expiredLine }
  if (p.roundVoid || p.campaign === 'VOID') return { badge: { text: w.t('p09.durum.void'), role: 'vurgu' }, note: null }
  if (p.campaign === 'BITTI') return { badge: { text: w.t('etiket.seri'), role: 'kazanc' }, note: p.streakLine }
  return { badge: { text: DASH, role: 'soluk' }, note: null }
}
/** ALL ROUNDS: `called · scored · right`, the lesson scorecard's three numbers; no read → «—». */
export const allRounds = (d: LessonIn | null, w: Words) => (d == null || d.okunan <= 0 ? DASH : w.t('p17.tumTurlarSatir', { p1: n0(d.okunan, w.lang), p2: n0(d.puanlanan, w.lang), p3: n0(d.dogruSayisi, w.lang) }))
/** Frame 5. Ready = the server wrote `dogru` (≥ 3 scored); else four «—» rows + the waiting line (its count the server's). */
export function lessonPart(d: LessonIn, w: Words): { title: string; right: Cell; lines: Line[]; empty: string | null } {
  const l = w.lang
  if (d.dogruOk == null || d.dogruN == null) {
    const empty = (k: string): Line => ({ label: w.t(k), value: { text: DASH, role: 'soluk' } })
    return {
      title: w.t('p17.okumaSonuclari'),
      right: { text: DASH, role: 'soluk' },
      lines: [empty('p17.ortFitil'), empty('p17.ortZiyaret'), empty('p17.hicUlasilmadi'), empty('p17.karne.kilitAtr')],
      empty: w.t('p17.karakter.bekliyor', { p1: n0(d.puanlanan, l) }),
    }
  }
  const line = (k: string, v: string, r: CardRole = 'metin'): Line => ({ label: w.t(k), value: { text: v, role: v === DASH ? 'soluk' : r } })
  return {
    title: w.t('p17.sonra', { p1: n0(d.puanlanan, l) }),
    right: { text: `${n0(d.dogruOk, l)} / ${n0(d.dogruN, l)}`, role: 'kazanc' },
    lines: [
      line('p17.ortFitil', wickText(d.ortFitil, l)),
      line('p17.ortZiyaret', d.ortZiyaret != null ? fmtNumber(d.ortZiyaret, l, { min: 1, max: 1 }) : DASH),
      line('p17.hicUlasilmadi', n0(d.hicUlasilmadi, l)),
      line('p17.karne.kilitAtr', atrAvgText(d.kilitAtr, l), 'veri'),
    ],
    empty: null,
  }
}

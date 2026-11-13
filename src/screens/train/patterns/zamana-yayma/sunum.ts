import { fmtNumber, fmtPct, fmtPercent, fmtSignedUsd, fmtUsd, priceDigits, type MoneyLang } from '@ch/sk-core/core/format'
import { i18n } from '../../../../i18n'
import type { ZamanaYaymaGorunurDurum, ZamanaYaymaOnizlemeDto } from '../../../../api/train-sozlesme'
import { ratePercent } from '../../ledger/sunum'
import { dollarsOf, intervalLabel } from '../../parts'

// P06 `zamana-yayma` — the pure layer (no React): the web twin of iOS SKYaymaKurulumu (SKKalipZamanaYayma.swift),
// SKIkiPlanSaf + SKIkiPlanSunum (SKP06Parcalari.swift) and SKIkiPlanKarneSunum (SKP06Karnesi.swift, IKIPLAN-SAF block).
// NO MATH (§3.11 · KARAR 61): every number is the server's (the setup preview `GET /sefer/:id/onizleme`, the running
// round's `gorunurDurum`, the campaign scorecard's `plan` = Server `ZamanaYaymaSonucu`). Here: reading, unit (P1X → $,
// rate → basis points), format and role. A field absent → «—».

export const DASH = '—'
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const int = (v: unknown): number | null => {
  const n = num(v)
  return n != null && Number.isInteger(n) ? n : null
}

// ── words (iOS AppLocale.t; the catalog is the Server's `train` group, `sk.train.X` → `train:X`) ───────────────────────────
export type Words = { lang: MoneyLang; t: (key: string, values?: Record<string, string>) => string }
export const appWords = (lang: MoneyLang): Words => ({ lang, t: (key, values) => i18n.t(`train:${key}`, { ...values, lng: lang }) })

export { p14Kip, setupOf, zamanaYaymaPlayable, type Constants, type Setup } from './kip'

export type Plan = { sembol: string; tutar: number; parca: number; aralik: string }
export type PlanKey = 'now' | 'spread'
export const PLAN_KEYS: readonly PlanKey[] = ['now', 'spread']
export const samePlan = (a: Plan, b: Plan) => a.sembol === b.sembol && a.tutar === b.tutar && a.parca === b.parca && a.aralik === b.aralik

// The plan's name (iOS SKIkiPlan.ad); not one of the two → null.
export const planName = (p: string | null | undefined, w: Words): string | null => (p === 'now' ? w.t('ikiplan.simdi') : p === 'spread' ? w.t('ikiplan.parcali') : null)

// ── shared formats (iOS SKSayi / SKSanalDolar, the same rules as sk-core) ───────────────────────────────────────────────
// A cent-rounded direction (SKSanalDolar.yon): -1 · 0 · +1.
export const direction = (usd: number) => (!Number.isFinite(usd) || fmtNumber(Math.abs(usd), 'en', { min: 2, max: 2 }) === '0.00' ? 0 : usd < 0 ? -1 : 1)
export const usdText = (usd: number, l: MoneyLang) => fmtUsd(usd, l)
export const pnlText = (usd: number, l: MoneyLang) => (direction(usd) === 0 ? fmtUsd(usd, l) : fmtSignedUsd(usd, l))
// SKSayi.fiyat(_:dil:hane:): `$` first, ASCII minus before it.
export const priceAt = (f: number, l: MoneyLang, digits: number) => {
  if (!Number.isFinite(f)) return DASH
  const s = fmtNumber(f, l, { min: digits, max: digits })
  return s.startsWith('-') ? `-$${s.slice(1)}` : `$${s}`
}
// SKSanalDolar.fiyat: the market price's digits (fiyatBasamagi).
export const marketPrice = (f: number, l: MoneyLang) => priceAt(f, l, priceDigits(f))
export const count = (n: number, digits: number, l: MoneyLang) => fmtNumber(n, l, { min: digits, max: digits })
// Pilot `eksi` (:324): a fee with the minus sign (KARAR 52 d); zero unsigned.
export const minusText = (usd: number, l: MoneyLang) => (direction(usd) === 0 ? fmtUsd(usd, l) : `-${fmtUsd(usd, l)}`)
// Pilot `kaba` (:417): above 1000 no decimals, below two.
export const roughPrice = (f: number, l: MoneyLang) => priceAt(f, l, f > 1000 ? 0 : 2)
// The lesson FEE rate as iOS SKSayi.bps (basis points, up to two digits): the rate in percent units, EN 0.1%, the TR % in front.
export const feeLabel = (rate: number | null, w: Words) => w.t('etiket.ucret', { p1: rate == null ? DASH : fmtPercent(ratePercent(rate), w.lang, { min: 0, max: 2 }) })

// ── SKIkiPlanSaf (pilot `SYMS`) ─────────────────────────────────────────────────────────────────────────────────────
// `BTCUSDT` → `BTC`; no USDT suffix → as it is.
export const baseSymbol = (s: string) => (s.endsWith('USDT') ? s.slice(0, -4) : s)
// Pilot `SYMS.q` (P06-Y012:327): the quantity's digits — the server has no field for it, a format rule; unknown 6.
export const qtyDigits = (s: string) => ({ BTC: 6, ETH: 5, SOL: 3 } as Record<string, number>)[baseSymbol(s)] ?? 6

// ── kare 2 · summary and locks ──────────────────────────────────────────────────────────────────────────────────────
// Pilot :442 `ivAd` long form (`1 DAY`, the TR catalog's day word): number + unit from the server's interval string; unknown → short form.
export function intervalLong(a: string, w: Words): string {
  const unit = a.slice(-1)
  const body = a.slice(0, -1)
  if (!/^\d+$/.test(body)) return intervalLabel(a, w.lang)
  const n = Number(body)
  const p1 = fmtNumber(n, w.lang, { min: 0, max: 0 })
  switch (unit) {
    case 'm':
      return w.t('yayma.birim.dk', { p1 })
    case 'h':
      return w.t(n === 1 ? 'yayma.birim.saat' : 'yayma.birim.saatler', { p1 })
    case 'd':
      return w.t(n === 1 ? 'yayma.birim.gun' : 'yayma.birim.gunler', { p1 })
    default:
      return intervalLabel(a, w.lang)
  }
}

// The server's end moment → the device's day and time (pilot `tarih()` :349: short weekday · day · month · time); shown only.
export function momentText(ms: number, l: MoneyLang): string {
  return new Intl.DateTimeFormat(l === 'tr' ? 'tr-TR' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms))
}

export type SummaryRow = { label: string; value: string }
// Pilot `kur-ozet`: the labels here, the values the server's preview's; a preview of another choice (or none) → «—» (no stale row).
export function summaryRows(o: ZamanaYaymaOnizlemeDto | null, chosen: Plan, w: Words): SummaryRow[] {
  const p = o && samePlan(o.plan, chosen) ? o : null
  const l = w.lang
  const fee = (x: ZamanaYaymaOnizlemeDto) => {
    const a = minusText(x.ucret.now, l)
    const b = minusText(x.ucret.spread, l)
    return a === b ? a : `${a} · ${b}`
  }
  return [
    { label: w.t('ikiplan.simdi'), value: p ? w.t('yayma.ozet.simdi', { p1: usdText(p.hepsiSimdiUsd, l) }) : DASH },
    { label: w.t('ikiplan.parcali'), value: p ? `${p.plan.parca} × ${usdText(p.parcaUsd, l)}` : DASH },
    { label: w.t('yayma.ucret'), value: p ? fee(p) : DASH },
    { label: w.t('yayma.takvim'), value: p ? w.t('yayma.ozet.takvim', { p1: intervalLong(p.plan.aralik, w) }) : DASH },
    { label: w.t('yayma.biter'), value: p ? `≈ ${momentText(p.bitisMs, l)}` : DASH },
  ]
}

// The preview says the CHOSEN symbol has no live price (stale or none) → OFFLINE (iOS d1 Z1).
export const previewOffline = (o: ZamanaYaymaOnizlemeDto | null, symbol: string) => o != null && symbol in o.canli && o.canli[symbol] == null
// The coin's sub-line: the server's live price in the preview, else «—».
export const coinPrice = (o: ZamanaYaymaOnizlemeDto | null, symbol: string, l: MoneyLang) => {
  const c = o?.canli[symbol]
  return c ? marketPrice(c.fiyat, l) : DASH
}

// The lock order is the pilot's: a running campaign → the feed → the choice. null = open.
export type LockReason = 'suruyorSatir' | 'cevrimdisi' | 'secimYok'
export function lockReason(running: boolean, feedLive: boolean, offline: boolean, pick: PlanKey | null): LockReason | null {
  if (running) return 'suruyorSatir'
  if (!feedLive || offline) return 'cevrimdisi'
  if (pick == null) return 'secimYok'
  return null
}

// ── kare 3 · the running campaign (S-P06 `gorunurDurum`) ─────────────────────────────────────────────────────────────
// Pilot `sure(ms)`: under an hour mm:ss; above, no seconds (the rhythm ticks per minute) hh:mm, days `6d 23:59` (TR `6g`).
export function durationText(ms: number, w: Words): string {
  const s = Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1000)) : 0
  const p = (n: number) => String(n).padStart(2, '0')
  const g = Math.floor(s / 86_400)
  const sa = Math.floor((s % 86_400) / 3_600)
  const dk = Math.floor((s % 3_600) / 60)
  if (s < 3_600) return `${p(dk)}:${p(s % 60)}`
  const hm = `${p(sa)}:${p(dk)}`
  return g > 0 ? w.t('ikiplan.gun', { p1: String(g), p2: hm }) : hm
}

// The counter: a slice left → NEXT SLICE IN (`siradakiParcaMs`), else CAMPAIGN ENDS IN (`planBitisMs`).
export function counter(g: Pick<ZamanaYaymaGorunurDurum, 'siradakiParcaMs' | 'planBitisMs'>, w: Words): { label: string; targetMs: number } {
  return g.siradakiParcaMs != null ? { label: w.t('ikiplan.siradaki'), targetMs: g.siradakiParcaMs } : { label: w.t('ikiplan.bitiseKalan'), targetMs: g.planBitisMs }
}
// At zero: a slice still awaited → WAITING FOR PRICE; the campaign end (no slice left) until the server closes the round → ENDING….
export function counterText(g: Pick<ZamanaYaymaGorunurDurum, 'siradakiParcaMs' | 'planBitisMs' | 'turBitisMs'>, nowMs: number, w: Words): string {
  const left = counter(g, w).targetMs - nowMs
  if (left > 0) return durationText(left, w)
  if (g.siradakiParcaMs != null) return w.t('ikiplan.fiyatBekleniyor')
  if (g.turBitisMs == null) return w.t('ikiplan.kapaniyor')
  return durationText(left, w)
}

export type CellRole = 'metin' | 'soluk' | 'veri' | 'zarar' | 'simdi' | 'parcali' | 'vurgu'
export type Cell = { text: string; role: CellRole }
export type TableRow = { label: string; now: Cell; spread: Cell }
export const dirRole = (usd: number): CellRole => (direction(usd) > 0 ? 'veri' : direction(usd) < 0 ? 'zarar' : 'soluk')

// The kare 3 badge line: symbol · amount · slices by interval.
export const runHead = (g: ZamanaYaymaGorunurDurum, w: Words) => [baseSymbol(g.plan.sembol), usdText(g.plan.tutar, w.lang), `${g.plan.parca} × ${intervalLabel(g.plan.aralik, w.lang)}`].join(' · ')

// Kare 3 rows — every cell the server's value; `live == false` (no live price from the server, or the client cannot read,
// KARAR 97) → VALUE and NET «—» dim; the rows from the fills (avg · qty · cash · fee · worst) stay.
export function liveRows(g: ZamanaYaymaGorunurDurum, live: boolean, fee: string, w: Words): TableRow[] {
  const a = g.planlar.now
  const b = g.planlar.spread
  const l = w.lang
  const q = qtyDigits(g.plan.sembol)
  const plain = (s: string): Cell => ({ text: s, role: 'metin' })
  const usd = (x: number | null): Cell => plain(x == null ? DASH : usdText(x, l))
  const pnl = (x: number | null): Cell => (x == null ? { text: DASH, role: 'soluk' } : { text: pnlText(x, l), role: dirRole(x) })
  const gate = (x: number | null) => (live ? x : null)
  const value = (x: number | null): Cell => ({ ...usd(gate(x)), role: live ? 'metin' : 'soluk' })
  return [
    { label: w.t('ikiplan.ortUcret'), now: plain(marketPrice(a.ort, l)), spread: plain(marketPrice(b.ort, l)) },
    { label: baseSymbol(g.plan.sembol), now: plain(count(a.adet, q, l)), spread: plain(count(b.adet, q, l)) },
    { label: w.t('ikiplan.nakit'), now: usd(a.nakit), spread: usd(b.nakit) },
    { label: w.t('ikiplan.deger'), now: value(a.deger), spread: value(b.deger) },
    { label: fee, now: usd(a.ucret), spread: usd(b.ucret) },
    { label: w.t('ikiplan.net'), now: pnl(gate(a.net)), spread: pnl(gate(b.net)) },
    { label: w.t('ikiplan.enKotuKisa'), now: pnl(a.enKotu), spread: pnl(b.enKotu) },
  ]
}
// SPREAD VS ALL NOW: the server's `fark` (null without a live price) · its role.
export const spreadGap = (g: ZamanaYaymaGorunurDurum, live: boolean, l: MoneyLang): Cell =>
  live && g.fark != null ? { text: pnlText(g.fark, l), role: dirRole(g.fark) } : { text: DASH, role: 'soluk' }

// ── kare 4 · the scorecard (iOS SKIkiPlanKarneSunum.karne) ──────────────────────────────────────────────────────────────
export type Scorecard = {
  badge: string
  aheadLabel: string
  ahead: Cell | null
  gap: string
  sub: string
  top: TableRow[]
  bottom: TableRow[]
  lowHigh: [string, string]
  pick: string
  pickKey: PlanKey | null
}
const planRole = (p: string | null): CellRole => (p === 'now' ? 'simdi' : 'parcali')
// The server's gap: the scorecard sentence's `gap` value (unsigned P1X; Server `zamanaYaymaCumleleri`).
export function gapP1x(cumle: unknown): number | null {
  if (!Array.isArray(cumle)) return null
  for (const row of cumle) {
    const n = num(obj(obj(obj(row).degerler).gap).deger)
    if (n != null && Number.isInteger(n)) return n
  }
  return null
}

// The scorecard's state; no `plan` (the server's `ZamanaYaymaSonucu`) → null, the section is not drawn.
export function scorecardOf(k: Obj, feeRate: number | null, w: Words): Scorecard | null {
  const s = k.plan
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null
  const so = s as Obj
  const plans = so.planlar
  if (!plans || typeof plans !== 'object' || Array.isArray(plans)) return null
  const l = w.lang
  const choice = obj(so.plan)
  const symbol = text(choice.sembol) ?? ''
  const a = obj((plans as Obj).now)
  const b = obj((plans as Obj).spread)
  // S-P06 d1: the leader from the ledger (`defterFarki`); an older scorecard without it → the pilot's record `plan.onde`.
  const df = k.defterFarki
  const ahead = df && typeof df === 'object' && !Array.isArray(df) ? text((df as Obj).onde) : text(so.onde)
  const aheadName = planName(ahead, w)
  const gapUsd = (() => {
    const p = gapP1x(k.cumle)
    return p == null ? null : dollarsOf(p)
  })()
  const gap = aheadName != null ? (gapUsd == null ? DASH : pnlText(gapUsd, l)) : w.t('ikiplan.berabere', { p1: gapUsd == null ? DASH : usdText(gapUsd, l) })
  const slices = num(choice.parca)
  const interval = text(choice.aralik)
  const amount = num(choice.tutar)
  const end = num(so.bitisFiyati)
  const q = qtyDigits(symbol)
  const fee = feeLabel(feeRate, w)
  const plain = (x: string | null): Cell => ({ text: x ?? DASH, role: 'metin' })
  const pnl = (usd: number | null): Cell => (usd == null ? { text: DASH, role: 'soluk' } : { text: pnlText(usd, l), role: dirRole(usd) })
  const p1x = (v: unknown) => {
    const n = int(v)
    return n == null ? null : dollarsOf(n)
  }
  const map = <T>(v: T | null, f: (x: T) => string) => (v == null ? null : f(v))
  const row = (key: string, f: (p: Obj) => Cell): TableRow => ({ label: w.t(key), now: f(a), spread: f(b) })
  const top: TableRow[] = [
    row('ikiplan.ortUcret', (p) => plain(map(num(p.ort), (x) => priceAt(x, l, 2)))),
    { label: baseSymbol(symbol), now: plain(map(num(a.adet), (x) => count(x, q, l))), spread: plain(map(num(b.adet), (x) => count(x, q, l))) },
    row('ikiplan.sonDeger', (p) => plain(map(num(p.sonDeger), (x) => usdText(x, l)))),
    row('ikiplan.brut', (p) => pnl(p1x(p.brutP1x))),
    { label: fee, now: plain(map(p1x(a.ucretP1x), (x) => minusText(x, l))), spread: plain(map(p1x(b.ucretP1x), (x) => minusText(x, l))) },
    row('ikiplan.net', (p) => pnl(p1x(p.netP1x))),
    row('ikiplan.basaBasHareketi', (p) => plain(map(num(obj(p.basabas).yuzde), (x) => fmtPct(x, l, 2)))),
    row('ikiplan.basaBasDolar', (p) => plain(map(num(obj(p.basabas).fark), (x) => pnlText(x, l)))),
  ]
  const bottom: TableRow[] = [
    row('ikiplan.enKotu', (p) => pnl(num(p.enKotu))),
    row('ikiplan.enIyi', (p) => pnl(num(p.enIyi))),
    row('ikiplan.genislik', (p) => plain(map(num(p.genislik), (x) => usdText(x, l)))),
    row('ikiplan.diptenUzak', (p) => plain(map(num(p.diptenUzakYuzde), (x) => fmtPct(x, l, 2)))),
  ]
  const low = num(so.dip)
  const high = num(so.tepe)
  const pct = num(so.dipTepeYuzde)
  const lowHigh = low != null && high != null ? `${roughPrice(low, l)} – ${roughPrice(high, l)} · ${pct == null ? DASH : fmtPct(pct, l, 2).replace('+', '')}` : DASH
  const pick = text(choice.secim)
  const pickName = planName(pick, w)
  return {
    badge: `${baseSymbol(symbol)} · ${slices == null ? DASH : fmtNumber(slices, l, { min: 0, max: 0 })} × ${interval == null ? DASH : intervalLabel(interval, l)}`,
    aheadLabel: aheadName != null ? w.t('ikiplan.ondeBitis') : w.t('ikiplan.bitis'),
    ahead: aheadName != null ? { text: aheadName, role: planRole(ahead) } : null,
    gap,
    sub: w.t('ikiplan.tutarBitis', { p1: amount == null ? DASH : priceAt(amount, l, 0), p2: end == null ? DASH : priceAt(end, l, 2) }),
    top,
    bottom,
    lowHigh: [w.t('ikiplan.dipTepe'), lowHigh],
    pick: pickName ?? DASH,
    pickKey: pickName != null ? (pick as PlanKey) : null,
  }
}

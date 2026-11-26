// P08 `tasfiye`, the pure layer (iOS SKP08Saf · SKP08Sunum · SKTasfiyeKurulumu · SKTrainTasfiye* readers; SKP08Parcalari.swift
// P08-SAF and P08-IKINCI-KATMAN blocks, SKKalipTasfiye.swift; W-7). No React, no request: every rule the position box and
// the position row draw by lives here and runs in vitest against iOS's own probe cases and fixture (tests/w-train-p08.test.ts
// reads them from the iOS commit with git show).
// NO MATH on the server's numbers (KARAR 61 · T1): the line, the distance, the band, the fee, the P/L and the size are the
// server's (S-P08 `gorunurDurum` and preview); the client formats and places them. The gauge ratio is a drawing place
// (distance over the server's scale), the slider value a stepped touch place.
import { fmtLeverageText, fmtNumber, fmtPercent, type MoneyLang } from '@ch/sk-core/core/format'
import type { FeedStatus } from '../../../../sim/prices'
import { readPreview as readPreviewShape, readVisible as readVisibleShape } from '../../../../api/train/tasfiye'
import type { TasfiyeGorunurDurum, TasfiyeOnizlemeDto } from '../../../../api/train-sozlesme'
import { i18n } from '../../../../i18n'
import { ratePercent } from '../../ledger/sunum'
import { dollarsOf, intervalLabel } from '../../parts'
import { DASH, feeLabel, pnlText, priceAt, usdText, type Words } from '../zamana-yayma/sunum'

export { appWords, type Words } from '../zamana-yayma/sunum'

export type Side = 'long' | 'short'
export const SIDES: readonly Side[] = ['long', 'short']
export type Band = 'veri' | 'amber' | 'zarar'
export type Visible = Omit<TasfiyeGorunurDurum, 'yon' | 'bant'> & { yon: Side; bant: Band | null }
export type OpenPreview = Extract<TasfiyeOnizlemeDto, { dal: 'acilis' }> & { secim: { yon: Side }; varsayilan: { yon: Side } }
export type LeveragePreview = Extract<TasfiyeOnizlemeDto, { dal: 'kaldirac' }>
export type Preview = OpenPreview | LeveragePreview

// ── rhythms (SKP08Saf) ───────────────────────────────────────────────────────────────────────────────────────────────
// §4 S4: while the slider is dragged the leverage preview at most 4 a second.
export const SLIDER_PREVIEW_SEC = 0.25
// §3 lesson 5: while a position is open (on screen + in front) `GET /sefer` once a second.
export const POSITION_REFRESH_SEC = 1
// Server `MUM_GECIKME_MS` (5 s): after the hour-settling 409 OPEN waits this long (no silent freeze).
export const HOUR_SETTLE_SEC = 5
// P06 d1 Z2: picks in a row ask once (the last pick).
export const PREVIEW_DEBOUNCE_MS = 400

// ── placement (pilot gauge · slider) ─────────────────────────────────────────────────────────────────────────────────
// Pilot `gauge`: filled share = the server's distance in ATR over the scale, in [2%, 100%]; no distance → empty.
export function gaugeShare(distance: number | null | undefined, scale: number): number {
  if (distance == null || !Number.isFinite(distance) || !(scale > 0)) return 0
  return Math.max(0.02, Math.min(1, distance / scale))
}
// A notch's place (pilot `100/SCALE` · `300/SCALE`); outside the scale it is not drawn.
export function notchShare(at: number, scale: number): number | null {
  if (!Number.isFinite(at) || !(scale > 0) || !(at > 0) || !(at < scale)) return null
  return at / scale
}

// `TEMINATLAR` ("50,100,250") → ascending list; one not a positive whole number → null (nothing invented).
export function margins(s: string): number[] | null {
  const l = s.split(',').map((x) => x.trim())
  if (l.length === 0 || l.some((x) => !/^\d+$/.test(x) || !(Number(x) > 0))) return null
  return l.map(Number).sort((a, b) => a - b)
}

// Is the preview the CURRENT pick's (a stale line is never shown).
export const matches = (o: OpenPreview, side: Side, lev: number, margin: number) => o.secim.yon === side && o.secim.kaldirac === lev && o.secim.teminat === margin

// Why OPEN waits (KARAR 97 order: preview → live → RED → hour → balance). null = open.
export type OpenWait = 'noPreview' | 'offline' | 'refused' | 'hourSettling' | 'notEnough'
export function openWait(o: OpenPreview | null, hourSettling: boolean): OpenWait | null {
  if (!o) return 'noPreview'
  if (o.canli == null || o.tasfiyeFiyati == null || o.mesafe == null) return 'offline'
  if (o.red === true) return 'refused'
  if (hourSettling) return 'hourSettling'
  if (o.bakiyeYeter !== true) return 'notEnough'
  return null
}

// The open position's in-between state (§3 lesson 4). Liquidation comes before funding (the exchange is closing it).
export type MidState = 'liquidating' | 'fundingPending'
export function midState(g: Visible, nowMs: number): MidState | null {
  if (g.tasfiyeBekliyor === true) return 'liquidating'
  if (Number.isFinite(nowMs) && nowMs >= g.funding.sonrakiMs) return 'fundingPending'
  return null
}

// The slider's note line: the preview speaks only when it is the current draft's (pilot `S.note`).
export type LeverageNote = { kind: 'cut'; lev: number } | { kind: 'refused' }
export function leverageNote(o: LeveragePreview | null, draft: number | null): LeverageNote | null {
  if (!o || draft == null || o.istenen !== draft) return null
  if (o.red === true) return { kind: 'refused' }
  if (o.kisildi) return { kind: 'cut', lev: o.kaldirac }
  return null
}

// On release, does the decision go: the value changed and that value's preview does not say RED (RED: no change).
export function leverageSends(o: LeveragePreview | null, target: number, current: number): boolean {
  if (target === current) return false
  if (o && o.istenen === target && o.red === true) return false
  return true
}

// `POST /sefer/:id/tur` = Server `P08IstemciAcisSemasi` `{yon, kaldirac, teminat}` (strict).
export const openBody = (side: Side, lev: number, margin: number) => ({ yon: side, kaldirac: lev, teminat: margin })
// `POST /tur/:id/karar` = Server `P08IstemciKararSemasi` (strict, by `islem`).
export const leverageBody = (lev: number) => ({ islem: 'kaldirac', kaldirac: lev })
export const closeBody = () => ({ islem: 'kapat' })

// Live fields came (one missing → the row is OFFLINE; no half live). `bant` hangs on ATR and is not asked here.
export const liveOf = (g: Visible) => g.markFiyat != null && g.sonIslem != null && g.mesafe != null && g.uyari != null && g.kzNetP1x != null && g.ucretP1x != null
// The live badge: an open position's perp fields say it; without a position the preview snapshot says nothing (null).
export const liveBadge = (g: Visible | null): boolean | null => (g ? liveOf(g) : null)

// KARAR 97 Ek 1 · X252 (iOS SKP08Saf.canli, c1b3ef3f + 30561428): the badge tells the state of the NUMBER ON SCREEN, never
// null (the spot feed feeds no number here). Open position → the 1 s perp fields: live, offline when a `GET /sefer` read
// failed (the row dims on the same gate). No position → the strip's «LAST» is the matching open preview's snapshot: on
// screen → LAST TRADE (no pulse) · preview came without perp data, could not be read, or cannot be asked → OFFLINE · on its
// way → CONNECTING.
export function p08Badge(o: { g: Visible | null; readFailed: boolean; matched: { canli: unknown } | null; previewFailed: boolean; requestable: boolean }): FeedStatus {
  if (o.g) return liveOf(o.g) && !o.readFailed ? 'live' : 'offline'
  if (o.matched?.canli != null) return 'lastTrade'
  if (o.matched != null || o.previewFailed || !o.requestable) return 'offline'
  return 'connecting'
}

// ── readers (Server S-P08 schemas, generated) + what iOS refuses on top ─────────────────────────────────────────────
const obj = (v: unknown): Record<string, unknown> | null => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null)
const isSide = (v: unknown): v is Side => v === 'long' || v === 'short'
const BANDS: readonly unknown[] = ['veri', 'amber', 'zarar']
// iOS reads an ABSENT nullable key as nil (the server writes `null`); the generated reader wants the key.
const fill = (o: Record<string, unknown>, keys: readonly string[]) => {
  const c = { ...o }
  for (const k of keys) if (!(k in c)) c[k] = null
  return c
}
const VISIBLE_NULLABLE = ['enYakinAtr', 'markFiyat', 'sonIslem', 'mesafe', 'bant', 'uyari', 'kzNetP1x', 'ucretP1x', 'tasfiyeBekliyor'] as const
// iOS SKTrainTasfiyeMesafesi: a distance without a finite percent is no distance.
const distanceOf = (m: unknown) => {
  const o = obj(m)
  if (!o || typeof o.yuzde !== 'number' || !Number.isFinite(o.yuzde)) return null
  return { yuzde: o.yuzde, atr: typeof o.atr === 'number' && Number.isFinite(o.atr) ? o.atr : null }
}

export function readVisible(v: unknown): Visible | null {
  const raw = obj(v)
  if (!raw) return null
  const o = fill(raw, VISIBLE_NULLABLE)
  o.mesafe = distanceOf(o.mesafe)
  const f = obj(o.funding)
  if (f && !('teminattanP1x' in f)) return null
  const g = readVisibleShape(o)
  if (!g || !isSide(g.yon)) return null
  // iOS SKTrainTasfiyeGorunurDurumu: entry, size > 0 · the line ≥ 0 (1x LONG has none) · ATR > 0 · scale > 0.
  if (!(g.giris > 0) || !(g.adet > 0) || !(g.tasfiyeFiyati >= 0) || !(g.atr.deger > 0) || !(g.olcekAtr > 0)) return null
  return { ...g, yon: g.yon, bant: BANDS.includes(g.bant) ? (g.bant as Band) : null }
}

const OPEN_NULLABLE = ['canli', 'atr', 'giris', 'adet', 'tasfiyeFiyati', 'acilisUcretiP1x', 'mesafe', 'bakiyeYeter', 'red'] as const
const LEVERAGE_NULLABLE = ['canli', 'mesafe', 'red'] as const
export function readPreview(v: unknown): Preview | null {
  const raw = obj(v)
  if (!raw || raw.kalip !== 'tasfiye') return null
  if (raw.dal === 'acilis') {
    const o = fill(raw, OPEN_NULLABLE)
    o.mesafe = distanceOf(o.mesafe)
    const p = readPreviewShape(o)
    if (!p || p.dal !== 'acilis' || !isSide(p.secim.yon) || !isSide(p.varsayilan.yon) || p.secenekler.teminatlar.length === 0) return null
    return p as OpenPreview
  }
  if (raw.dal === 'kaldirac') {
    const o = fill(raw, LEVERAGE_NULLABLE)
    o.mesafe = distanceOf(o.mesafe)
    const p = readPreviewShape(o)
    return p && p.dal === 'kaldirac' ? p : null
  }
  return null
}

// ── the lesson constants (iOS SKTasfiyeKurulumu: read, not computed; one unreadable → null) ─────────────────────────
export type Setup = {
  symbol: string
  base: string
  levMin: number
  levMax: number
  levStep: number
  levDefault: number
  margins: number[]
  marginDefault: number
  atrN: number
  atrInterval: string
  fee: number
  // ⓘ «SHOW THE MATH»: `MMR` (m); unreadable → no formula line, the setup does not fall.
  mmr: number | null
}
export function setupOf(c: Readonly<Record<string, { value: unknown } | undefined>>): Setup | null {
  const text = (k: string) => (typeof c[k]?.value === 'string' ? (c[k]!.value as string) : null)
  const num = (k: string) => (typeof c[k]?.value === 'number' && Number.isFinite(c[k]!.value) ? (c[k]!.value as number) : null)
  const whole = (k: string) => {
    const n = num(k)
    return n != null && Number.isInteger(n) ? n : null
  }
  const symbol = text('SYM')
  const levMin = whole('KALDIRAC_MIN')
  const levMax = whole('KALDIRAC_MAX')
  const levStep = whole('KALDIRAC_ADIM')
  const levDefault = whole('KALDIRAC_VARSAYILAN')
  const ms = text('TEMINATLAR')
  const list = ms == null ? null : margins(ms)
  const marginDefault = whole('TEMINAT_VARSAYILAN')
  const atrN = whole('ATR_N')
  const atrInterval = text('ATR_ARALIK')
  const fee = num('FEE')
  if (symbol == null || levMin == null || levMax == null || levStep == null || !(levStep > 0) || levDefault == null || !(levMin <= levDefault && levDefault <= levMax)) return null
  if (list == null || marginDefault == null || !list.includes(marginDefault) || atrN == null || atrInterval == null || fee == null) return null
  const m = num('MMR')
  return { symbol, base: symbol.endsWith('USDT') ? symbol.slice(0, -4) : symbol, levMin, levMax, levStep, levDefault, margins: list, marginDefault, atrN, atrInterval, fee, mmr: m != null && m > 0 && m < 1 ? m : null }
}

// ── formats (SKP08Sunum) ─────────────────────────────────────────────────────────────────────────────────────────────
// Pilot `pctS` (CK.yuzde): unsigned percent, 2 digits — EN `1.60%` · TR `%1,60` (one formatter).
export const pct = (p: number, l: MoneyLang) => fmtPercent(p, l, { min: 2, max: 2 })
// Pilot `atrS`: ≥ 100 whole, below one digit + « ATR».
export function atrText(a: number | null | undefined, w: Words): string {
  if (a == null || !Number.isFinite(a)) return DASH
  const d = Math.abs(a) >= 100 ? 0 : 1
  return w.t('p08.atrBirim', { p1: fmtNumber(a, w.lang, { min: d, max: d }) })
}
// A price (pilot `px` = 2 digits); the line 0 → «NONE» (a 1x LONG is never liquidated).
export function lineText(f: number | null | undefined, w: Words): string {
  if (f == null) return DASH
  return f > 0 ? priceAt(f, w.lang, 2) : w.t('p08.yok')
}
// The fee amount (the server's P1X), with the minus sign; no «% of margin» (S-P08 has no such ratio, the client divides nothing).
export const feeText = (p1x: number, l: MoneyLang) => usdText(-dollarsOf(p1x), l)
export const levText = (lev: number, l: MoneyLang) => fmtLeverageText(lev, l, 0)
// KARAR 58 (c): LONG · SHORT the same term in both languages — the terminal's catalog key.
export const entryText = (w: Words) => i18n.t('trainScreen:entry', { lng: w.lang })
// The gauge's notch and scale numbers: 0–1 digits.
export const notchText = (c: number, l: MoneyLang) => fmtNumber(c, l, { min: 0, max: 1 })
export const sideText = (s: Side, w: Words) => i18n.t(`terminal:${s}`, { lng: w.lang })
export const bandTone = (b: Band | null): 'data' | 'gold' | 'ember' | 'dim' => (b === 'veri' ? 'data' : b === 'amber' ? 'gold' : b === 'zarar' ? 'ember' : 'dim')
// The strip's ATR label: `ATR 14 · 1H`.
export const atrLabel = (k: Setup, w: Words) => w.t('p08.atr', { p1: String(k.atrN), p2: intervalLabel(k.atrInterval, w.lang) })
// The lesson FEE label: `FEE · 0.1%`.
export const feeLabelOf = (k: Setup, w: Words) => feeLabel(k.fee, w)
// The SIZE cell: `$2,500.00 · 0.0389 BTC` (count 4 digits).
export function sizeText(o: OpenPreview | null, base: string, w: Words): string {
  if (!o) return DASH
  return [usdText(dollarsOf(o.buyuklukP1x), w.lang), o.adet == null ? DASH : `${fmtNumber(o.adet, w.lang, { min: 4, max: 4 })} ${base}`].join(' · ')
}
// The LIQ cell of the box: `$61,889.30 · 3.60% · 2.3 ATR`; no distance → «—».
export function boxLiqText(o: OpenPreview | null, w: Words): string {
  if (!o || !o.mesafe) return DASH
  return [lineText(o.tasfiyeFiyati, w), pct(o.mesafe.yuzde, w.lang), atrText(o.mesafe.atr, w)].join(' · ')
}
// The funding line: `+$0.00 · next in 12:34`.
export const fundingText = (g: Visible, nowMs: number, w: Words, duration: (ms: number) => string) => w.t('p08.fundingSonraki', { p1: pnlText(dollarsOf(g.funding.netP1x), w.lang), p2: duration(g.funding.sonrakiMs - nowMs) })

// ── ⓘ second layer (I-P08c · pilot `sheetHTML` :296-318) — only places and formats the server's fields ──────────────
export type InfoRow = [string, string]
const marginRow = (v: string, w: Words): InfoRow => [w.t('p08.teminat'), v]
const sizeRow = (p1x: number, lev: number, w: Words): InfoRow => [w.t('p08.buyukluk'), `${usdText(dollarsOf(p1x), w.lang)} · ${levText(lev, w.lang)}`]
const liqRow = (f: number, w: Words): InfoRow => [w.t('p08.liq'), lineText(f, w)]
const distanceRow = (m: { yuzde: number; atr: number | null }, w: Words): InfoRow => [w.t('p08.tasfiyeye'), [pct(m.yuzde, w.lang), m.atr == null ? null : atrText(m.atr, w)].filter((x): x is string => x != null).join(' · ')]
// A lesson constant ratio (0.004 → «0.4%»): format, not math — the same unit step as the FEE label.
const ratio = (r: number, l: MoneyLang) => fmtPercent(ratePercent(r), l, { min: 0, max: 2 })

// Pilot «SHOW THE MATH» fee line `N × 0.1% = fo`: all three from the server (N · FEE constant · open fee).
export const feeFormula = (sizeP1x: number, fee: number, feeP1x: number, l: MoneyLang) => `${usdText(dollarsOf(sizeP1x), l)} × ${ratio(fee, l)} = ${usdText(dollarsOf(feeP1x), l)}`
// Pilot «YOURS» line: `E × (1 - 1/L) ÷ (1 - m) = LIQ` (SHORT: `+`). Values put in place, the client multiplies nothing.
export function liqFormula(side: Side, entry: number, lev: number, mmr: number | null, liq: number, w: Words): InfoRow | null {
  if (mmr == null || !(liq > 0)) return null
  const i = side === 'long' ? '-' : '+'
  return [w.t('p08.seninki'), `${priceAt(entry, w.lang, 2)} × (1 ${i} 1/${lev}) ÷ (1 ${i} ${ratio(mmr, w.lang)}) = ${priceAt(liq, w.lang, 2)}`]
}
// The box's ⓘ rows — only from the preview matching the CURRENT pick; no live → none (the section is not drawn).
export function secondLayerOpen(o: OpenPreview, k: Setup, w: Words): InfoRow[] {
  if (o.canli == null || o.tasfiyeFiyati == null) return []
  const s: InfoRow[] = [marginRow(usdText(o.secim.teminat, w.lang), w), sizeRow(o.buyuklukP1x, o.secim.kaldirac, w), liqRow(o.tasfiyeFiyati, w)]
  if (o.mesafe) s.push(distanceRow(o.mesafe, w))
  if (o.acilisUcretiP1x != null) s.push([w.t('p08.karne.acilisUcreti'), feeText(o.acilisUcretiP1x, w.lang)])
  const y = o.giris == null ? null : liqFormula(o.secim.yon, o.giris, o.secim.kaldirac, k.mmr, o.tasfiyeFiyati, w)
  if (y) s.push(y)
  if (o.acilisUcretiP1x != null) s.push([feeLabelOf(k, w), feeFormula(o.buyuklukP1x, k.fee, o.acilisUcretiP1x, w.lang)])
  return s
}
// The box's ⓘ live title (iOS SKP08Sunum.simdiAcarsan, Onay 213): «IF YOU OPEN NOW» only while there are rows (iOS
// `canliBasligi: bilgiCanli.isEmpty ? nil : …`); the position head's ⓘ keeps the sheet's own «Live values».
export const openLiveTitle = (rows: readonly InfoRow[], w: Words): string | undefined => (rows.length ? w.t('p08.simdiAcarsan') : undefined)
// The position head's ⓘ rows (live values). Without live, no section (KARAR 97: «LIVE VALUES» would lie OFFLINE).
export function secondLayerPosition(g: Visible, live: boolean, k: Setup, w: Words): InfoRow[] {
  if (!live) return []
  const s: InfoRow[] = [marginRow(usdText(dollarsOf(g.teminatP1x), w.lang), w), sizeRow(g.buyuklukP1x, g.kaldirac, w), liqRow(g.tasfiyeFiyati, w)]
  if (g.mesafe) s.push(distanceRow(g.mesafe, w))
  if (g.ucretP1x != null) s.push([feeLabelOf(k, w), feeText(g.ucretP1x, w.lang)])
  const y = liqFormula(g.yon, g.giris, g.kaldirac, k.mmr, g.tasfiyeFiyati, w)
  if (y) s.push(y)
  return s
}

// OPEN's one reason line (KARAR 97); before the preview comes, only a faded button (no reason).
export function openWaitText(b: OpenWait | null, w: Words): string | null {
  switch (b) {
    case 'offline':
      return w.t('p08.cevrimdisi')
    case 'refused':
      return w.t('tasfiye.red')
    case 'hourSettling':
      return w.t('tasfiye.saatOturuyor')
    case 'notEnough':
      return w.t('p08.yetersiz')
    default:
      return null
  }
}
// The slider's note line (no note → the lesson's «size stays» line).
export function noteText(n: LeverageNote | null, w: Words): { text: string; tone: 'gold' | 'dim' } {
  if (n?.kind === 'refused') return { text: w.t('tasfiye.red'), tone: 'gold' }
  if (n?.kind === 'cut') return { text: `${w.t('tasfiye.kisildi')} · ${levText(n.lev, w.lang)}`, tone: 'gold' }
  return { text: w.t('p08.boyutSabit'), tone: 'dim' }
}
// The row's state line, one by priority: liquidating → no price feed → under one ATR (the server's `uyari`).
export function stateLine(g: Visible, live: boolean, mid: MidState | null, w: Words): { text: string; tone: 'ember' | 'gold' } | null {
  if (mid === 'liquidating') return { text: w.t('p08.tasfiyeEdiliyorSatir'), tone: 'ember' }
  if (!live) return { text: w.t('p08.akisYok'), tone: 'gold' }
  if (g.uyari === true) return { text: w.t('tasfiye.uyari'), tone: 'ember' }
  return null
}

// A 409 MARKET_OFFLINE's server reason (details.neden) → P08's own line (iOS SKTrainHatasi.sinifla + SKKalipTasfiye.hataMetni):
// SAAT_OTURUYOR → the hour settles (OPEN waits) · FUNDING_BEKLIYOR → the funding record · any other → «Price feed offline».
export type OfflineReason = 'hourSettling' | 'fundingPending' | 'noFeed'
export const offlineReasonOf = (neden: string | null | undefined): OfflineReason => (neden === 'SAAT_OTURUYOR' ? 'hourSettling' : neden === 'FUNDING_BEKLIYOR' ? 'fundingPending' : 'noFeed')
export function offlineText(r: OfflineReason, w: Words): string {
  return r === 'hourSettling' ? w.t('tasfiye.saatOturuyor') : r === 'fundingPending' ? w.t('tasfiye.fundingBekliyor') : w.t('p08.akisYok')
}
// The failure line's tone: the player's refused decision (400) loss; the in-between states (hour · funding) gold; other dim.
export const failureTone = (f: string, r: OfflineReason | null): 'loss' | 'gold' | 'dim' => (f === 'INVALID_DECISION' ? 'loss' : f === 'MARKET_OFFLINE' && r != null && r !== 'noFeed' ? 'gold' : 'dim')

import { useEffect, useState } from 'react'
import { fmtDecimalString, fmtMultiplier, fmtNumber, fmtPercent, fmtPrice, fmtSignedUsd, fmtUsd, type MoneyLang } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../../i18n'
import type { P12OnizlemeDto, TpSlGorunurDurum } from '../../../../api/train-sozlesme'
import type { Fill, TrainFailure } from '../../../../api/train'
import { readVisible } from '../../../../api/train/tp-sl-tur'
import { elapsed, ratePercent } from '../../ledger/sunum'
import { Badge, Row, dollarsOf, lang } from '../../parts'
import type { PatternScorecardProps } from '../../scorecard/byPattern'
import { CharacterLine } from '../../scorecard/TeacherLine'
import { elapsedSeconds } from './P01Parts'
import { moneyRole } from './yon'
import { DASH, EMPTY, MAX_ROWS, MAX_SECONDS, ROLE_CLASS, StatusLine, money, openRowNo, openSeconds, p11Words, waitingLine, type P11Cell, type P11Words } from './shared'
import { FitValue } from '../../../../components/layout/FitValue'
import { trainNow } from '../../../../core/clock'

// TRAIN · P12 «Loss mirror» — the web twin of iOS SKP12Parcalari (P12A-SAF: kare 2–3) and SKP12Karnesi (P12-SAF: the mirror and
// the round ledger, kare 4–5). Pilot P12-T067.
// The rules P12 shares with P11 (the open round's ledger row `n + 1`, the waiting line, the row and seconds caps, the wrapping
// status line, the signed $ cell, the words with their language) are IMPORTED from P11Parts — one home, no copy (iOS: «the P11
// acikSirasi rule»).
// NO MATH (§3.12 · KARAR 61): every number is the server's (the preview's plan, the running round's `gorunurDurum` and live P/L,
// the closed round's `sonuc`, the scorecard `p12Karne` with its `kalan` and `sonTur`). The display exceptions iOS names: the
// mirror bars (a duration over the larger one) · ms to seconds · HELD from the server's entry moment · «after» = two server
// moments · FEE % = the lesson constant in percent units.

// ── the pure layer ─────────────────────────────────────────────────────────────────────────────────────────────────
export type P12Cell = P11Cell
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const whole = (x: number, l: MoneyLang) => fmtNumber(x, l, { min: 0, max: 0 })
const priceAt = (p: number | null | undefined, l: MoneyLang) => (p == null || !Number.isFinite(p) ? DASH : `$${fmtPrice(p, l)}`)
const pnlAt = (p1x: number, l: MoneyLang) => (p1x === 0 ? fmtUsd(0, l) : fmtSignedUsd(dollarsOf(p1x), l))
/** A fee in the loss direction (pilot `sg(-fee)`): EN -$0.49. */
const feeAt = (p1x: number, l: MoneyLang) => pnlAt(-p1x, l)
/** The lesson FEE rate as iOS SKSayi.bps (up to one digit): EN 0.1% · TR %0,1. */
export const feePercent = (rate: number | null, l: MoneyLang) => (rate == null ? DASH : fmtPercent(ratePercent(rate), l, { min: 0, max: 1 }))
/** Seconds as the pilot `mmss` (floored; h:mm:ss past an hour), capped (iOS `azamiSure`). */
const clock = (s: number) => elapsed(Math.min(Math.max(s, 0), MAX_SECONDS))
const levelRole = (s: string): P11Cell['role'] | null => (s === 'TP' ? 'amber' : s === 'SL' ? 'zarar' : null)

// Kare 2 · before a round (iOS SKP12OnizlemeSatirlari): STOP · 1 ATR · TAKE PROFIT · 2R · RISK AT SL · NET · FEE · % · ATR n.
export type P12PreviewLines = { stop: P11Cell; tp: P11Cell; risk: P11Cell; feeLabel: string; fee: P11Cell; atrLabel: string; atr: P11Cell }
export function previewLines(o: P12OnizlemeDto | null, feeRate: number | null, atrN: number | null, w: P11Words): P12PreviewLines {
  const l = w.lang
  const p = o?.plan ?? null
  return {
    stop: { text: priceAt(p?.sl, l), role: p ? 'zarar' : 'soluk' },
    tp: { text: priceAt(p?.tp, l), role: p ? 'amber' : 'soluk' },
    risk: p ? money(p.stopNetP1x, l) : EMPTY,
    feeLabel: w.t('p12.ucretYuzde', { p1: feePercent(feeRate, l) }),
    fee: p ? { text: `TP ${feeAt(p.ucretTpP1x, l)} · SL ${feeAt(p.ucretSlP1x, l)}`, role: 'zarar' } : EMPTY,
    atrLabel: w.t('p02.kural.atr', { p1: atrN == null ? DASH : whole(atrN, l) }),
    atr: o?.atr ? { text: priceAt(o.atr.deger, l), role: 'metin' } : EMPTY,
  }
}
/** The preview's state for the key (iOS `p12OnizlemeHali`): no live price → OFFLINE · no ATR or plan → LOADING · live. */
export const previewState = (o: P12OnizlemeDto | null, failure: 'sinirli' | 'ulasilamadi' | 'kalici' | null) =>
  o ? (o.canli == null ? 'fiyatYok' : o.atr == null || o.plan == null ? 'bekleniyor' : 'canli') : (failure ?? 'bekleniyor')
/** The line under the preview (iOS `p12OnizlemeDurumu`): no live price → OFFLINE · a plan → «START opens…» · else none. */
export const previewNote = (o: P12OnizlemeDto | null): 'fiyatYok' | 'start' | null => (o ? (o.canli == null ? 'fiyatYok' : o.plan ? 'start' : null) : null)

// Kare 3 · the open round's state (iOS SKP12Sunum.acikHal): a 409 OFFLINE answer first · no server live → the client's feed
// tells «read from the record» or OFFLINE · a close request → CLOSING · otherwise open.
export type OpenState = 'acik' | 'kapaniyor' | 'kayitOkunuyor' | 'cevrimdisi'
export function openState(o: { closeRequestMs: number | null; live: boolean; feedLive: boolean; offlineAnswer: boolean }): OpenState {
  if (o.offlineAnswer) return 'cevrimdisi'
  if (!o.live) return o.feedLive ? 'kayitOkunuyor' : 'cevrimdisi'
  return o.closeRequestMs == null ? 'acik' : 'kapaniyor'
}
/** CLOSE NOW and HOLD share ONE lock (pilot `canHand`): a running round · open · not busy (one tap, one request). */
export const pairOpen = (running: boolean, s: OpenState, busy: boolean) => running && s === 'acik' && !busy
/** The decision's answer (iOS kararCevabi): 409 ROUND_CLOSED is a refresh signal, no line · 409 MARKET_OFFLINE is OFFLINE. */
export const decisionAnswer = (f: TrainFailure | null): 'kabul' | 'yenile' | 'cevrimdisi' | 'hata' => (f == null ? 'kabul' : f === 'ROUND_CLOSED' ? 'yenile' : f === 'MARKET_OFFLINE' ? 'cevrimdisi' : 'hata')
const NOTE: Readonly<Record<OpenState, string>> = { acik: 'p12.kararNotu', kapaniyor: 'p12.kapaniyor', kayitOkunuyor: 'p12.kayitOkunuyor', cevrimdisi: 'p12.turBekler' }

export type OpenTicket = { entry: string; tp: string; sl: string; size: string; held: string; fee: string | null; route: string; net: P11Cell; note: string; noteTone: 'vurgu' | 'soluk' }
export function openTicket(g: TpSlGorunurDurum | null, fill: Fill | null, s: OpenState, nowMs: number, w: P11Words): OpenTicket {
  const l = w.lang
  const net = s === 'acik' || s === 'kapaniyor' ? (g?.canli?.acik?.netP1x ?? null) : null
  return {
    entry: priceAt(g?.giris, l),
    tp: priceAt(g?.tp, l),
    sl: priceAt(g?.sl, l),
    size: fill ? fmtDecimalString(fill.amount, l) : DASH,
    held: g?.girisMs == null ? DASH : clock(elapsedSeconds(g.girisMs, nowMs)),
    fee: fill ? fmtUsd(dollarsOf(fill.feeP1x), l) : null,
    route: w.t(s === 'kapaniyor' ? 'p12.yol.kapaniyor' : 'p12.yol.acik'),
    net: net == null ? EMPTY : money(net, l),
    note: w.t(NOTE[s]),
    noteTone: s === 'kapaniyor' ? 'vurgu' : 'soluk',
  }
}

// Kare 3 · the last CLOSED round's ticket (iOS SKP12KapananBilet, pilot `tk = S.last`): the server's `sonuc` + the round's net.
const route = (res: string | null, w: P11Words) => (res === 'TP' || res === 'SL' ? res : res === 'HAND' ? w.t('p12.elle') : DASH)
export type ClosedTicket = { badge: string; badgeTone: 'up' | 'loss' | 'amber'; entry: string; tp: string; sl: string; size: string; held: string; route: string; net: P11Cell; note: string }
export function closedTicket(sonuc: Record<string, unknown>, netP1x: number, fill: Fill | null, w: P11Words): ClosedTicket {
  const l = w.lang
  const res = text(sonuc.res)
  const sure = num(sonuc.sureS)
  const gross = num(sonuc.brutP1x)
  const fee = num(sonuc.ucretP1x)
  return {
    badge: res === 'HAND' ? w.t('p12.elleKapandi') : route(res, w),
    // X198 (iOS `SKTrainPara.renk(netP1x)`): the tone from the printed net, not its raw sign.
    badgeTone: ({ veri: 'up', zarar: 'loss', soluk: 'amber' } as const)[moneyRole(netP1x)],
    entry: priceAt(num(sonuc.entry), l),
    tp: priceAt(num(sonuc.tp), l),
    sl: priceAt(num(sonuc.sl), l),
    size: fill ? fmtDecimalString(fill.amount, l) : DASH,
    held: sure == null ? DASH : clock(Math.floor(sure)),
    route: route(res, w),
    net: money(netP1x, l),
    note: w.t('p12.kapandi', { p1: priceAt(num(sonuc.cikis), l), p2: gross == null ? DASH : pnlAt(Math.trunc(gross), l), p3: fee == null ? DASH : feeAt(Math.trunc(fee), l) }),
  }
}

// «Last round, afterwards» (iOS SKP12Sunum.sonTur, pilot `son3`): the scorecard's `sonTur` (HAND only) + the round's `t1`.
export type LastRound =
  | { kind: 'yok' }
  | { kind: 'izleniyor'; i: number; cikis: number; tp: number; sl: number }
  | { kind: 'vardi'; i: number; cikis: number; level: string; seconds: number | null }
  | { kind: 'okunamadi'; i: number }
/** Two server moments (ms to s, floored); one missing or in the wrong order → null («—»). */
export const afterSeconds = (afterMs: number | null, t1Ms: number | null) => (afterMs == null || t1Ms == null || afterMs < t1Ms ? null : Math.floor((afterMs - t1Ms) / 1000))
export function lastRound(s: Record<string, unknown> | null, t1Ms: number | null): LastRound {
  const i = num(s?.i)
  if (text(s?.res) !== 'HAND' || i == null || i < 1) return { kind: 'yok' }
  const n = Math.trunc(i)
  const [cikis, tp, sl] = [num(s?.cikis), num(s?.tp), num(s?.sl)]
  const after = s?.sonra
  if (after == null) return cikis != null && tp != null && sl != null ? { kind: 'izleniyor', i: n, cikis, tp, sl } : { kind: 'yok' }
  if (after === 'VOID') return { kind: 'okunamadi', i: n }
  if (after === 'TP' || after === 'SL') return cikis == null ? { kind: 'yok' } : { kind: 'vardi', i: n, cikis, level: after, seconds: afterSeconds(num(s?.sonraMs), t1Ms) }
  return { kind: 'yok' } // an unknown value (KARAR 149): no made-up word
}
export function lastRoundLine(r: LastRound, w: P11Words): P11Cell {
  const l = w.lang
  switch (r.kind) {
    case 'yok':
      return { text: w.t('p12.elleYok'), role: 'soluk' }
    case 'izleniyor':
      return { text: w.t('p12.izleniyor', { p1: whole(r.i, l), p2: priceAt(r.cikis, l), p3: priceAt(r.tp, l), p4: priceAt(r.sl, l) }), role: 'veri' }
    case 'vardi':
      return { text: w.t('p12.sonraVardi', { p1: whole(r.i, l), p2: priceAt(r.cikis, l), p3: r.level, p4: r.seconds == null ? DASH : clock(r.seconds) }), role: levelRole(r.level) ?? 'soluk' }
    case 'okunamadi':
      return { text: w.t('p12.sonraOkunamadi', { p1: whole(r.i, l) }), role: 'vurgu' }
  }
}

// ── the scorecard (iOS SKP12KarneSunum, P12-SAF) ─────────────────────────────────────────────────────────────────
export type Mirror = {
  badge: string
  heldWin: P11Cell
  heldLoss: P11Cell
  wins: string
  losses: string
  barWin: number
  barLoss: number
  ratio: P11Cell
  hand: P11Cell
  handWinTp: P11Cell
  handLossSl: P11Cell
  net: P11Cell
  feeLabel: string
  fee: P11Cell
}
const durationMs = (ms: number) => clock(Math.floor(Math.max(ms, 0) / 1000))
function rounds(x: number | null, w: P11Words): string {
  if (x == null || x < 0 || x > MAX_SECONDS || !Number.isInteger(x)) return DASH
  return w.t('p12.turSayisi', { p1: whole(x, w.lang), count: x })
}
// Pilot `fillCard` `wt`/`ls`: hits / resolved + « · k …» (still watched) + « · v VOID»; a side with no hand close «—».
function afterCount(n: number | null, hit: number | null, done: number | null, watched: number | null, voids: number | null, w: P11Words): P11Cell {
  if (hit == null || done == null) return EMPTY
  const any = n != null ? n > 0 : [done, watched ?? 0, voids ?? 0].some((x) => x > 0)
  if (!any) return EMPTY
  const l = w.lang
  let s = `${whole(hit, l)} / ${whole(done, l)}`
  if (watched != null && watched > 0) s += ` · ${whole(watched, l)} …`
  if (voids != null && voids > 0) s += ` · ${whole(voids, l)} ${w.t('p12.void')}`
  return { text: s, role: 'metin' }
}
export function mirror(k: Record<string, unknown> | null, target: number | null, feeRate: number | null, w: P11Words): Mirror {
  const l = w.lang
  const z = k ?? {}
  const n = num(z.n)
  const played = (n ?? 0) > 0
  const hw = played ? num(z.hw) : null
  const hl = played ? num(z.hl) : null
  const top = Math.max(hw ?? 0, hl ?? 0)
  // The display exception (I-P12b): a bar = the duration over the larger one; none → empty.
  const bar = (x: number | null) => (x == null || !(top > 0) || !(x > 0) ? 0 : Math.min(x / top, 1))
  const cell = (x: number | null, f: (x: number) => string, role: P11Cell['role']): P11Cell => (x == null ? EMPTY : { text: f(x), role })
  const fee = num(z.ucretP1x)
  const hand = num(z.h)
  return {
    badge: n == null ? DASH : target == null ? whole(n, l) : `${whole(n, l)} / ${whole(target, l)}`,
    heldWin: cell(hw, durationMs, 'metin'),
    heldLoss: cell(hl, durationMs, 'metin'),
    wins: played ? rounds(num(z.w), w) : DASH,
    losses: played ? rounds(num(z.l), w) : DASH,
    barWin: bar(hw),
    barLoss: bar(hl),
    // Pilot `kat(r)` → KARAR 62 c multiplier glyph (ASCII x): EN 2.1x · TR 2,1x.
    ratio: played ? cell(num(z.oran), (x) => fmtMultiplier(x, l, { min: 1, max: 1 }), 'vurgu') : EMPTY,
    hand: played && hand != null ? { text: `${whole(hand, l)} / ${whole(n ?? 0, l)}`, role: 'metin' } : EMPTY,
    handWinTp: played ? afterCount(num(z.hwN), num(z.hwTp), num(z.hwBitti), num(z.hwIzleniyor), num(z.hwVoid), w) : EMPTY,
    handLossSl: played ? afterCount(num(z.hlN), num(z.hlSl), num(z.hlBitti), num(z.hlIzleniyor), num(z.hlVoid), w) : EMPTY,
    net: played ? money(num(z.netP1x), l) : EMPTY,
    feeLabel: w.t('p12.ucretYuzde', { p1: feeRate == null ? DASH : fmtPercent(ratePercent(feeRate), l, { min: 0, max: 2 }) }),
    // X198 (iOS SKP12Karnesi `para(… { -$0 })`): the fee's colour from the PRINTED −$ value («$0.00» soluk).
    fee: played && fee != null ? money(-fee, l) : EMPTY,
  }
}

export type LedgerRow = { cells: P11Cell[]; open: boolean }
export type Ledger = { rows: LedgerRow[]; footer: string | null }
/** ⇥: TP amber · SL loss · HAND «HAND» data (not a level) · unknown «—». */
export const exitCell = (res: string | null, w: P11Words): P11Cell => (res == null ? EMPTY : res === 'HAND' ? { text: w.t('p12.elle'), role: 'veri' } : levelRole(res) ? { text: res, role: levelRole(res)! } : EMPTY)
/** AFTER (d1 K4, read with `res`): not HAND «—» · HAND ∧ null «…» · TP amber · SL loss · VOID muted · unknown «—». */
export function afterCell(res: string | null, after: unknown, w: P11Words): P11Cell {
  if (res !== 'HAND') return EMPTY
  if (after == null) return { text: '…', role: 'soluk' }
  if (after === 'VOID') return { text: w.t('p12.void'), role: 'soluk' }
  return typeof after === 'string' && levelRole(after) ? { text: after, role: levelRole(after)! } : EMPTY
}
export function ledger(k: Record<string, unknown> | null, o: { target: number | null; openOn: boolean; entryMs: number | null; nowMs: number }, w: P11Words): Ledger {
  const l = w.lang
  const z = k ?? {}
  const n = num(z.n)
  const byNo = new Map<number, Record<string, unknown>>()
  for (const v of Array.isArray(z.turlar) ? z.turlar : []) {
    const t = obj(v)
    const i = num(t.i)
    if (i != null && i >= 1 && i <= MAX_ROWS && Number.isInteger(i) && !byNo.has(i)) byNo.set(i, t)
  }
  const openNo = o.openOn ? openRowNo(n, byNo.size, o.target) : null
  const count = o.target != null ? Math.min(Math.max(o.target, 0), MAX_ROWS) : Math.max(0, ...byNo.keys(), openNo ?? 0)
  const rows: LedgerRow[] = Array.from({ length: count }, (_, j) => {
    const i = j + 1
    const no: P11Cell = { text: whole(i, l), role: 'soluk' }
    const t = byNo.get(i)
    if (t) {
      const res = text(t.res)
      const s = num(t.sureS)
      return { open: false, cells: [no, exitCell(res, w), s == null ? EMPTY : { text: clock(Math.floor(s)), role: 'metin' }, money(num(t.netP1x), l), afterCell(res, t.sonra, w)] }
    }
    if (openNo === i)
      return { open: true, cells: [no, { text: w.t('p12.defter.acik'), role: 'veri' }, o.entryMs == null ? EMPTY : { text: elapsed(openSeconds(o.entryMs, o.nowMs)), role: 'soluk' }, { text: '…', role: 'soluk' }, EMPTY] }
    return { open: false, cells: [no, ...Array<P11Cell>(4).fill(EMPTY)] }
  })
  // Pilot :608 — the number is the server's `kalan` (the client subtracts nothing) + « VOID: n».
  const parts: string[] = []
  const left = num(z.kalan)
  if (left != null && left > 0 && left < MAX_ROWS && Number.isInteger(left)) parts.push(w.t('p12.kalan', { p1: whole(left, l), count: left }))
  const voids = num(z.void)
  if (voids != null && voids > 0) parts.push(w.t('p12.voidSayisi', { p1: whole(voids, l) }))
  return { rows, footer: parts.length ? parts.join(' ') : null }
}
export const ledgerHead = (w: P11Words) => ['#', '⇥', w.t('p12.tutma'), w.t('etiket.netKisa'), w.t('p12.sutun.sonra')]

// ── views ───────────────────────────────────────────────────────────────────────────────────────────────────────────
function Cell({ label, cell, big = false }: { label: string; cell: P11Cell; big?: boolean }) {
  return <Row label={label} value={cell.text} valueClass={ROLE_CLASS[cell.role]} big={big} />
}

/** Kare 2 rows before a round (iOS SKP12OnizlemeSatirlari). */
export function P12PreviewRows({ lines: p }: { lines: P12PreviewLines }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-p12-preview>
      <Cell label={t('p12.stopAtr')} cell={p.stop} />
      <Cell label={t('p12.karAl')} cell={p.tp} />
      <Cell label={t('p12.riskSl')} cell={p.risk} />
      <Cell label={p.feeLabel} cell={p.fee} />
      <Cell label={p.atrLabel} cell={p.atr} />
    </div>
  )
}

function ResultHead({ route }: { route: string }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex items-baseline gap-2">
      <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p12.canliSonuc')}</span>
      <span className="flex-1" />
      <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{route}</span>
    </div>
  )
}

/** Kare 3 · the open round's ticket + LIVE RESULT · NET (the ticket is frozen; HELD ticks once a second). */
export function P12OpenTicket({ ticket: b }: { ticket: OpenTicket }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-p12-ticket>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p12.bilet')}</span>
      <Row label={t('p12.girisLong')} value={b.entry} valueClass="text-data" />
      <Row label={t('p12.karAl')} value={b.tp} valueClass="text-gold" />
      <Row label={t('p12.zararDurdur')} value={b.sl} valueClass="text-ember" />
      <Row label={t('p12.buyukluk')} value={b.size} valueClass="text-fg" />
      <Row label={t('p12.tutma')} value={b.held} valueClass="text-fg" />
      {b.fee != null && <Row label={t('etiket.ucret', { p1: b.fee })} />}
      <ResultHead route={b.route} />
      <p className={`truncate text-lg font-bold tabular-nums ${ROLE_CLASS[b.net.role]}`} data-p12-net>
        {b.net.text}
      </p>
      <p role="status" className={`text-xs ${b.noteTone === 'vurgu' ? 'text-amber' : 'text-amber-dim'}`}>
        {b.note}
      </p>
    </div>
  )
}

/** Kare 3 · the last closed round's ticket (iOS SKP12KapananBilet). */
export function P12ClosedTicket({ ticket: b }: { ticket: ClosedTicket }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-p12-closed>
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p12.bilet')}</span>
        <span className="flex-1" />
        <Badge tone={b.badgeTone}>{b.badge}</Badge>
      </div>
      <Row label={t('p12.girisLong')} value={b.entry} valueClass="text-data" />
      <Row label={t('p12.karAl')} value={b.tp} valueClass="text-gold" />
      <Row label={t('p12.zararDurdur')} value={b.sl} valueClass="text-ember" />
      <Row label={t('p12.buyukluk')} value={b.size} valueClass="text-fg" />
      <Row label={t('p12.tutma')} value={b.held} valueClass="text-fg" />
      <ResultHead route={b.route} />
      <p className={`truncate text-lg font-bold tabular-nums ${ROLE_CLASS[b.net.role]}`}>{b.net.text}</p>
      <StatusLine>{b.note}</StatusLine>
    </div>
  )
}

/** CLOSE NOW / HOLD — ONE look twice (pilot D5-b: same class, same size, same role, one lock); HOLD sends nothing. */
export function P12DecisionPair({ open, onClose, onHold }: { open: boolean; onClose: () => void; onHold: () => void }) {
  const { t } = useTranslation('train')
  const key = (label: string, a11y: string, act: () => void, id: string) => (
    <button
      type="button"
      disabled={!open}
      onClick={act}
      aria-label={a11y}
      data-p12-pair={id}
      className="flex min-h-11 flex-1 items-center justify-center rounded-md border border-data bg-data/10 px-3 text-xs font-bold tracking-[0.2em] text-data shadow-[0_4px_0_var(--color-key-shadow)] enabled:hover:bg-data/20 disabled:border-line disabled:bg-transparent disabled:text-amber-dim disabled:shadow-none"
    >
      <span className="truncate">{label}</span>
    </button>
  )
  return (
    <div className="flex gap-2" data-p12-pair-row>
      {key(t('p12.kapat'), t('p12.kapat.a11y'), onClose, 'kapat')}
      {key(t('p12.tut'), t('p12.tut.a11y'), onHold, 'tut')}
    </div>
  )
}

/** «Last round, afterwards» (iOS SKP12SonTurKarti): the head + one wrapping line. */
export function P12LastRound({ line }: { line: P11Cell }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-p12-last>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p12.sonTur')}</span>
      <p className={`text-xs ${ROLE_CLASS[line.role]}`}>{line.text}</p>
    </div>
  )
}

// The mirror's two sides (pilot `.ayna .w/.l`): label · big duration · bar (win data, loss loss; no new colour) · «n rounds».
function Side({ label, cell, bar, fill, rounds: r }: { label: string; cell: P11Cell; bar: number; fill: string; rounds: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1" role="group" aria-label={`${label} ${cell.text} ${r}`}>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <FitValue className={`text-lg font-bold tabular-nums ${ROLE_CLASS[cell.role]}`}>{cell.text}</FitValue>
      <div aria-hidden className="h-2 w-full overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full ${fill}`} style={{ width: `calc(100% * ${bar})` }} />
      </div>
      <span className="truncate text-xs text-amber-dim">{r}</span>
    </div>
  )
}

/** The loss mirror (iOS SKP12Aynasi). */
export function P12Mirror({ m }: { m: Mirror }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-2" data-p12-mirror>
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 truncate text-xs text-fg">{t('p12.ayna')}</span>
        <span className="flex-1" />
        <Badge>{m.badge}</Badge>
      </div>
      <div className="flex items-start gap-2">
        <Side label={t('p12.tutmaKazanc')} cell={m.heldWin} bar={m.barWin} fill="bg-data" rounds={m.wins} />
        <Side label={t('p12.tutmaKayip')} cell={m.heldLoss} bar={m.barLoss} fill="bg-ember" rounds={m.losses} />
      </div>
      <div className="flex flex-col gap-1">
        <Cell label={t('p12.oran')} cell={m.ratio} />
        <Cell label={t('p12.elleKapanan')} cell={m.hand} />
        <Cell label={t('p12.elleKazancTp')} cell={m.handWinTp} />
        <Cell label={t('p12.elleKayipSl')} cell={m.handLossSl} />
        <Cell label={t('p12.netSonuc')} cell={m.net} />
        <Cell label={m.feeLabel} cell={m.fee} />
      </div>
    </div>
  )
}

// Pilot `.dft` `16px 44px 54px 1fr 44px`, gap 6; HELD · NET · AFTER right. ONE grid for the whole ledger (rows are
// `contents`): HELD is at least 54 px and grows to its longest value — a round held for hours («12:34:56») is never cut
// (iOS shrinks the text, the web keeps it whole; every row keeps the same columns).
const LEDGER_GRID = 'grid grid-cols-[16px_44px_minmax(54px,max-content)_minmax(0,1fr)_44px] gap-x-1.5 gap-y-1 tabular-nums'
const RIGHT = new Set([2, 3, 4])
function LedgerLine({ cells, head = false }: { cells: P11Cell[]; head?: boolean }) {
  return (
    <div role="group" aria-label={cells.map((c) => c.text).join(' ')} className={`contents ${head ? 'text-[10px] tracking-[0.1em]' : 'text-xs'}`}>
      {cells.map((c, i) => (
        <span key={i} className={`${i === 2 ? 'whitespace-nowrap' : 'truncate'} ${RIGHT.has(i) ? 'text-right' : ''} ${ROLE_CLASS[c.role]}`}>
          {c.text}
        </span>
      ))}
    </div>
  )
}

export type P12ScorecardView = { m: Mirror; d: Ledger; head: string[]; waiting: string | null }
export function P12ScorecardBody({ view: { m, d, head, waiting } }: { view: P12ScorecardView }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-2" data-p12-scorecard>
      <P12Mirror m={m} />
      <div className="flex flex-col gap-1">
        <span className="truncate text-xs text-fg">{t('p12.defter')}</span>
        <div className={LEDGER_GRID} data-p12-ledger>
          <LedgerLine cells={head.map((x) => ({ text: x, role: 'soluk' }))} head />
          {d.rows.map((r, i) => (
            <LedgerLine key={i} cells={r.cells} />
          ))}
        </div>
        {d.footer && <p className="text-xs text-amber-dim">{d.footer}</p>}
      </div>
      {waiting && <CharacterLine>{waiting}</CharacterLine>}
    </div>
  )
}

/** The running round (ACIK) for the ledger's open row: its entry moment (the server's `gorunurDurum.girisMs`), or none. */
export const openEntryOf = (rounds: PatternScorecardProps['campaign']['rounds']) => {
  const r = [...rounds].reverse().find((x) => x.pattern === 'tp-sl-tur' && x.state === 'ACIK')
  return r ? { on: true, entryMs: readVisible(r.visible)?.girisMs ?? null } : { on: false, entryMs: null }
}

export function P12Scorecard({ lesson, campaign, scorecard }: PatternScorecardProps) {
  const w = p11Words(lang())
  const fee = lesson.constants.FEE?.value
  const rate = typeof fee === 'number' && Number.isFinite(fee) ? fee : null
  const target = campaign.targetRounds
  const open = openEntryOf(campaign.rounds)
  const [now, setNow] = useState(() => trainNow())
  const ticking = open.on && open.entryMs != null
  useEffect(() => {
    if (!ticking) return
    const id = setInterval(() => setNow(trainNow()), 1000)
    return () => clearInterval(id)
  }, [ticking])
  return (
    <P12ScorecardBody
      view={{
        m: mirror(scorecard, target, rate, w),
        d: ledger(scorecard, { target, openOn: open.on, entryMs: open.entryMs, nowMs: now }, w),
        head: ledgerHead(w),
        waiting: waitingLine({ campaignOpen: campaign.state === 'ACIK', scorecard, roundsDone: campaign.roundsDone, target }, w),
      }}
    />
  )
}

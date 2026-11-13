import { useEffect, useState } from 'react'
import { fmtDecimalString, fmtMultiplier, fmtNumber, fmtPercent, fmtPrice, fmtSignedUsd, fmtUsd, type MoneyLang } from '@ch/sk-core/core/format'
import { i18n, useTranslation } from '../../../../i18n'
import type { P11OnizlemeDto, TpSlGorunurDurum } from '../../../../api/train-sozlesme'
import type { Round } from '../../../../api/train'
import { readVisible } from '../../../../api/train/tp-sl-tur'
import { elapsed, ratePercent } from '../../ledger/sunum'
import { Badge, Row, dollarsOf, intervalLabel, lang } from '../../parts'
import type { PatternScorecardProps } from '../../scorecard/byPattern'
import { CharacterLine } from '../../scorecard/TeacherLine'
import { Gauge } from '../../widgets/Gauge'
import { Segments } from '../../widgets/Segments'
import { elapsedSeconds, type PreviewState } from './P01Parts'
import { sameStep } from './kip'

// TRAIN · P11 «Fees inside R» — the web twin of iOS SKKalipTpSlTur's P11 parts (`p11MumSatiri` · `p11OnizlemeSatirlari` ·
// `p11UcretR` · `p11Bileti` · `p11AyniUcret` · `p11VoidSatiri`) and SKP11Karnesi (P11-SAF: the round ledger, kare 4, and
// the scorecard rows, kare 5). Pilot P11-T130.
// NO MATH (§3.11 · KARAR 61): every number is the server's — the preview `GET /sefer/:id/onizleme?iv=&slAtr=` (plan ·
// esik · ayniUcret), the running round's `gorunurDurum` (giris · tp · sl · plan · ucretOrani · iv), the scorecard
// (`p11Karne`). Here: reading, unit (P1X to $, a 0…1 rate to a percent), format and role. Absent → «—».
// The two exceptions iOS names: the ledger's rounds left (`hedef − n`, pilot `N-n`, no Server field) and the running
// round's elapsed time (the server's entry moment against the device clock, the P01 key's rule).

// ── the pure layer (no React; the language is a parameter so EN and TR run in one test) ────────────────────────────
export const DASH = '—'
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null)

export type P11Words = { lang: MoneyLang; t: (key: string, values?: Record<string, string | number>) => string }
export const p11Words = (l: MoneyLang): P11Words => ({ lang: l, t: (key, values) => i18n.t(`train:${key}`, { ...values, lng: l }) })

export type P11Role = 'metin' | 'soluk' | 'veri' | 'zarar' | 'vurgu' | 'amber'
export type P11Cell = { text: string; role: P11Role }
export const EMPTY: P11Cell = { text: DASH, role: 'soluk' }

const whole = (x: number, l: MoneyLang) => fmtNumber(x, l, { min: 0, max: 0 })
/** A 0…1 rate as a whole percent (pilot `pr`, iOS `oranMetni` / `SKP11KarneSunum.oran`): EN 90% · TR %90. */
export const rateText = (r: number, l: MoneyLang) => fmtPercent(ratePercent(r), l)
/** The stop distance the server wrote in percent units (iOS `yuzdeIsaretsiz` two digits): EN 0.02% · TR %0,02. */
export const stopPercent = (p: number, l: MoneyLang) => fmtPercent(p, l, { min: 2, max: 2 })
/** Signed $ of a P1X (pilot `sg`) and its role from the direction (the Train ledger's one rule). */
export const money = (p1x: number | null, l: MoneyLang = lang()): P11Cell =>
  p1x == null ? EMPTY : { text: pnlAt(p1x, l), role: p1x > 0 ? 'veri' : p1x < 0 ? 'zarar' : 'soluk' }
// Units only, the language a parameter (sk-core; the same rules as parts.tsx pnlOf / usdOf and P01Parts priceText / timesAtr).
const pnlAt = (p1x: number, l: MoneyLang) => (p1x === 0 ? fmtUsd(0, l) : fmtSignedUsd(dollarsOf(p1x), l))
const usdAt = (p1x: number, l: MoneyLang) => fmtUsd(dollarsOf(p1x), l)
const priceAt = (p: number, l: MoneyLang) => `$${fmtPrice(p, l)}`
const timesAtrAt = (k: number, l: MoneyLang) => `${fmtMultiplier(k, l)} ATR`

/** The candle key's name (iOS `p11MumAdi`): only the catalog's `train:p11.mum.<iv>`; another interval «—» (no made-up name). */
export const candleName = (iv: string, w: P11Words) => (iv === '1m' || iv === '15m' ? w.t(`p11.mum.${iv}`) : DASH)

// ── the preview (kare 2) ──────────────────────────────────────────────────────────────────────────────────────────
export type P11Choice = { iv: string; slAtr: number }
/** The answer that is the choice (iOS `p11Gecerli`): same candle, same stop step; until it comes no old number is drawn. */
export const currentPreview = (o: P11OnizlemeDto | null, c: P11Choice | null, step: number): P11OnizlemeDto | null =>
  o && c && o.iv === c.iv && sameStep(o.slAtr, c.slAtr, step) ? o : null
/** The preview's state for the key (iOS `p11OnizlemeHali`): no live price → OFFLINE · no ATR or plan → LOADING · live. */
export function previewState(current: P11OnizlemeDto | null, raw: P11OnizlemeDto | null, failure: PreviewState | null): PreviewState {
  if (current) return current.canli == null ? 'fiyatYok' : current.atr == null || current.plan == null ? 'bekleniyor' : 'canli'
  if (raw && raw.canli == null) return 'fiyatYok'
  return failure ?? 'bekleniyor'
}

export type PreviewLines = {
  feeR: P11Cell
  feeRatio: number | null
  tp: P11Cell
  sl: P11Cell
  fee: string | null
  threshold: string
  offline: boolean
}
/** Kare 2's rows (iOS `p11OnizlemeSatirlari`): FEE ÷ R (TP role) + its bar · IF TP HITS · IF SL HITS (price · net) · the
 *  stop exit's fee · NET TP NEEDS STOP ≥ ($ distance · ATR). `o` = the current answer, `raw` = the last one (OFFLINE). */
export function previewLines(o: P11OnizlemeDto | null, raw: P11OnizlemeDto | null, l: MoneyLang): PreviewLines {
  const p = o?.plan ?? null
  const side = (price: number, net: number): P11Cell => ({ text: `${priceAt(price, l)} · ${pnlAt(net, l)}`, role: net > 0 ? 'veri' : net < 0 ? 'zarar' : 'soluk' })
  const e = o?.esik ?? null
  return {
    feeR: p ? { text: rateText(p.ucretOrani, l), role: 'amber' } : { text: DASH, role: 'amber' },
    feeRatio: p?.ucretOrani ?? null,
    tp: p ? side(p.tp, p.hedefNetP1x) : EMPTY,
    sl: p ? side(p.sl, p.stopNetP1x) : EMPTY,
    fee: p ? usdAt(p.ucretSlP1x, l) : null,
    // The threshold is a stop DISTANCE in $ (pilot «$80.57»), not a price: the two-digit money format.
    threshold: e ? `${fmtUsd(e.d, l)}${e.x == null ? '' : ` · ${timesAtrAt(e.x, l)}`}` : DASH,
    offline: raw != null && raw.canli == null,
  }
}

export type SameFeeRow = { candle: string; stop: string; feeR: string; tpNet: P11Cell }
/** «Same fee, other stops» (iOS `p11AyniUcret`): the server's rows; none → null (the head + «—»). */
export const sameFeeRows = (rows: P11OnizlemeDto['ayniUcret'] | null | undefined, w: P11Words): SameFeeRow[] | null =>
  rows
    ? rows.map((a) => ({ candle: `${candleName(a.iv, w)} · ${timesAtrAt(a.slAtr, w.lang)}`, stop: stopPercent(a.stopYuzde, w.lang), feeR: rateText(a.ucretOrani, w.lang), tpNet: money(a.hedefNetP1x, w.lang) }))
    : null

// ── the round ticket (kare 3) ─────────────────────────────────────────────────────────────────────────────────────
export type TicketLines = { candleStop: string; entry: string; tp: string; sl: string; size: string; feeR: P11Cell; feeRatio: number | null; reward: P11Cell; risk: P11Cell; fee: string | null }
/** iOS `p11Bileti`: the server's `gorunurDurum` + the round's decision (`karar.slAtr`); the ticket is frozen. */
export function ticketLines(r: Pick<Round, 'decision' | 'fills'>, g: TpSlGorunurDurum | null, w: P11Words): TicketLines {
  const l = w.lang
  const sl = num(r.decision.slAtr)
  const f = r.fills[0] ?? null
  return {
    candleStop: [g?.iv ? candleName(g.iv, w) : null, sl == null ? null : timesAtrAt(sl, l)].map((x) => x ?? DASH).join(' · '),
    entry: g?.giris != null ? priceAt(g.giris, l) : DASH,
    tp: g?.tp != null ? priceAt(g.tp, l) : DASH,
    sl: g?.sl != null ? priceAt(g.sl, l) : DASH,
    size: f ? fmtDecimalString(f.amount, l) : DASH,
    feeR: g?.ucretOrani != null ? { text: rateText(g.ucretOrani, l), role: 'amber' } : { text: DASH, role: 'amber' },
    feeRatio: g?.ucretOrani ?? null,
    reward: g?.plan ? money(g.plan.hedefNetP1x, l) : EMPTY,
    risk: g?.plan ? money(g.plan.stopNetP1x, l) : EMPTY,
    fee: f ? usdAt(f.feeP1x, l) : null,
  }
}

// ── the scorecard (iOS SKP11KarneSunum, P11-SAF) ──────────────────────────────────────────────────────────────────
export type LedgerRow = { cells: P11Cell[]; open: boolean }
export type OpenRound = { iv: string | null; feeRate: number | null; entryMs: number | null }
export type Kare4 = {
  badge: string
  ledger: LedgerRow[]
  footer: string | null
  tp: P11Cell
  lost: P11Cell
  gross: P11Cell
  feeLabel: string
  fee: P11Cell
  net: P11Cell
  avg1m: P11Cell
  avg15m: P11Cell
}
/** The ledger never draws more rows than this (a huge target from the server makes no loop). */
export const MAX_ROWS = 100
/** iOS `azamiSure`: the elapsed seconds stop here (a far entry moment from the server makes no trap; about 31 years). */
export const MAX_SECONDS = 1_000_000_000
export const openSeconds = (entryMs: number, nowMs: number) => Math.min(elapsedSeconds(entryMs, nowMs), MAX_SECONDS)

/** The running round's ledger row: the server's closed count `n` + 1 (not `tur.sira`: VOID spends a seq); beyond the target none. */
export function openRowNo(n: number | null, closed: number, target: number | null): number | null {
  const k = n != null && n >= 0 && Number.isInteger(n) && n < MAX_ROWS ? n : closed
  const row = k + 1
  if (target != null && row > Math.min(target, MAX_ROWS)) return null
  return row <= MAX_ROWS ? row : null
}

const levelRole = (res: string): P11Role | null => (res === 'TP' ? 'amber' : res === 'SL' ? 'zarar' : null)

export function kare4(k: Obj, o: { target: number | null; open: OpenRound | null; feeRate: number | null; nowMs: number }, w: P11Words): Kare4 {
  const l = w.lang
  const n = num(k.n)
  const rounds = new Map<number, Obj>()
  for (const v of Array.isArray(k.turlar) ? k.turlar : []) {
    const z = obj(v)
    const i = num(z.i)
    if (i != null && i >= 1 && i <= MAX_ROWS && Number.isInteger(i) && !rounds.has(i)) rounds.set(i, z)
  }
  const openNo = o.open ? openRowNo(n, rounds.size, o.target) : null
  const rows = o.target != null ? Math.min(Math.max(o.target, 0), MAX_ROWS) : Math.max(0, ...rounds.keys(), openNo ?? 0)
  const cell = (x: number | null, role: P11Role, f: (x: number) => string): P11Cell => (x == null ? EMPTY : { text: f(x), role })
  const ledger: LedgerRow[] = Array.from({ length: rows }, (_, j) => {
    const i = j + 1
    const no: P11Cell = { text: whole(i, l), role: 'soluk' }
    const z = rounds.get(i)
    if (z) {
      const res = text(z.res)
      const role = res == null ? null : levelRole(res)
      const iv = text(z.iv)
      return {
        open: false,
        cells: [
          no,
          iv == null ? EMPTY : { text: intervalLabel(iv, l), role: 'metin' },
          cell(num(z.stopYuzde), 'metin', (x) => stopPercent(x, l)),
          cell(num(z.ucretOrani), 'vurgu', (x) => rateText(x, l)),
          res != null && role ? { text: res, role } : EMPTY,
          money(num(z.brutP1x), l),
          money(num(z.netP1x), l),
        ],
      }
    }
    if (o.open && openNo === i) {
      const a = o.open
      return {
        open: true,
        cells: [
          no,
          a.iv == null ? EMPTY : { text: intervalLabel(a.iv, l), role: 'metin' },
          // STOP %: the running round's visible state has no such field; the client derives none (T1).
          EMPTY,
          cell(a.feeRate, 'vurgu', (x) => rateText(x, l)),
          { text: '…', role: 'veri' },
          { text: w.t('durum.acik'), role: 'veri' },
          { text: a.entryMs == null ? DASH : elapsed(openSeconds(a.entryMs, o.nowMs)), role: 'soluk' },
        ],
      }
    }
    return { open: false, cells: [no, ...Array<P11Cell>(6).fill(EMPTY)] }
  })
  const played = (n ?? 0) > 0
  const fee = num(k.ucretP1x)
  const avg = (f: number | null, c: number | null): P11Cell => (f == null || c == null || !(c > 0) ? EMPTY : { text: `${rateText(f, l)} · ${whole(c, l)}`, role: 'vurgu' })
  const tp = num(k.tp)
  const lost = num(k.kayip)
  return {
    badge: n == null ? DASH : o.target == null ? whole(n, l) : `${whole(n, l)} / ${whole(o.target, l)}`,
    ledger,
    footer: footer(n, o.target, num(k.void), w),
    tp: played && tp != null ? { text: `${whole(tp, l)} / ${whole(n ?? 0, l)}`, role: 'metin' } : EMPTY,
    lost: played && lost != null ? { text: whole(lost, l), role: 'vurgu' } : EMPTY,
    gross: played ? money(num(k.brutP1x), l) : EMPTY,
    feeLabel: w.t('etiket.ucret', { p1: o.feeRate == null ? DASH : fmtPercent(ratePercent(o.feeRate), l, { min: 0, max: 2 }) }),
    fee: played && fee != null ? { text: pnlAt(-fee, l), role: fee > 0 ? 'zarar' : 'metin' } : EMPTY,
    net: played ? money(num(k.netP1x), l) : EMPTY,
    avg1m: avg(num(k.ort1m), num(k.n1m)),
    avg15m: avg(num(k.ort15m), num(k.n15m)),
  }
}

// Pilot :669 «n rounds left. The ledger keeps them across days.» (plural) + «VOID: n». The one math exception (iOS K5).
function footer(n: number | null, target: number | null, voids: number | null, w: P11Words): string | null {
  const parts: string[] = []
  if (target != null && n != null && n >= 0 && n < target) {
    const left = target - n
    parts.push(w.t('p11.kalan', { p1: whole(left, w.lang), count: left }))
  }
  if (voids != null && voids > 0) parts.push(w.t('p11.voidSayisi', { p1: whole(voids, w.lang) }))
  return parts.length ? parts.join(' ') : null
}

/** S2 · the waiting line (KARAR 141 `.karakter`): only while the campaign runs and the server wrote no sentence yet. */
export function waitingLine(o: { campaignOpen: boolean; scorecard: Obj | null; roundsDone: number; target: number | null }, w: P11Words): string | null {
  const said = Array.isArray(o.scorecard?.cumle) && (o.scorecard.cumle as unknown[]).length > 0
  if (!o.campaignOpen || said || o.target == null) return null
  const h = whole(o.target, w.lang)
  return `${w.t('p01.karakter.bekliyor', { p1: h })}\n${w.t('p01.karakter.sayac', { p1: whole(o.roundsDone, w.lang), p2: h })}`
}

/** The ledger's head (pilot `.dft`): # · C · STOP · F÷R · ⇥ · GROSS · NET. */
export const ledgerHead = (w: P11Words) => ['#', w.t('p11.defter.mum'), w.t('p11.sutun.stop'), w.t('p11.ucretRKisa'), '⇥', w.t('etiket.brutKisa'), w.t('etiket.netKisa')]

// ── views ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// Role → class (one table, iOS SKP11Karnesi.renk; TP gold, the X167 compare role is P06's and not used here).
export const ROLE_CLASS: Readonly<Record<P11Role, string>> = { metin: 'text-fg', soluk: 'text-amber-dim', veri: 'text-data', zarar: 'text-ember', vurgu: 'text-amber', amber: 'text-gold' }

/** One honest line that WRAPS (iOS SKYuzeyDurumu breaks long sentences; parts.tsx `Line` is one truncated line): P11's
 *  sentences («Locked. Only price closes this round. …») are longer than 375 px. */
export function StatusLine({ children, tone = 'dim' }: { children: React.ReactNode; tone?: 'dim' | 'loss' }) {
  return (
    <p role="status" className={`text-xs ${tone === 'loss' ? 'text-ember' : 'text-amber-dim'}`}>
      {children}
    </p>
  )
}

/** Kare 2 · CANDLE · the server's `IVLER` keys · TP = 2R (iOS `p11MumSatiri`). Locked while a round runs. */
export function CandleRow({ intervals, selected, open, onSelect }: { intervals: readonly string[]; selected: string; open: boolean; onSelect: (iv: string) => void }) {
  const w = p11Words(lang())
  return (
    <div className="flex items-center gap-2" data-p11-candle>
      <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p11.mum')}</span>
      <div className="min-w-0 flex-1" aria-label={w.t('p11.mum')}>
        <Segments items={intervals.map((iv) => ({ value: iv, label: candleName(iv, w) }))} selected={selected} onSelect={onSelect} open={open} />
      </div>
      <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p11.tp2r')}</span>
    </div>
  )
}

/** FEE ÷ R (TP role) + the bar of R's share that goes to fees (iOS `p11UcretR`; the width is the server's ratio). */
function FeeR({ cell, ratio }: { cell: P11Cell; ratio: number | null }) {
  const { t } = useTranslation('train')
  return (
    <>
      <Row label={t('p11.ucretR')} value={cell.text} valueClass={ROLE_CLASS[cell.role]} />
      <Gauge ratio={ratio} role="amber" size="orta" />
    </>
  )
}

/** Kare 2 rows before a round (iOS `p11OnizlemeSatirlari`) + the one OFFLINE line or the failure line. */
export function P11PreviewRows({ lines: p, failure }: { lines: PreviewLines; failure: string | null }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-p11-preview>
      <FeeR cell={p.feeR} ratio={p.feeRatio} />
      <Row label={t('p11.tpGelirse')} value={p.tp.text} valueClass={ROLE_CLASS[p.tp.role]} />
      <Row label={t('p11.slGelirse')} value={p.sl.text} valueClass={ROLE_CLASS[p.sl.role]} />
      {p.fee != null && <Row label={t('etiket.ucret', { p1: p.fee })} />}
      <Row label={t('p11.esik')} value={p.threshold} valueClass={p.threshold === DASH ? 'text-amber-dim' : 'text-amber'} />
      {p.offline ? <StatusLine tone="loss">{t('p11.cevrimdisi')}</StatusLine> : failure != null && <StatusLine>{failure}</StatusLine>}
    </div>
  )
}

/** Kare 3 · the round ticket (iOS `p11Bileti`): frozen; BREAK-EVEN is not drawn (orkestra Y1). */
export function P11Ticket({ lines: b, children }: { lines: TicketLines; children?: React.ReactNode }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-p11-ticket>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p11.bilet')}</span>
      <Row label={t('p11.mumStop')} value={b.candleStop} valueClass="text-fg" />
      <Row label={t('p11.girisLong')} value={b.entry} valueClass="text-data" />
      <Row label={t('p11.karAl')} value={b.tp} valueClass="text-gold" />
      <Row label={t('p11.zararDurdur')} value={b.sl} valueClass="text-ember" />
      <Row label={t('p11.buyukluk')} value={b.size} valueClass="text-fg" />
      <FeeR cell={b.feeR} ratio={b.feeRatio} />
      <Row label={t('p11.odulTp')} value={b.reward.text} valueClass={ROLE_CLASS[b.reward.role]} />
      <Row label={t('p11.riskSl')} value={b.risk.text} valueClass={ROLE_CLASS[b.risk.role]} />
      {b.fee != null && <Row label={t('etiket.ucret', { p1: b.fee })} />}
      <StatusLine>{t('p11.kilitli')}</StatusLine>
      {children}
    </div>
  )
}

// Pilot `.kar` `grid-template-columns: 1fr 52px 80px 72px` (numbers right), gap 8.
const SAME_FEE_COLS = 'grid grid-cols-[minmax(0,1fr)_52px_80px_72px] gap-x-2'
/** «Same fee, other stops» (iOS `p11AyniUcret`): the head row always, the server's rows or «—». */
export function SameFeeTable({ rows }: { rows: SameFeeRow[] | null }) {
  const w = p11Words(lang())
  const head = [w.t('p11.mum'), w.t('p11.sutun.stop'), w.t('p11.ucretRKisa'), w.t('p11.sutun.tpNet')]
  return (
    <div className="flex flex-col gap-1" data-p11-same-fee>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{w.t('p11.ayniUcret')}</span>
      <div className={`${SAME_FEE_COLS} text-[10px] tracking-[0.15em] text-amber-dim`}>
        {head.map((h, i) => (
          <span key={i} className={`truncate ${i ? 'text-right' : ''}`}>
            {h}
          </span>
        ))}
      </div>
      {rows ? (
        rows.map((a, i) => (
          <div key={i} role="group" aria-label={`${a.candle} ${a.stop} ${a.feeR} ${a.tpNet.text}`} className={`${SAME_FEE_COLS} text-xs tabular-nums`}>
            <span className="truncate text-fg">{a.candle}</span>
            <span className="truncate text-right text-fg">{a.stop}</span>
            <span className="truncate text-right text-gold">{a.feeR}</span>
            <span className={`truncate text-right ${ROLE_CLASS[a.tpNet.role]}`}>{a.tpNet.text}</span>
          </div>
        ))
      ) : (
        <span className="text-xs text-amber-dim">{DASH}</span>
      )}
    </div>
  )
}

// ── P11's scorecard section (iOS SKKalipKarnesi › SKP11Karnesi): the ledger's ONE home (S3), drawn while the campaign runs ──
// Pilot `.dft` `16px 28px 50px 40px 22px 1fr 1fr`, gap 6; STOP · F÷R · GROSS · NET right.
const LEDGER_COLS = 'grid grid-cols-[16px_28px_50px_40px_22px_minmax(0,1fr)_minmax(0,1fr)] gap-x-1.5'
const RIGHT = new Set([2, 3, 5, 6])

function LedgerLine({ cells, head = false }: { cells: P11Cell[]; head?: boolean }) {
  return (
    <div role="group" aria-label={cells.map((c) => c.text).join(' ')} className={`${LEDGER_COLS} ${head ? 'text-[10px] tracking-[0.1em]' : 'text-xs'} tabular-nums`}>
      {cells.map((c, i) => (
        <span key={i} className={`truncate ${RIGHT.has(i) ? 'text-right' : ''} ${ROLE_CLASS[c.role]}`}>
          {c.text}
        </span>
      ))}
    </div>
  )
}

export type P11ScorecardView = { k: Kare4; head: string[]; waiting: string | null }
/** The open round for the ledger (`gorunurDurum`: iv · ucretOrani · girisMs) — the ACIK one only. */
export const openRoundOf = (rounds: readonly Round[], read: (r: Round) => TpSlGorunurDurum | null): OpenRound | null => {
  const r = [...rounds].reverse().find((x) => x.pattern === 'tp-sl-tur' && x.state === 'ACIK')
  if (!r) return null
  const g = read(r)
  return { iv: g?.iv ?? null, feeRate: g?.ucretOrani ?? null, entryMs: g?.girisMs ?? null }
}

export function P11ScorecardBody({ view: { k, head, waiting } }: { view: P11ScorecardView }) {
  const w = p11Words(lang())
  const r = (label: string, c: P11Cell) => <Row label={label} value={c.text} valueClass={ROLE_CLASS[c.role]} />
  return (
    <div className="flex flex-col gap-2" data-p11-scorecard>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5">
          <span className="min-w-0 truncate text-xs text-fg">{w.t('p01.defter')}</span>
          <span className="flex-1" />
          <Badge>{k.badge}</Badge>
        </div>
        <LedgerLine cells={head.map((x) => ({ text: x, role: 'soluk' }))} head />
        {k.ledger.map((s, i) => (
          <LedgerLine key={i} cells={s.cells} />
        ))}
        {k.footer && <p className="text-xs text-amber-dim">{k.footer}</p>}
      </div>
      <div className="h-px bg-line" />
      <div className="flex flex-col gap-1">
        {r(w.t('p11.tpIsabeti'), k.tp)}
        {r(w.t('p11.ucretleEksi'), k.lost)}
        {r(w.t('etiket.brut'), k.gross)}
        {r(k.feeLabel, k.fee)}
        {r(w.t('etiket.net'), k.net)}
        {r(w.t('p11.ort.1m'), k.avg1m)}
        {r(w.t('p11.ort.15m'), k.avg15m)}
      </div>
      {waiting && <CharacterLine>{waiting}</CharacterLine>}
    </div>
  )
}

export function P11Scorecard({ lesson, campaign, scorecard }: PatternScorecardProps) {
  const w = p11Words(lang())
  const fee = lesson.constants.FEE?.value
  const target = campaign.targetRounds
  const open = openRoundOf(campaign.rounds, (r) => readVisible(r.visible))
  const view = (nowMs: number): P11ScorecardView => ({
    k: kare4(scorecard, { target, open, feeRate: typeof fee === 'number' && Number.isFinite(fee) ? fee : null, nowMs }, w),
    head: ledgerHead(w),
    waiting: waitingLine({ campaignOpen: campaign.state === 'ACIK', scorecard, roundsDone: campaign.roundsDone, target }, w),
  })
  return <Ticking on={open?.entryMs != null}>{(now) => <P11ScorecardBody view={view(now)} />}</Ticking>
}

// The running round's elapsed time ticks once a second (the P01 key's cadence); no running round, no timer.
function Ticking({ on, children }: { on: boolean; children: (nowMs: number) => React.ReactNode }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [on])
  return <>{children(now)}</>
}

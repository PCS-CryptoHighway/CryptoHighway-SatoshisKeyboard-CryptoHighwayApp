import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { fmtMultiplier, fmtNumber, fmtPrice } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../../i18n'
import { upper } from '../../../../i18n/caps'
import { breakEven, elapsed } from '../../ledger/sunum'
import { lang, pnlClass, pnlOf, Row, usdOf } from '../../parts'
import type { PatternScorecardProps } from '../../scorecard/byPattern'
import { moneyClass, multipleClass } from './yon'
import { trainNow } from '../../../../core/clock'

// TRAIN · P01's visual core — the web twin of iOS `SKP01Parcalari.swift` (R3 I5 · Brif 547; pilot P01-T024):
//  · the round trail (1.1, :23-27 · :612-615): one 14 px dot per round of the server's `hedefTur`; a win (net > 0) data
//    filled · a loss (net ≤ 0, pilot `r.pnl>0?'w':'l'`) loss filled · the running round data ring + 30 % fill + pulse ·
//    empty a line ring. Only KAPANDI rounds fill a dot (the server's `bitenTur` counts only those; VOID is not on it).
//  · the ticket bar (1.6, :28-34 · :675-681): SL─entry─TP, the SL share loss 35 %, the TP share gold 35 %, the entry mark
//    data 2 px, the live price mark text 3 px; under it SL · ENTRY · TP. The prices are the server's; only the PLACE is laid out.
//  · the button's states (1.5, :643-648): START ROUND n · ROUND n OPEN · m:ss · CAMPAIGN DONE · OFFLINE / CONNECTING.
// No money is computed (§3.11 · KARAR 61 · KARAR 146): a price is placed on the bar, a server time is turned into seconds.

// ── the pure presenter (iOS SKP01Sunum, P01-SAF:BAS…SON; pinned to the iOS guard's own table in tests/w-train-p01.test.ts)

export type TrailRole = 'veri' | 'zarar' | 'amber' | 'metin' | 'soluk' | 'cizgi'
export type Trail = 'bos' | 'kazanc' | 'kayip' | 'acik'

/** The campaign length `n` (the server's `hedefTur`); closed rounds' nets IN ORDER; is a round running. The running round
 *  takes the first empty place; a close beyond `n` is not on the trail. */
export function roundTrail(n: number, closedNets: readonly number[], running: boolean): Trail[] {
  if (!(n > 0)) return []
  return Array.from({ length: n }, (_, i) => (i < closedNets.length ? (closedNets[i] > 0 ? 'kazanc' : 'kayip') : running && i === closedNets.length ? 'acik' : 'bos'))
}

export type TrailLook = { fill: TrailRole | null; fillOpacity: number; stroke: TrailRole }
// Pilot `color-mix(var(--data) 30%, transparent)` and `@keyframes nabiz{50%{opacity:.25}}`.
export const OPEN_FILL = 0.3
export const PULSE_LOW = 0.25
export function trailLook(t: Trail): TrailLook {
  switch (t) {
    case 'bos':
      return { fill: null, fillOpacity: 0, stroke: 'cizgi' }
    case 'kazanc':
      return { fill: 'veri', fillOpacity: 1, stroke: 'veri' }
    case 'kayip':
      return { fill: 'zarar', fillOpacity: 1, stroke: 'zarar' }
    case 'acik':
      return { fill: 'veri', fillOpacity: OPEN_FILL, stroke: 'veri' }
  }
}

// The SL share (0…1) = (entry − SL) ÷ (TP − SL), the entry mark at it; the price mark clipped to 0…1, null = no mark.
export type Ticket = { slShare: number; entry: number; price: number | null }
const finite = (x: number | null | undefined): x is number => x != null && Number.isFinite(x)
/** P01 is long: SL < entry < TP (the server's prices); otherwise no bar (nothing made up). */
export function ticket(entry: number | null | undefined, tp: number | null | undefined, sl: number | null | undefined, price: number | null | undefined): Ticket | null {
  if (!finite(entry) || !finite(tp) || !finite(sl) || !(sl < entry && entry < tp)) return null
  const w = tp - sl
  const g = (entry - sl) / w
  return { slShare: g, entry: g, price: finite(price) ? Math.min(1, Math.max(0, (price - sl) / w)) : null }
}

/** The preview's state before a round (iOS SKP01Sunum.Onizleme): first answer not in · live price + ATR · the answer came
 *  without them · 429 · unreachable / server error · account, module, campaign closed or not found (its own line). */
export type PreviewState = 'bekleniyor' | 'canli' | 'fiyatYok' | 'sinirli' | 'ulasilamadi' | 'kalici'
export type P01Button =
  | { kind: 'baslat'; n: number }
  | { kind: 'acik'; n: number; entryMs: number | null }
  | { kind: 'seferBitti' }
  | { kind: 'cevrimdisi' }
  | { kind: 'baglaniyor' }
  // a lasting failure: the key is closed, the text START ROUND n (the reason is on the failure line)
  | { kind: 'kapali'; n: number }
/** Only START presses. */
export const pressable = (b: P01Button) => b.kind === 'baslat'

/** The pilot's `draw()` :646-649 order: a running round · campaign over · the connection · start. n = the server's bitenTur + 1. */
export function p01Button(o: { campaignOpen: boolean; roundsDone: number; targetRounds: number | null; running: boolean; entryMs: number | null; preview: PreviewState }): P01Button {
  const n = o.roundsDone + 1
  if (o.running) return { kind: 'acik', n, entryMs: o.entryMs }
  if (!o.campaignOpen) return { kind: 'seferBitti' }
  if (o.targetRounds != null && o.roundsDone >= o.targetRounds) return { kind: 'seferBitti' }
  switch (o.preview) {
    case 'bekleniyor':
      return { kind: 'baglaniyor' }
    case 'fiyatYok':
    case 'ulasilamadi':
      return { kind: 'cevrimdisi' }
    case 'kalici':
      return { kind: 'kapali', n }
    case 'canli':
    case 'sinirli':
      return { kind: 'baslat', n }
  }
}

/** Seconds since the server's entry moment, floored; never negative (the pilot `mmss` `Math.floor`). A clock unit, not money. */
export function elapsedSeconds(entryMs: number, nowMs: number): number {
  const s = (nowMs - entryMs) / 1000
  return Number.isFinite(s) && s > 0 ? Math.floor(s) : 0
}

// ── words and numbers (units only; iOS SKSayi · SKSanalDolar through sk-core) ────────────────────────────────────────
/** A market price with its $ (iOS SKSanalDolar.fiyat): EN $81,108.11 · TR $81.108,11. */
export const priceText = (p: number) => `$${fmtPrice(p, lang())}`
/** An ATR multiple (KARAR 62 c): EN 1.25x ATR · TR 1,25x ATR. */
export const timesAtr = (k: number) => `${fmtMultiplier(k, lang())} ATR`
/** Pilot P01-T024:391 `'1 : '+x2(a/b)` — the ratio is the server's. */
export const rrText = (x: number) => `1 : ${fmtNumber(x, lang(), { min: 2, max: 2 })}`

// The role → class tables for this file (plan §0.3; iOS SKP01Sunum.Rol → Color), written out so the CSS build sees them.
const RING: Readonly<Record<TrailRole, string>> = { veri: 'border-data', zarar: 'border-ember', amber: 'border-gold', metin: 'border-fg', soluk: 'border-amber-dim', cizgi: 'border-line' }
const FILL: Readonly<Record<TrailRole, string>> = { veri: 'bg-data', zarar: 'bg-ember', amber: 'bg-gold', metin: 'bg-fg', soluk: 'bg-amber-dim', cizgi: 'bg-line' }

// ── views ───────────────────────────────────────────────────────────────────────────────────────────────────────────

// The open dot's pulse: the pilot's 1.4 s, its 0.25 low, phased on the wall clock (iOS AmbientNabizEsi: the LIVE badge's
// twin, so two open screens beat together). Reduced motion → the dot holds still at full opacity.
export const PULSE_MS = 1400
function Pulse({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el || reduce || typeof el.animate !== 'function') return
    const a = el.animate([{ opacity: 1 }, { opacity: PULSE_LOW }, { opacity: 1 }], { duration: PULSE_MS, iterations: Infinity, easing: 'ease-in-out' })
    // Device clock on purpose (issue 507): the pulse's animation phase only, no game decision.
    a.currentTime = Date.now() % PULSE_MS
    return () => a.cancel()
  }, [reduce])
  return (
    <span ref={ref} className="inline-flex">
      {children}
    </span>
  )
}

function Dot({ trail }: { trail: Trail }) {
  const l = trailLook(trail)
  return (
    <span aria-hidden data-trail={trail} className={`relative inline-block h-3.5 w-3.5 rounded-full border ${RING[l.stroke]}`}>
      {l.fill && <span className={`absolute inset-0 rounded-full ${FILL[l.fill]}`} style={{ opacity: l.fillOpacity }} />}
    </span>
  )
}

/** 1.1 · the campaign trail: `n` dots, 6 px apart (pilot `.dots` gap 6). */
export function RoundTrail({ trail }: { trail: readonly Trail[] }) {
  const { t } = useTranslation('train')
  const closed = trail.filter((x) => x === 'kazanc' || x === 'kayip').length
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="img" aria-label={t('durum.turSayaci', { p1: closed, p2: trail.length })} data-p01-trail>
      {trail.map((x, i) =>
        x === 'acik' ? (
          <Pulse key={i}>
            <Dot trail={x} />
          </Pulse>
        ) : (
          <Dot key={i} trail={x} />
        ),
      )}
    </div>
  )
}

/** 1.6 · the ticket bar: SL share loss 35 % · TP share gold 35 % (radius 4) · entry mark data 2 px · price mark text 3 px
 *  (4 px over and under the bar) · under it SL · ENTRY · TP, the label role muted. */
export function TicketBar({ ticket: b }: { ticket: Ticket }) {
  const { t } = useTranslation('trainScreen')
  // A mark at share x of the bar: two flexible spaces in the ratio x : 1 − x around a w px stroke (its centre on x).
  const mark = (x: number, w: number, cls: string, key: string) => (
    <div key={key} className="absolute inset-0 flex">
      <span style={{ flex: `${x} 1 0` }} />
      <span className={cls} style={{ width: w, marginLeft: -w / 2, marginRight: -w / 2 }} />
      <span style={{ flex: `${1 - x} 1 0` }} />
    </div>
  )
  return (
    <div aria-hidden className="flex flex-col gap-1" data-p01-ticket>
      <div className="relative h-[22px]">
        <div className="absolute inset-x-0 top-1 flex h-3.5 overflow-hidden rounded">
          <span className="h-full bg-ember/35" style={{ flex: `${b.slShare} 1 0` }} />
          <span className="h-full bg-gold/35" style={{ flex: `${1 - b.slShare} 1 0` }} />
        </div>
        {mark(b.entry, 2, 'bg-data', 'entry')}
        {b.price != null && mark(b.price, 3, 'bg-fg', 'price')}
      </div>
      <div className="flex justify-between gap-2 text-[10px] tracking-[0.15em] text-amber-dim">
        <span>SL</span>
        <span className="truncate">{t('entry')}</span>
        <span>TP</span>
      </div>
    </div>
  )
}

/** 1.5 · the P01 button: the text from the pure table; while a round runs the elapsed time ticks once a second from the
 *  server's entry moment. */
export function P01Key({ state, busy, onPress, waitingText }: { state: P01Button; busy: boolean; onPress: () => void; waitingText?: string }) {
  const { t } = useTranslation('train')
  const ticking = state.kind === 'acik' && state.entryMs != null
  const [now, setNow] = useState(() => trainNow())
  useEffect(() => {
    if (!ticking) return
    const id = setInterval(() => setNow(trainNow()), 1000)
    return () => clearInterval(id)
  }, [ticking])
  const word = (() => {
    switch (state.kind) {
      case 'baslat':
      case 'kapali':
        return t('p01.tus.baslat', { p1: state.n })
      case 'acik':
        return t('p01.tus.acik', { p1: state.n, p2: state.entryMs == null ? '—' : elapsed(elapsedSeconds(state.entryMs, now)) })
      case 'seferBitti':
        return t('p01.tus.bitti')
      case 'cevrimdisi':
        return t('terminalScreen:feed.offline')
      case 'baglaniyor':
        return waitingText ?? t('terminalScreen:feed.connecting')
    }
  })()
  const open = pressable(state) && !busy
  return (
    <button
      type="button"
      disabled={!open}
      onClick={onPress}
      data-p01-key={state.kind}
      className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-data bg-data/10 px-3 text-xs font-bold tabular-nums tracking-[0.2em] text-data shadow-[0_4px_0_var(--color-key-shadow)] enabled:hover:bg-data/20 disabled:border-line disabled:bg-transparent disabled:text-amber-dim disabled:shadow-none"
    >
      {pressable(state) && (
        <svg aria-hidden viewBox="0 0 12 12" className="h-3 w-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M6 10V2M2.5 5.5 6 2l3.5 3.5" />
        </svg>
      )}
      <span className="truncate">{word}</span>
    </button>
  )
}

// ── the shared live rows (iOS SKTrainCanliSatirlari, Blok 534-c; P01 · P05 · P11 · P12 carry the same roles) ─────────
export type OpenResult = { brutP1x: number; ucretP1x: number; netP1x: number; R: number | null }
export type Plan = { rrBrut: number; rrNet: number | null; basaBas: { d: number; p: number; x: number | null } }

/** OFFLINE · no live price — in place of the live rows when no fresh price came (no made-up or old number stays). */
export function NoLivePrice() {
  const { t } = useTranslation('train')
  return (
    <p role="status" className="truncate text-xs text-amber-dim">
      {t('terminal:grafik.canliYok')}
    </p>
  )
}

/** LIVE RESULT: gross · fee · net (P05 R). `open == null` → OFFLINE. */
export function LiveResultRows({ open }: { open: OpenResult | null }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-live-result>
      <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('etiket.canliSonuc')}</span>
      {open ? (
        <>
          <Row label={t('etiket.brut')} value={pnlOf(open.brutP1x)} valueClass={pnlClass(open.brutP1x)} />
          <Row label={t('etiket.ucret', { p1: usdOf(open.ucretP1x) })} />
          <Row label={t('etiket.net')} value={pnlOf(open.netP1x)} valueClass={pnlClass(open.netP1x)} />
          {open.R != null && <Row label="R" value={fmtNumber(open.R, lang(), { min: 2, max: 2 }, true)} valueClass={multipleClass(open.R)} />}
        </>
      ) : (
        <NoLivePrice />
      )}
    </div>
  )
}

// The break-even row carries three parts ($ · % · ATR): at 375 px the row wraps instead of cutting its label (the 574
// ledger precedent: iOS shrinks, the web wraps; no piece is cut).
function WrapRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
      <span className="text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className="ml-auto text-right text-xs tabular-nums text-data">{value}</span>
    </div>
  )
}

/** The locked plan: RISK : REWARD «1 : x» (gross) · R:R · NET · BREAK-EVEN MOVE. */
export function PlanRows({ plan }: { plan: Plan }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1" data-plan>
      <Row label={t('p01.rr')} value={rrText(plan.rrBrut)} />
      <Row label={t('p01.rrNet')} value={plan.rrNet == null ? '—' : rrText(plan.rrNet)} />
      <WrapRow label={upper(t('terminal:karne.basaBas'))} value={breakEven(plan.basaBas.d, plan.basaBas.p, plan.basaBas.x)} />
    </div>
  )
}

// ── P01's scorecard section (iOS SKKalipKarnesi › SKP01Karnesi · pilot P01-T024:145–162) ────────────────────────────
// ROUNDS WON · NET · GROSS · FEE · BREAK-EVEN · AVG · BREAK-EVEN · ATR · ATR AT ENTRY · AVG · AVERAGE AT TP / SL · AVERAGE
// R:R. NET is the campaign's own row (KARAR 39: Σ round net), not written a second time. Every number is the server's.
const n = (o: Record<string, unknown> | null | undefined, k: string): number | null => {
  const v = o?.[k]
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
const objOf = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null)
const count = (x: number | null) => (x == null ? '—' : fmtNumber(x, lang(), { min: 0, max: 0 }))
const avgPnl = (x: number | null) => (x == null ? '—' : pnlOf(x))
const avgClass = (x: number | null) => moneyClass(x)

export function P01Scorecard({ scorecard: k }: PatternScorecardProps) {
  const { t } = useTranslation('train')
  const rounds = n(k, 'n') ?? 0
  const be = objOf(k.beAvg)
  const [bd, bp, bx] = [n(be, 'd'), n(be, 'p'), n(be, 'x')]
  const rr = n(k, 'rr')
  const rrN = n(k, 'rrN')
  const al = n(k, 'al')
  return (
    <div className="flex flex-col gap-1" data-p01-scorecard>
      <p className="truncate text-xs text-fg">{t('p01.defter')}</p>
      <Row label={t('p01.kazanilanTur')} value={rounds > 0 ? `${count(n(k, 'w'))} / ${count(rounds)}` : '—'} />
      <Row label={t('etiket.brut')} value={rounds > 0 ? avgPnl(n(k, 'brutP1x')) : '—'} valueClass={avgClass(n(k, 'brutP1x'))} />
      <Row label={t('etiket.ucret', { p1: rounds > 0 && n(k, 'ucretP1x') != null ? usdOf(n(k, 'ucretP1x')!) : '—' })} />
      <Row label={t('etiket.basaBasOrt')} value={bd != null && bp != null ? breakEven(bd, bp, null) : '—'} />
      <Row label={t('p01.basaBasAtr')} value={bx == null ? '—' : `${fmtMultiplier(bx, lang(), { min: 2, max: 2 })} ATR`} valueClass="text-data" />
      <Row label={t('p01.girisAtrOrt')} value={rounds > 0 && n(k, 'atrAvg') != null ? priceText(n(k, 'atrAvg')!) : '—'} valueClass="text-data" />
      <Row label={t('p01.tpOrt')} value={avgPnl(n(k, 'aw'))} valueClass={avgClass(n(k, 'aw'))} />
      <Row label={t('p01.slOrt')} value={avgPnl(al)} valueClass={avgClass(al)} />
      <Row label={t('p01.rrOrt')} value={rr == null ? '—' : `${rrText(rr)} · NET ${rrN == null ? '—' : rrText(rrN)}`} />
    </div>
  )
}

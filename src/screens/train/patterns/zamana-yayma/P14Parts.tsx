import { fmtNumber, fmtPercent, type MoneyLang } from '@ch/sk-core/core/format'
import { readShape, type P14AdimSatiri, type P14Gosterge, type P14GorunurDurum, type P14Karnesi, type P14OnizlemeDto } from '../../../../api/train-sozlesme'
import { i18n } from '../../../../i18n'
import { ratePercent } from '../../ledger/sunum'
import { Badge, dollarsOf, intervalLabel } from '../../parts'
import { sentenceText } from '../../scorecard/TeacherLine'
import { ROLE_CLASS } from './IkiPlanTablosu'
import { DASH, baseSymbol, count, dirRole, intervalLong, marketPrice, minusText, momentText, pnlText, priceAt, qtyDigits, usdText, type Cell, type CellRole, type Words } from './sunum'

// P14 «Valuation pace» (zamana-yayma, the P14 kip) — the pure layer and the stateless parts, the web twin of iOS SKP14Parcalari ·
// SKP14Kosu (SKP14KosuSaf · SKP14KosuSunum) · SKP14Karnesi (origin/sk c8a314fe; pilot P14-Y032). NO MATH (T1 · KARAR 61): the
// gauge's score, zone and shares, every plan value, the counter's moments, the fill log and its counter are the server's
// (`p14Onizlemesi` · `p14GorunurDurum` · `p14Karnesi`); this file picks, formats and draws. Colours carry no verdict (plan S7):
// CHEAP data, MIDDLE and EXPENSIVE dim. The two plans: FLAT the comparison role (compare), PACED the lesson's plan (data).

// ── kare 2 · the setup (iOS SKP14Kurulumu: the lesson's constants only; the kip gate first, one unreadable → null) ─────────
export type { P14Setup } from './kip'
export type P14Plan = { sembol: string; tutar: number; adim: number; aralik: string; baslangic: string }
export type P14Pick = 'flat' | 'paced'
export const P14_PICKS: readonly P14Pick[] = ['flat', 'paced']
// The plan role (P06's two roles, iOS SKP14Plan.renk): FLAT the comparison plan, PACED the lesson's plan.
export const P14_PLAN_ROLE: Readonly<Record<P14Pick, CellRole>> = { flat: 'simdi', paced: 'parcali' }
export const sameP14Plan = (a: P14Plan, b: P14Plan) => a.sembol === b.sembol && a.tutar === b.tutar && a.adim === b.adim && a.aralik === b.aralik && a.baslangic === b.baslangic
export const pickName = (p: string | null | undefined, w: Words): string | null => (p === 'flat' ? w.t('p14.plan.duz') : p === 'paced' ? w.t('p14.plan.hizli') : null)
// The paced start's role word (Onay 132): gentle GENTLE (TR yumusak) · catch CATCH-UP (TR yetis), the catalog's words; unknown «—».
export const startName = (raw: string, w: Words) => (raw === 'gentle' ? w.t('p14.baslangic.yumusak') : raw === 'catch' ? w.t('p14.baslangic.yetis') : DASH)

// ── the gauge (iOS SKP14Sunum · SKP14GostergeSeridi) ─────────────────────────────────────────────────────────────────────
export type Zone = 'cheap' | 'mid' | 'exp'
const ZONES: readonly string[] = ['cheap', 'mid', 'exp']
export const zoneOf = (g: P14Gosterge | null | undefined): Zone | null => (g && ZONES.includes(g.bolge) ? (g.bolge as Zone) : null)
export const zoneWord = (z: Zone | null, w: Words) => (z === 'cheap' ? w.t('p14.bolge.ucuz') : z === 'mid' ? w.t('p14.bolge.orta') : z === 'exp' ? w.t('p14.bolge.pahali') : DASH)
export const zoneTone = (z: Zone | null): 'up' | 'dim' => (z === 'cheap' ? 'up' : 'dim')
// the server's percent into a 0…1 place on the strip (iOS ibre: puan ÷ 100, clipped)
const share = (percent: number) => percent / 100
export const needle = (score: number) => Math.min(Math.max(share(score), 0), 1)
export const zoneEdge = (buyZone: number) => Math.min(Math.max(share(buyZone), 0), 1)
const pct = (x: number, l: MoneyLang, min: number, max: number) => fmtPercent(x, l, { min, max })
// The strip's right line (pilot :528): no gauge «—»; the server's share for this start > 0 → «paced buys n% of cash» (1 digit),
// 0 → «paced buys nothing». An unknown start «—».
export function shareText(g: P14Gosterge | null | undefined, start: string | null, w: Words): string {
  if (!g) return DASH
  const p = start === 'gentle' ? g.pay.gentle : start === 'catch' ? g.pay.catch : null
  if (p == null) return DASH
  return p > 0 ? w.t('p14.serit.pay', { p1: pct(p, w.lang, 1, 1) }) : w.t('p14.serit.payYok')
}
export const gaugeText = (g: P14Gosterge | null | undefined, w: Words) =>
  g ? w.t('p14.gosterge.deger', { p1: pct(g.puan, w.lang, 0, 0), p2: fmtNumber(g.gun, w.lang, { min: 0, max: 0 }) }) : w.t('p14.gosterge.bos')

export function GaugeStrip({ title, gauge, buyZone, start, labels = true, w }: { title: string; gauge: P14Gosterge | null | undefined; buyZone: number; start: string | null; labels?: boolean; w: Words }) {
  const z = zoneOf(gauge)
  return (
    <div className="flex flex-col gap-2 rounded bg-panel2 p-3" data-p14-gauge={z ?? 'none'}>
      <div className="flex items-center gap-2">
        {/* the title wraps at phone width (iOS shrinks it on one line; the web wraps, nothing is cut — the P06 rule) */}
        <span className="min-w-0 break-words text-[10px] tracking-[0.15em] text-amber-dim">{title}</span>
        <span className="flex-1" />
        <Badge tone={zoneTone(z)}>{zoneWord(z, w)}</Badge>
      </div>
      <div className="relative h-5" aria-hidden>
        <div className="absolute inset-x-0 top-1.5 h-2 rounded-full bg-amber-dim/25" />
        <div className="absolute left-0 top-1.5 h-2 rounded-full bg-data/55" style={{ width: `calc(100% * ${zoneEdge(buyZone)})` }} data-p14-zone />
        {gauge && <div className="absolute top-0 h-5 w-0.5 bg-fg" style={{ left: `calc(100% * ${needle(gauge.puan)} - 1px)` }} data-p14-needle />}
      </div>
      {labels && (
        <div className="flex justify-between gap-1 text-[10px] tracking-[0.12em] text-amber-dim">
          <span className="truncate">{w.t('p14.serit.ucuz')}</span>
          <span className="truncate">{w.t('p14.serit.orta')}</span>
          <span className="truncate">{w.t('p14.serit.pahali')}</span>
        </div>
      )}
      <div className="flex flex-wrap justify-between gap-x-2 text-xs tabular-nums text-amber-dim">
        <span>{gaugeText(gauge, w)}</span>
        <span>{shareText(gauge, start, w)}</span>
      </div>
    </div>
  )
}

// ── kare 2 · lock and summary (iOS SKP14KurulumYuzeyi.kilitSebebi · ozet) ──────────────────────────────────────────────────
// Lock order = the pilot's (P14-Y032 :548-551 · I-P14a E1): a running campaign → OFFLINE (feed not live · the preview failed ·
// the matched preview has no live price for this coin) → no preview yet («—», no gauge word) → no gauge → no pick. null = open.
export type P14Lock = 'aktif' | 'cevrimdisi' | 'bekleniyor' | 'gostergeYok' | 'secimYok'
export function p14Lock(running: boolean, feedLive: boolean, previewFailed: boolean, o: P14OnizlemeDto | null, symbol: string, pick: P14Pick | null): P14Lock | null {
  if (running) return 'aktif'
  if (!feedLive || previewFailed || (o != null && (o.canli[symbol] ?? null) == null)) return 'cevrimdisi'
  if (o == null) return 'bekleniyor'
  if (o.gosterge == null) return 'gostergeYok'
  if (pick == null) return 'secimYok'
  return null
}
export const lockText = (l: P14Lock, w: Words) =>
  l === 'aktif' ? w.t('p14.kur.aktif') : l === 'cevrimdisi' ? w.t('p14.kur.cevrimdisi') : l === 'bekleniyor' ? DASH : l === 'gostergeYok' ? w.t('p14.gostergeYok') : w.t('yayma.secimYok')
// START refused (iOS kararSatiri): 409 MARKET_OFFLINE → «… Nothing was bought.» (GOSTERGE_YOK its own line); else null (the
// player's own failure line).
export const startRefusal = (failure: string | null, marketReason: string | null | undefined, w: Words): string | null =>
  failure === 'MARKET_OFFLINE' ? (marketReason === 'GOSTERGE_YOK' ? w.t('p14.kur.alimYokGosterge') : w.t('p14.kur.alimYokCanli')) : null
export const feePercent = (rate: number, l: MoneyLang) => fmtPercent(ratePercent(rate), l, { min: 0, max: 2 })
export type SummaryRow = { label: string; value: string }
// Pilot :540-545: FLAT (steps × step amount) · PACED (its sentence) · FEE (rate + flat total) · SCHEDULE · ENDS. A preview of
// another choice (or none) → «—».
export function p14Summary(o: P14OnizlemeDto | null, w: Words): SummaryRow[] {
  const l = w.lang
  return [
    { label: w.t('p14.plan.duz'), value: o ? `${o.plan.adim} × ${usdText(o.duzUsd, l)}` : DASH },
    { label: w.t('p14.plan.hizli'), value: w.t('p14.ozet.hizli') },
    { label: w.t('p14.ozet.ucret', { p1: o ? feePercent(o.ucretOrani, l) : DASH }), value: o ? w.t('p14.ozet.ucretDeger', { p1: minusText(o.ucret.duz, l) }) : DASH },
    { label: w.t('yayma.takvim'), value: o ? w.t('yayma.ozet.takvim', { p1: intervalLong(o.plan.aralik, w) }) : DASH },
    { label: w.t('yayma.biter'), value: o ? `≈ ${momentText(o.bitisMs, l)}` : DASH },
  ]
}
// The coin's sub line: the server's live price in the last preview; none → «—».
export const coinLive = (o: P14OnizlemeDto | null, symbol: string, l: MoneyLang) => {
  const c = o?.canli[symbol] ?? null
  return c ? marketPrice(c.fiyat, l) : DASH
}
export const setupBadge = (p: P14Plan, w: Words) => `${p.adim} × ${intervalLong(p.aralik, w)}`

// ── kare 3 · the counter (iOS SKP14KosuSaf.sayac · cevrimdisiSatiri; P14-KOSU-SAF) ──────────────────────────────────────────
export type Counter = { kind: 'next'; leftMs: number } | { kind: 'end'; leftMs: number } | { kind: 'stepDue' } | { kind: 'endDue' } | { kind: 'done' }
export function p14Counter(nextStepMs: number | null, planEndMs: number, roundEndMs: number | null, nowMs: number): Counter {
  if (roundEndMs != null) return { kind: 'done' }
  if (nextStepMs != null) {
    const left = nextStepMs - nowMs
    return left > 0 ? { kind: 'next', leftMs: left } : { kind: 'stepDue' }
  }
  const left = planEndMs - nowMs
  return left > 0 ? { kind: 'end', leftMs: left } : { kind: 'endDue' }
}
// X35 (KARAR 61): the OFFLINE step line — the server's moment reached AND no live price; no moment → no line.
export const offlineStepLine = (offlineLineMs: number | null, nowMs: number, live: boolean) => offlineLineMs != null && !live && nowMs >= offlineLineMs
// The counter's label + value (iOS sayacMetni): a step waiting says WAITING FOR PRICE when live, OFFLINE · WAITING when not.
export function counterWords(c: Counter, live: boolean, w: Words, duration: (ms: number) => string): { label: string; value: string; leftS: number } {
  const wait = live ? w.t('ikiplan.fiyatBekleniyor') : w.t('p14.kosu.cevrimdisiBekliyor')
  switch (c.kind) {
    case 'next':
      return { label: w.t('p14.kosu.siradaki'), value: duration(c.leftMs), leftS: c.leftMs / 1000 }
    case 'end':
      return { label: w.t('ikiplan.bitiseKalan'), value: duration(c.leftMs), leftS: c.leftMs / 1000 }
    case 'stepDue':
      return { label: w.t('p14.kosu.adimAni'), value: wait, leftS: 0 }
    case 'endDue':
      return { label: w.t('p14.kosu.bitisAni'), value: wait, leftS: 0 }
    default:
      return { label: w.t('p14.kosu.seferTamam'), value: w.t('p14.kosu.karneOk'), leftS: 0 }
  }
}

// ── kare 3 · the fill log (iOS SKP14KosuSunum.satirMetni · notEtiketi · harcama · SKP14Defter) ──────────────────────────
export type Note = 'nobuy' | 'dry' | 'void' | 'nogauge'
export const noteOf = (raw: string | null | undefined): Note | null => (raw === 'nobuy' || raw === 'dry' || raw === 'void' || raw === 'nogauge' ? raw : null)
export const noteWord = (n: Note, w: Words) => (n === 'void' ? w.t('p14.defter.void') : w.t(`p14.defter.not.${n}`))
// The device clock's HH:mm (pilot `hhmm`, iOS en_US_POSIX).
export const clockText = (ms: number) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms))
// VOID → «VOID · no record»; else [Step n ·] time · price · gauge [· note | · share] [· record]. The record label is the server's
// `kayit` flag (X35), never the client reading `kaynak`. The step's share is ALREADY a percent (0–100) — no multiplier.
export function logLine(s: P14AdimSatiri, long: boolean, w: Words): string {
  const n = noteOf(s.not)
  if (n === 'void') return noteWord('void', w)
  const l = w.lang
  const parts: string[] = []
  if (long) parts.push(w.t('p14.defter.adim', { p1: count(s.k + 1, 0, l) }))
  parts.push(clockText(s.zamanMs ?? s.planMs))
  parts.push(s.fiyat != null ? marketPrice(s.fiyat, l) : DASH)
  parts.push(s.puan != null ? w.t('p14.defter.gosterge', { p1: pct(s.puan, l, 0, 0) }) : w.t('p14.defter.gostergeYok'))
  if (n) parts.push(noteWord(n, w))
  else if (s.pay > 0) parts.push(pct(s.pay, l, 0, 1))
  if (s.kayit) parts.push(w.t('p14.defter.kayit'))
  return parts.join(' · ')
}
// What a plan spent at the step (cents, fee out) → `$`; 0 → «—» (pilot `s.a?usd(s.a):'—'`).
export const spentText = (p1x: number, l: MoneyLang) => (p1x > 0 ? usdText(dollarsOf(p1x), l) : DASH)
export const logCounter = (g: Pick<P14GorunurDurum, 'defterSayaci'>, w: Words) =>
  i18n.t('train:p14.defter.sayac', { count: g.defterSayaci.adim, p1: fmtNumber(g.defterSayaci.adim, w.lang, { min: 0, max: 0 }), p2: fmtNumber(g.defterSayaci.void, w.lang, { min: 0, max: 0 }), lng: w.lang })

// ── the two plans' table (iOS SKIkiPlanTablosu with P14's column heads FLAT · PACED) ─────────────────────────────────────
export type P14Row = { label: string; flat: Cell; paced: Cell }
const cell = (text: string, role: CellRole = 'metin'): Cell => ({ text, role })
type PlanRow = P14GorunurDurum['planlar']['flat']
// Kare 3 rows (pilot `planTablo` :621-633): AVG + FEE · coin · CASH LEFT · VALUE · FILLS · FEE · NET P/L · WORST. VALUE and NET
// need the live price: no live → «—» dim.
export function liveRows(g: P14GorunurDurum, live: boolean, fee: string, w: Words): P14Row[] {
  const l = w.lang
  const q = qtyDigits(g.plan.sembol)
  const a = g.planlar.flat
  const b = g.planlar.paced
  const price = (x: number | null) => (x == null ? cell(DASH, 'soluk') : cell(marketPrice(x, l)))
  const live$ = (x: number | null) => (live && x != null ? cell(usdText(x, l)) : cell(DASH, 'soluk'))
  const net = (x: number | null) => (live && x != null ? cell(pnlText(x, l), dirRole(x)) : cell(DASH, 'soluk'))
  const both = (label: string, f: (p: PlanRow) => Cell): P14Row => ({ label, flat: f(a), paced: f(b) })
  return [
    both(w.t('ikiplan.ortUcret'), (p) => price(p.ort)),
    both(baseSymbol(g.plan.sembol), (p) => cell(count(p.adet, q, l))),
    both(w.t('p14.karne.kalanNakit'), (p) => cell(usdText(dollarsOf(p.kalanP1x), l))),
    both(w.t('ikiplan.deger'), (p) => live$(p.deger)),
    both(w.t('p14.karne.dolum'), (p) => cell(count(p.dolumSayisi, 0, l))),
    both(fee, (p) => cell(minusText(dollarsOf(p.ucretP1x), l))),
    both(w.t('ikiplan.net'), (p) => net(p.net)),
    both(w.t('ikiplan.enKotuKisa'), (p) => cell(pnlText(p.enKotu, l), dirRole(p.enKotu))),
  ]
}
// PACED VS FLAT · NET: the server's `fark` (live only) in the direction role.
export const gapCell = (g: P14GorunurDurum, live: boolean, l: MoneyLang): Cell => (live && g.fark != null ? cell(pnlText(g.fark, l), dirRole(g.fark)) : cell(DASH, 'soluk'))
export const runHead = (g: P14GorunurDurum, w: Words) => [baseSymbol(g.plan.sembol), usdText(g.plan.tutar, w.lang), `${g.plan.adim} × ${intervalLabel(g.plan.aralik, w.lang)}`].join(' · ')

export function P14Table({ rows, pick = null, extra = [], full = [], w }: { rows: readonly P14Row[]; pick?: P14Pick | null; extra?: readonly P14Row[]; full?: readonly { label: string; value: string }[]; w: Words }) {
  // a row label wraps rather than cut (the TR AVG + FEE label at 375 px)
  const label = 'min-w-0 break-words text-[10px] tracking-[0.15em] text-amber-dim'
  const c = (x: Cell) => <span className={`whitespace-nowrap text-right text-xs tabular-nums ${ROLE_CLASS[x.role]}`}>{x.text}</span>
  const line = (r: P14Row, i: number) => (
    <div key={`${r.label}·${i}`} className="contents" data-ikiplan-row>
      <span className={label}>{r.label}</span>
      {c(r.flat)}
      {c(r.paced)}
    </div>
  )
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2.5 gap-y-1.5" data-ikiplan-table data-p14-table>
      <span />
      {P14_PICKS.map((p) => (
        <span key={p} className={`text-right text-[10px] font-bold tracking-[0.12em] ${ROLE_CLASS[P14_PLAN_ROLE[p]]}`}>
          {pickName(p, w)}
        </span>
      ))}
      {pick && (
        <>
          <span />
          {P14_PICKS.map((p) => (
            <span key={p} className="text-right">
              {pick === p && <Badge tone="amber">{w.t('p14.secimRozet')}</Badge>}
            </span>
          ))}
        </>
      )}
      {rows.map(line)}
      {extra.length > 0 && <div className="col-span-3 h-px bg-line" />}
      {extra.map(line)}
      {full.map((f) => (
        <div key={f.label} className="contents">
          <span className={label}>{f.label}</span>
          <span className="col-span-2 whitespace-nowrap text-right text-xs tabular-nums text-fg">{f.value}</span>
        </div>
      ))}
    </div>
  )
}

// ── kare 4 · the scorecard (iOS SKP14Karnesi; Onay 233 lines) ───────────────────────────────────────────────────────────
export type P14Card = {
  aheadLabel: string
  badge: string
  ahead: { text: string; role: CellRole } | null
  gap: string
  sub: string
  top: P14Row[]
  bottom: P14Row[]
  full: { label: string; value: string }[]
  pick: string
}
// `+$x` for the plan ahead (the ledger's cent gap read in its direction) · `NEAR TIE $x` when none is ahead.
export function aheadGap(k: Pick<P14Karnesi, 'defterFarki'>, l: MoneyLang, w: Words): string {
  const f = k.defterFarki.farkP1x
  const onde = k.defterFarki.onde
  if (onde === 'paced') return pnlText(dollarsOf(f), l)
  if (onde === 'flat') return pnlText(dollarsOf(-f), l)
  return w.t('ikiplan.berabere', { p1: usdText(dollarsOf(Math.abs(f)), l) })
}
export function p14Card(k: P14Karnesi, feeRate: number | null, w: Words): P14Card {
  const l = w.lang
  const s = k.plan
  const a = s.planlar.flat
  const b = s.planlar.paced
  const q = qtyDigits(s.plan.sembol)
  const onde: P14Pick | null = k.defterFarki.onde === 'flat' ? 'flat' : k.defterFarki.onde === 'paced' ? 'paced' : null
  const p1x = (x: number) => cell(pnlText(dollarsOf(x), l), dirRole(dollarsOf(x)))
  type Sonuc = P14Karnesi['plan']['planlar']['flat']
  const both = (label: string, f: (p: Sonuc) => Cell): P14Row => ({ label, flat: f(a), paced: f(b) })
  const cheap = `${count(k.ucuzAdim, 0, l)} / ${count(s.adimSayisi, 0, l)}`
  const voids = count(k.voidAdim, 0, l)
  return {
    aheadLabel: onde ? w.t('ikiplan.ondeBitis') : w.t('ikiplan.bitis'),
    badge: `${baseSymbol(s.plan.sembol)} · ${count(s.plan.adim, 0, l)} × ${intervalLabel(s.plan.aralik, l)}`,
    ahead: onde ? { text: pickName(onde, w)!, role: P14_PLAN_ROLE[onde] } : null,
    gap: aheadGap(k, l, w),
    sub: w.t('p14.karne.nakitBitis', { p1: priceAt(s.plan.tutar, l, 0), p2: marketPrice(s.bitisFiyati, l) }),
    top: [
      both(w.t('ikiplan.ortUcret'), (p) => (p.ort == null ? cell(DASH, 'soluk') : cell(marketPrice(p.ort, l)))),
      both(baseSymbol(s.plan.sembol), (p) => cell(count(p.adet, q, l))),
      both(w.t('p14.karne.kalanNakit'), (p) => cell(usdText(p.kalanNakit, l))),
      both(w.t('ikiplan.sonDeger'), (p) => cell(usdText(p.sonDeger, l))),
      both(w.t('ikiplan.brut'), (p) => p1x(p.brutP1x)),
      both(w.t('etiket.ucret', { p1: feeRate == null ? DASH : feePercent(feeRate, l) }), (p) => cell(minusText(dollarsOf(p.ucretP1x), l))),
      both(w.t('ikiplan.net'), (p) => p1x(p.netP1x)),
      both(w.t('p14.karne.dolum'), (p) => cell(count(p.dolumSayisi, 0, l))),
    ],
    bottom: [
      both(w.t('ikiplan.enKotu'), (p) => cell(pnlText(p.enKotu, l), dirRole(p.enKotu))),
      both(w.t('ikiplan.enIyi'), (p) => cell(pnlText(p.enIyi, l), dirRole(p.enIyi))),
    ],
    full: [
      { label: w.t('p14.karne.ucuzAdim'), value: s.nakitTukendiAdim != null ? `${cheap} · ${w.t('p14.karne.nakitTukendi', { p1: count(s.nakitTukendiAdim + 1, 0, l) })}` : cheap },
      { label: w.t('p14.karne.voidAdim'), value: s.kayittanAdim > 0 ? `${voids} · ${w.t('p14.karne.kayittan', { p1: count(s.kayittanAdim, 0, l) })}` : voids },
    ],
    pick: pickName(s.plan.secim, w) ?? DASH,
  }
}
// The scorecard's note lines: the server's `not[]` with the lesson's templates (no template → no line) + the fixed note.
export function cardNotes(k: P14Karnesi, sentences: Readonly<Record<string, string>>, w: Words): string[] {
  const rows = (Array.isArray(k.not) ? k.not : []).flatMap((r) => {
    const row = readShape('CumleSatiri', r)
    const s = row ? sentenceText(row, sentences) : null
    return s ? [s] : []
  })
  return [...rows, w.t('p14.karne.not')]
}
export { ROLE_CLASS }

import { fmtDecimalString, fmtMultiplier, fmtNumber, fmtPct, fmtPercent, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { i18n } from '../../../i18n'
import { upper } from '../../../i18n/caps'
import { PATTERNS } from '../../../api/train-sozlesme'
import type { Fill, Pattern, Round, RoundState } from '../../../api/train'
import { intervalLabel, lang, pnlOf, usdOf, UNKNOWN_WORD } from '../parts'
import { moneyDir } from '../patterns/tp-sl-tur/yon'

// TRAIN · the ledger's PURE presenter — the web twin of iOS `SKDefterSunum` (Blok 534-d6 S). Every text, number and
// role of a round's ledger lines is made here, without React; `Ledger.tsx` only draws the pieces (no text, number or
// colour of its own). Pinned to the iOS fixture `tools/numbers/sk_defter_sunum_534_fikstur.json` (Server-shaped rounds
// → the expected piece table, EN + TR, with the pilot's line refs): tests/w-train-ledger.test.ts.
// The numbers are the server's `sonuc`; nothing is computed (KARAR 61). Money goes through parts.tsx (the one unit home).

// A piece's role by NAME (plan §0.3); the view's one table turns it into a colour (Ledger.tsx ROLE_CLASS).
export type LedgerRole = 'govde' | 'etiket' | 'veri' | 'zarar' | 'vurgu' | 'soluk' | 'amber'
export type LedgerPiece = { text: string; role: LedgerRole; badge?: true; numeric?: true }
// A line: left and right columns (a flexible gap between), or a quote row (label · value).
export type LedgerColumns = { left: LedgerPiece[]; right: LedgerPiece[] }
export type LedgerLine = LedgerColumns | { label: string; value: string; role: LedgerRole }
export type LedgerRoundInput = Pick<Round, 'seq' | 'symbol' | 'interval' | 'state' | 'pattern' | 'netP1x' | 'decision' | 'result'> & {
  // X28: the fee the round paid (TurDto.ucretP1x); absent → «—» on a VOID round
  feeP1x?: number | null
  // Brief 549 (KARAR 145): the server wrote the round's choice (gorunurDurum.secim is text) — a waiting round then waits
  // on the market, not the player → dim
  choiceWritten?: boolean
}
// ROUND_MS (pilot `mmss(ROUND_MS)`, the `time` reason) and FLAG_MS (the `expired` reason); absent → that reason isn't drawn.
export type LedgerTimes = { roundMs?: number | null; flagMs?: number | null }

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const t = (key: string, vars?: Record<string, unknown>) => i18n.t(key, { ns: 'train', lng: lang(), ...vars })
const piece = (text: string, role: LedgerRole, numeric = false): LedgerPiece => (numeric ? { text, role, numeric: true } : { text, role })
const badge = (text: string, role: LedgerRole): LedgerPiece => ({ text, role, badge: true })

// Does the pattern show the player money (fills · fee · net)? P09 rejim, P10 ikili, P16 itki, P17 kabul-ret, P18 akis
// read the market, nothing is bought (iOS SKTrainKalip.paraliMi); a pattern this build doesn't know shows none.
const MONEY: Readonly<Record<(typeof PATTERNS)[number], boolean>> = {
  'tp-sl-tur': true,
  'sinyal-seferi': true,
  cagri: true,
  bolge: true,
  'zamana-yayma': true,
  likidite: true,
  tasfiye: true,
  rejim: false,
  ikili: false,
  sikisma: true,
  itki: false,
  'kabul-ret': false,
  akis: false,
}
export const moneyPattern = (p: Pattern): boolean => (MONEY as Record<string, boolean>)[p] === true
// The ledger card is drawn for the money patterns and for P16 itki · P17 kabul-ret (their event lines); P09 rejim, P10
// ikili and P18 akis keep no ledger (iOS SKDersOynatici: `paraliMi || itki || kabulRet`).
export const ledgerShown = (p: Pattern): boolean => moneyPattern(p) || p === 'itki' || p === 'kabul-ret'

// The round state's word and role — ONE table (iOS durumRolu): open live, waiting amber, ended dim (a miss and VOID are
// not the player's error, KARAR 9b).
const STATE_KEY: Readonly<Record<string, string>> = {
  BEKLIYOR: 'durum.bekliyor',
  ACIK: 'durum.acik',
  KAPANDI: 'durum.bitti',
  KACIRILDI_GECERLI: 'durum.kacirildiGecerli',
  KACIRILDI_HATA: 'durum.kacirildiHata',
  VOID: 'durum.void',
  SURESI_DOLDU: 'durum.suresiDoldu',
}
export const roundStateWord = (s: RoundState) => (STATE_KEY[s] ? t(STATE_KEY[s]) : UNKNOWN_WORD)
export const stateRole = (s: RoundState, choiceWritten = false): LedgerRole => (s === 'ACIK' ? 'vurgu' : s === 'BEKLIYOR' ? (choiceWritten ? 'soluk' : 'amber') : 'soluk')
// gorunurDurum.secim is text → the server wrote the choice.
export const choiceWritten = (visible: Obj | null) => typeof visible?.secim === 'string'

// The price level's role (Blok 539 D1 one table): TP amber · SL loss; any other exit is not a level.
export const levelRole = (exit: string): LedgerRole | null => (exit === 'TP' ? 'amber' : exit === 'SL' ? 'zarar' : null)
// A signed amount's role by the cent it prints: gain data, loss red, zero dim (iOS yonRolu · SKSanalDolar.yon).
const signRole = (cents: number): LedgerRole => (cents > 0 ? 'veri' : cents < 0 ? 'zarar' : 'soluk')
// The sign of the value as printed at two digits (a value that prints 0.00 has none): read from the text, not computed.
const centZero = (x: number) => !/[1-9]/.test(fmtNumber(Math.abs(x), 'en', { min: 2, max: 2 }))
const roundedSignRole = (x: number) => signRole(centZero(x) ? 0 : x)

// ── numbers (iOS SKSayi · SKSanalDolar · SKM3Bicim, the Server's rules through sk-core) ───────────────────────────
const fixed = (n: number, d: number) => fmtNumber(n, lang(), { min: d, max: d })
const signedFixed = (n: number, d: number) => fmtNumber(n, lang(), { min: d, max: d }, true)
// An unsigned percent at d digits: EN 41% · TR %41 (sk-core fmtPercent, the % in the language's place).
const percent = (n: number, d: number) => fmtPercent(n, lang(), { min: d, max: d })
// A signed multiple at 2 digits: +0.67x · -1.20x · a value that prints 0.00 unsigned (iOS `sayi(isaretli:) + "x"`).
const signedTimes = (n: number) => `${n > 0 && !centZero(n) ? '+' : ''}${fmtMultiplier(n, lang(), { min: 2, max: 2 })}`
// PnL of a dollar amount: +$12.50 · -$0.75 · a cent-zero unsigned $0.00.
const pnlUsd = (usd: number) => (centZero(usd) ? fmtUsd(usd, lang()) : fmtSignedUsd(usd, lang()))
// Elapsed time, floored (pilot `mmss`, P05-T030:355): 12.3 s → 0:12; past an hour h:mm:ss.
export function elapsed(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const two = (n: number) => String(n).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`
}
const roundNo = (seq: number) => fmtNumber(seq, 'en', { min: 0, max: 0 }).replace(/,/g, '')
const arrow = (dir: number) => (dir > 0 ? '▲' : '▼')

// ── the round ───────────────────────────────────────────────────────────────────────────────────────────────────
/** A round's lines (fills and funding are drawn by Ledger.tsx, KARAR 41). Order: head · P01 · P05 · P05 miss · P02 · P15 · P16 · P17. */
export function ledgerRound(g: LedgerRoundInput, times: LedgerTimes = {}): LedgerLine[] {
  const head = headBadge(g)
  const lines: LedgerLine[] = [headLine(g, head.piece)]
  lines.push(...p01Lines(g.result), ...p05Lines(g.result, times.roundMs ?? null), ...p05MissLines(g.result, times.flagMs ?? null, head.miss))
  if (g.pattern === 'sinyal-seferi') lines.push(...p02Lines(g.result))
  if (g.pattern === 'sikisma') lines.push(...p15Lines(g.result))
  if (g.pattern === 'itki') lines.push(...p16Lines(g.result))
  if (g.pattern === 'kabul-ret') lines.push(...p17Lines(g.result))
  return lines
}

// Head: ROUND n (numeric) · symbol · interval (label) · NET $ (sign colour) · badge.
function headLine(g: LedgerRoundInput, b: LedgerPiece): LedgerLine {
  const right: LedgerPiece[] = []
  // X28 (P03 + P15): a PASS / no-trade round has no net («—», the round's netP1x is a balance step, not a trade; Server
  // sonuc.islem false) · a VOID round shows the fee paid at entry -$x (TurDto.ucretP1x), else «—». Both the server's.
  const callOrSqueeze = g.pattern === 'cagri' || g.pattern === 'sikisma'
  if (callOrSqueeze && g.state === 'VOID') {
    const fee = g.feeP1x ?? 0
    right.push(piece(fee > 0 ? pnlOf(-fee) : '—', 'soluk', true))
  } else if (callOrSqueeze && g.state === 'KAPANDI' && obj(g.result)?.islem === false) {
    right.push(piece('—', 'soluk', true))
  } else if (moneyPattern(g.pattern) && g.netP1x != null) {
    right.push(piece(pnlOf(g.netP1x), signRole(g.netP1x), true))
  }
  right.push(b)
  return { left: [piece(`${t('etiket.tur')} ${roundNo(g.seq)}`, 'govde', true), piece(symbolText(g), 'etiket')], right }
}

// I-P07b: a liquidity round's symbol is three pairs (BTCUSDT,QUICKUSDT,ATOMUSDT) and has no interval → BTC · QUICK · ATOM.
// I-P17b: a P17 round's interval is the recording one, not the series read → the symbol alone.
export function symbolText(g: Pick<LedgerRoundInput, 'pattern' | 'symbol' | 'interval'>): string {
  if (g.pattern === 'kabul-ret') return g.symbol
  if (g.pattern !== 'likidite') return `${g.symbol} · ${intervalLabel(g.interval)}`
  return g.symbol
    .split(',')
    .map((s) => (s.endsWith('USDT') && s.length > 4 ? s.slice(0, -4) : s))
    .join(' · ')
}

// The head badge — each lesson's own pilot result badge (Blok 534-d5 Z):
//  · P05 (P05-T030:635): enter → net ≥ 0 GREEN (veri) · < 0 RED (zarar); pass → LET GO (dim, capitals are the role's);
//    missed → NO DECISION (dim) + the miss kind (KARAR 42 d) as a second badge on the arrow's line
//  · P01 (P01-T024:666-667): open → LOCKED (veri, `ders` in the decision); closed → «TP HIT» amber / «SL HIT» red
//  · P08: sonuc.kapanis «tasfiye» → LIQUIDATED (zarar); the player's close is the state badge
//  · every other lesson, a waiting and a VOID round: the state badge
export function headBadge(g: LedgerRoundInput): { piece: LedgerPiece; miss: LedgerPiece | null } {
  const stateBadge = badge(roundStateWord(g.state), stateRole(g.state, g.choiceWritten))
  const r = obj(g.result)
  const lesson = text(r?.ders)
  const mode = text(r?.mode)
  if (lesson === 'P05' && mode) {
    if (mode === 'enter' && g.state === 'KAPANDI' && g.netP1x != null)
      // X198 (iOS SKDefterSunum): GREEN / RED from the PRINTED net's direction («$0.00» GREEN, a raw −0.4 P1X not RED).
      return { piece: moneyDir(g.netP1x) >= 0 ? badge(t('p05.yesil'), 'veri') : badge(t('p05.kirmizi'), 'zarar'), miss: null }
    if (mode === 'pass' && g.state === 'KAPANDI') return { piece: badge(upper(t('p05.biraktin')), 'soluk'), miss: null }
    if (mode === 'missed' && (g.state === 'KACIRILDI_HATA' || g.state === 'KACIRILDI_GECERLI')) return { piece: badge(t('p05.kararYok'), 'soluk'), miss: stateBadge }
  }
  const res = text(r?.res)
  if (lesson === 'P01' && g.state === 'KAPANDI' && (res === 'TP' || res === 'SL')) return { piece: badge(t('p01.vurdu', { p1: res }), levelRole(res) ?? 'zarar'), miss: null }
  if (text(obj(g.decision)?.ders) === 'P01' && g.state === 'ACIK') return { piece: badge(t('p01.kilitli'), 'veri'), miss: null }
  if (g.pattern === 'tasfiye' && g.state === 'KAPANDI' && text(r?.kapanis) === 'tasfiye') return { piece: badge(t('manipulation:positions.liquidated'), 'zarar'), miss: null }
  return { piece: stateBadge, miss: null }
}

// P01 closed round (P01-T024:694–697): TP/SL multiples · R:R · the exit (level role) | ATR $ (veri) · TIME (dim; an old
// round without sureS «—»). All the server's `sonuc` (a b rrG res atr sureS).
function p01Lines(result: Obj | null): LedgerLine[] {
  const s = obj(result)
  const a = num(s?.a)
  const b = num(s?.b)
  const rr = num(s?.rrG)
  const res = text(s?.res)
  const atr = num(s?.atr)
  if (text(s?.ders) !== 'P01' || a == null || b == null || rr == null || res == null || atr == null) return []
  const time = num(s?.sureS)
  return [
    {
      left: [piece(`TP/SL ${fixed(a, 2)}/${fixed(b, 2)}`, 'govde', true), piece(`R:R ${fixed(rr, 2)}`, 'govde', true), piece(res, levelRole(res) ?? 'zarar')],
      right: [piece(`ATR $${fixed(atr, 0)}`, 'veri', true), piece(`${t('p01.sure')} ${time == null ? '—' : elapsed(time)}`, 'soluk', true)],
    },
  ]
}

// P05 closed round (P05-T030:663–664 columns + the card :635 · :647 · :652 · :653 · :703): arrow · DELAY (floored) ·
// candles (one/other) · % (veri; null «—») · STOP (1 digit, x) · ATR $ (≥ 100 → 0 digits, else 2; veri) · enter: NET R
// (2 digits signed, sign colour; null «—») / pass: let go (dim). Then the reason, PAST FLAG (veri), enter: BREAK-EVEN MOVE,
// pass: AFTER YOU LET GO max · end (2 digits SIGNED).
function p05Lines(result: Obj | null, roundMs: number | null): LedgerLine[] {
  const s = obj(result)
  const mode = text(s?.mode)
  const [delayS, delayC, stopATR, pastATR, atr, dir] = [s?.delayS, s?.delayC, s?.stopATR, s?.pastATR, s?.atr, s?.dir].map(num)
  if (text(s?.ders) !== 'P05' || (mode !== 'enter' && mode !== 'pass') || delayS == null || delayC == null || stopATR == null || pastATR == null || atr == null || dir == null) return []
  const candles = Math.trunc(delayC)
  const pct = num(s?.pct)
  const left = [
    piece(arrow(dir), 'govde'),
    piece(`${t('p05.gecikmeKisa')} ${elapsed(delayS)}`, 'govde', true),
    piece(t('p05.mum', { p1: fixed(candles, 0), count: candles }), 'govde', true),
    piece(pct == null ? '—' : percent(pct, 0), 'veri', true),
    piece(`STOP ${fmtMultiplier(stopATR, lang(), { min: 1, max: 1 })}`, 'govde', true),
    piece(`ATR $${fixed(atr, atr >= 100 ? 0 : 2)}`, 'veri', true),
  ]
  const R = num(s?.R)
  const right = mode === 'pass' ? [piece(t('p05.biraktin'), 'soluk')] : [piece(R == null ? '—' : `${signedFixed(R, 2)}R`, R == null ? 'soluk' : roundedSignRole(R), true)]
  const lines: LedgerLine[] = [{ left, right }]
  const why = reasonText(text(s?.reason), roundMs, null)
  if (why) lines.push(reasonLine(why))
  lines.push({ label: t('p05.isaretOtesi'), value: `${fmtMultiplier(pastATR, lang(), { min: 1, max: 1 })} ATR`, role: 'veri' })
  const be = obj(s?.basaBas)
  const [bd, bp] = [num(be?.d), num(be?.p)]
  if (mode === 'enter' && bd != null && bp != null) lines.push({ label: upper(t('terminal:karne.basaBas')), value: breakEven(bd, bp, num(be?.x)), role: 'veri' })
  const [after, endATR] = [num(s?.after), num(s?.endATR)]
  if (mode === 'pass' && after != null && endATR != null)
    lines.push({ label: t('p05.birakSonrasi'), value: `${t('p05.enCok')} ${signedFixed(after, 2)} · ${t('p05.son')} ${signedTimes(endATR)} ATR`, role: 'govde' })
  return lines
}

// P05 missed round (mode «missed»): arrow (the server's dir; an old record without dir draws none) · the miss kind badge
// (KARAR 42 d) · the reason on the right (label family). Nothing → no line.
function p05MissLines(result: Obj | null, flagMs: number | null, miss: LedgerPiece | null): LedgerLine[] {
  const s = obj(result)
  if (text(s?.ders) !== 'P05' || text(s?.mode) !== 'missed') return []
  const left: LedgerPiece[] = []
  const dir = num(s?.dir)
  if (dir != null) left.push(piece(arrow(dir), 'govde'))
  if (miss) left.push(miss)
  const why = reasonText(text(s?.reason), null, flagMs)
  const right = why ? [piece(why, 'etiket')] : []
  return left.length || right.length ? [{ left, right }] : []
}

// P02 closed trade (P02-T022:711–718): side (LONG veri / SHORT zarar) · risk % (1 digit) · ATR $ (veri) | the reason
// (TP/SL level role; any other from the trade's sign, `CK.cls(x.pnl)`) + BREAK-EVEN MOVE ($ · % · ATR).
function p02Lines(result: Obj | null): LedgerLine[] {
  const s = obj(result)
  const side = text(s?.yon)
  const risk = num(s?.riskYuzde)
  const atr = num(s?.atr)
  const why = text(s?.neden)
  const net = num(s?.netP1x)
  const be = obj(s?.basaBas)
  const [move, pct] = [num(be?.hareket), num(be?.yuzde)]
  if (side == null || risk == null || atr == null || why == null || net == null || move == null || pct == null) return []
  const long = side === 'LONG'
  return [
    {
      left: [piece(long ? t('terminal:long') : t('terminal:short'), long ? 'veri' : 'zarar'), piece(percent(risk, 1), 'govde', true), piece(`ATR $${fixed(atr, 0)}`, 'veri', true)],
      right: [piece(why, levelRole(why) ?? signRole(Math.trunc(net)))],
    },
    { label: upper(t('terminal:karne.basaBas')), value: breakEven(move, pct, num(be?.atrKati)), role: 'veri' },
  ]
}

// P15 «Last breaks» event line (P15-T099 renderK4 :813-816): arrow · CHOICE · FLOW class · HELD / FELL BACK. A NO CHOICE
// line is grey. Flow role: on veri · off dim · part body (`vurgu` belongs to the open round's badge alone).
function p15Lines(result: Obj | null): LedgerLine[] {
  const s = obj(result)
  const dir = num(s?.yon)
  const choice = text(s?.secim)
  const held = s?.tuttu
  if (dir == null || choice == null || typeof held !== 'boolean') return []
  const grey = choice === 'YOK'
  const cls = text(obj(s?.akis)?.sinif) ?? 'part'
  const [flow, flowRole]: [string, LedgerRole] = cls === 'on' ? [t('p15.akisKisa.on'), 'veri'] : cls === 'off' ? [t('p15.akisKisa.off'), 'soluk'] : [t('p15.akisKisa.part'), 'govde']
  const CHOICE: Record<string, string> = { GIT: 'p15.secimKisa.GIT', TERS: 'p15.secimKisa.TERS', GEC: 'p03.gec', YOK: 'p03.secilmedi' }
  const choiceWord = CHOICE[choice] ? t(CHOICE[choice]) : '—'
  return [
    {
      left: [
        piece(arrow(dir), grey ? 'soluk' : 'govde'),
        piece(choiceWord, grey ? 'soluk' : 'govde'),
        piece(flow, grey ? 'soluk' : flowRole),
        piece(held ? t('p03.tuttu') : t('p03.geriDondu'), grey ? 'soluk' : held ? 'veri' : 'zarar'),
      ],
      right: [],
    },
  ]
}

// P16 «Last impulses» event line (P16-T106 renderK4 :784-786): arrow · CHOICE · the market's path · HIT / MISS · the
// decision candle j. NO CHOICE grey; an UNDECIDED path has no hit and no j.
function p16Lines(result: Obj | null): LedgerLine[] {
  const s = obj(result)
  const dir = num(s?.yon)
  const choice = text(s?.secim)
  const path = text(s?.yol)
  if (dir == null || choice == null || path == null) return []
  const grey = choice === 'YOK'
  const PATH: Record<string, string> = { DOGRUDAN: 'p16.yolKisa.DOGRUDAN', GERI_TEST: 'p16.yolKisa.GERI_TEST', DINLENME: 'p16.yolKisa.DINLENME', BASARISIZ: 'p16.yolKisa.BASARISIZ', KARARSIZ: 'p09.durum.mixed', YOK: 'p03.secilmedi' }
  const name = (y: string) => (PATH[y] ? t(PATH[y]) : '—')
  const hit = s?.isabet
  const result_ = hit === true ? piece(t('p10.isabet'), grey ? 'soluk' : 'veri') : hit === false ? piece(t('p10.iska'), grey ? 'soluk' : 'zarar') : piece('—', 'soluk')
  const j = num(s?.j)
  const candle = path !== 'KARARSIZ' && j != null && j >= 1 ? fixed(j, 0) : '—'
  return [{ left: [piece(arrow(dir), grey ? 'soluk' : 'govde'), piece(name(choice), grey ? 'soluk' : 'govde'), piece(name(path), grey || path === 'KARARSIZ' ? 'soluk' : 'govde'), result_], right: [piece(candle, 'soluk')] }]
}

// P17 zone lines (sonuc.bolgeKayitlari, one per zone): name · read · result | RIGHT / WRONG. No money (no net in the head).
// A record of the wrong shape drops; an open round has no sonuc (the zones are on the screen).
function p17Lines(result: Obj | null): LedgerLine[] {
  const zones = obj(result)?.bolgeKayitlari
  if (!Array.isArray(zones)) return []
  const READ: Record<string, string> = { KABUL: 'p17.okuma.KABUL', RET: 'p17.okuma.RET' }
  const ZONE: Record<string, [string, LedgerRole]> = {
    wait: ['durum.bekliyor', 'soluk'],
    eval: ['p04.durum.eval', 'amber'],
    held: ['p17.durum.held', 'veri'],
    broken: ['p17.durum.broken', 'zarar'],
    flat: ['p04.durum.flat', 'soluk'],
    expired: ['p04.durum.expired', 'soluk'],
  }
  return zones.flatMap((z): LedgerLine[] => {
    const o = obj(z)
    const n = num(o?.n)
    const side = text(o?.side)
    const st = text(o?.st)
    if (n == null || side == null || st == null) return []
    const read = text(o?.okuma)
    const [key, role] = ZONE[st] ?? ['p04.durum.void', 'soluk']
    const mark = o?.dogru === true ? piece(t('p09.dogru'), 'veri') : o?.dogru === false ? piece(t('p09.yanlis'), 'zarar') : piece('—', 'soluk')
    return [{ left: [piece(side + roundNo(Math.trunc(n)), side === 'S' ? 'veri' : 'zarar'), piece(read && READ[read] ? t(READ[read]) : '—', 'soluk'), piece(t(key), role)], right: [mark] }]
  })
}

// ── the round's evidence lines (iOS SKDolumSatiri · SKFundingSatiri) ────────────────────────────────────────────
// Fill: BUY · $81,108.11 × 0.0123 | FEE · $0.10. The amount string never passes through a float (KARAR 52 i).
export function fillLine(f: Fill): LedgerColumns {
  const price = Number(f.price)
  return {
    left: [
      f.side === 'BUY' ? piece(t('trainScreen:buy'), 'veri') : f.side === 'SELL' ? piece(t('trainScreen:sell'), 'zarar') : piece('—', 'soluk'),
      piece(`${Number.isFinite(price) ? `$${fmtPrice(price, lang())}` : f.price} × ${fmtDecimalString(f.amount, lang())}`, 'govde', true),
    ],
    right: [piece(t('etiket.ucret', { p1: usdOf(f.feeP1x) }), 'etiket', true)],
  }
}
// The funding rate is a ratio; the percent is its unit (iOS `oran * 100` into SKSanalDolar.yuzde), not money.
const ratePercent = (rate: number) => rate * 100
// P06's FEE label reads the same unit (zamana-yayma/sunum.ts feeLabel): one home for the rate → percent step.
export { ratePercent }
// P08 funding (KARAR 41): not a fee, not a fill — sonuc.funding.satirlar[{anMs, oran, tutarP1x}]; amount and sign are
// the server's (the client never multiplies a rate by a notional). FUNDING · HH:MM UTC · ±0.01% | ±$x.
export function fundingLines(result: Record<string, unknown> | null): LedgerColumns[] {
  const rows = obj(obj(result)?.funding)?.satirlar
  if (!Array.isArray(rows)) return []
  return rows.flatMap((x): LedgerColumns[] => {
    const o = obj(x)
    if (!o) return []
    const at = num(o.anMs)
    const rate = num(o.oran)
    const amount = Number.isSafeInteger(o.tutarP1x) ? (o.tutarP1x as number) : null
    const left = [piece(t('etiket.funding'), 'etiket')]
    if (at != null) left.push(piece(`${new Date(at).toISOString().slice(11, 16)} UTC`, 'etiket', true))
    if (rate != null) left.push(piece(fmtPct(ratePercent(rate), lang()), 'etiket', true))
    return [{ left, right: amount == null ? [] : [piece(pnlOf(amount), signRole(amount), true)] }]
  })
}

// ── shared pieces ───────────────────────────────────────────────────────────────────────────────────────────────
// A reason line: pilot `.lab` (capitals, dim, right-aligned).
const reasonLine = (why: string): LedgerLine => ({ left: [], right: [piece(why, 'etiket')] })
// Pilot `sebep(r)` (P05-T030:625): the server's reason; `time` reads ROUND_MS, `expired` FLAG_MS (ms → s floored; no
// constant → no line). The raw value is never drawn.
function reasonText(reason: string | null, roundMs: number | null, flagMs: number | null): string | null {
  switch (reason) {
    case 'target':
    case 'stop':
    case 'back':
      return upper(t(`p05.sebep.${reason}`))
    case 'time':
      return roundMs == null ? null : upper(t('p05.sebep.time', { p1: elapsed(roundMs / 1000) }))
    case 'expired':
      return flagMs == null ? null : upper(t('p05.sebep.expired', { p1: elapsed(flagMs / 1000) }))
    default:
      return null
  }
}
// Pilot P05-T030:652 `+$d · p% · x ATR` (no ATR → two parts); P02 the same form. The percent is the move's, not a PnL's.
export function breakEven(d: number, p: number, x: number | null): string {
  const parts = [pnlUsd(d), percent(p, 2)]
  if (x != null) parts.push(`${fmtMultiplier(x, lang())} ATR`)
  return parts.join(' · ')
}

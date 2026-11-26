// P07 `likidite`, the pure layer (iOS SKP07Saf · SKP07Sunum.eksenEtiketi · SKLikiditeKurulumu, SKP07Parcalari.swift
// P07-SAF block; W-6). No React, no request: every rule the recognition round draws by lives here and runs in vitest against
// iOS's own probe cases and fixture (tests/w-train-p07.test.ts reads them from the iOS commit with git show).
// NO MATH on the server's numbers (KARAR 61 · T1): the ladder points, the axis, the volume and the amount are the server's
// (S-P07 preview, already placed in [0, 1]); the client only puts a [0, 1] point into its drawing box and picks a step.
import { fmtPercent, type MoneyLang } from '@ch/sk-core/core/format'
import { readVisible as readShape } from '../../../../api/train/likidite'
import type { LikiditeGorunurDurum } from '../../../../api/train-sozlesme'
import type { FeedStatus } from '../../../../sim/prices'

// Why LOCK waits. The pilot's order: OFFLINE (KARAR 97) first, a missing guess after. X302: before the round's first preview
// answer (within the connect limit) a missing book is CONNECTING, not OFFLINE.
export type Wait = 'offline' | 'connecting' | 'missingGuess'
// X302 (iOS SKTerminalTazelik.baglanmaMs, the MARKETS connect limit): no first answer within this → the book goes OFFLINE.
export const CONNECT_MS = 8_000
// The counter: seconds to the server's fill moment; at 0, until the result comes, «reading» (P06 D1 lesson).
export type CounterPhase = { kind: 'counting'; n: number } | { kind: 'reading' }
export type Step = { yuzde: number; x: number }

// After the lock, `GET /sefer` once a second at most this many times (a fill takes ≈ 3–5 s); then the player's own rhythm.
export const FILL_POLL_LIMIT = 15
// Below this ladder width only the two end labels are drawn (iOS SKDefterMerdiveni.uclarEsigi 160 pt): TR «%0,01 · %0,1 · %1»
// overlapped in a three-column row.
export const ENDS_ONLY_BELOW = 160
// The ladder's height and the bottom strip of its axis labels (iOS SKDefterMerdiveni.yukseklik 86 · altPay 12).
export const LADDER_HEIGHT = 86
export const LADDER_AXIS_STRIP = 12

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0)

// A server point in [0, 1] → the drawing box (bottom-left origin, 4 px headroom at the top — pilot `h − v/YMAX·(h−4)`).
// Out of range sticks to the edge (broken data never spills). The scale is the server's; this only places.
export function place(x: number, y: number, width: number, height: number): { x: number; y: number } {
  return { x: clamp01(x) * width, y: height - clamp01(y) * Math.max(0, height - 4) }
}

// The touch's 0…1 position → the nearest step by the server's x (placed by the server: linear distance = log distance).
// A tie keeps the first step (pilot). Returns the step's `yuzde`.
export function nearestStep(ratio: number, steps: readonly Step[]): number | null {
  if (!Number.isFinite(ratio) || steps.length === 0) return null
  let best = steps[0]!
  for (const s of steps) if (Math.abs(s.x - ratio) < Math.abs(best.x - ratio)) best = s
  return best.yuzde
}

// The guess step's server x (the guess line); a step not in the list → null (no line is invented).
export const stepX = (yuzde: number, steps: readonly Step[]): number | null => steps.find((s) => s.yuzde === yuzde)?.x ?? null

// ▲ (+1) / ▼ (−1): one step along the server's ladder, stops at the ends. No guess yet → the MIDDLE step (pilot
// `MERDIVEN.indexOf(0.1)`; with 13 steps the middle is 0.1 — no value is buried, it is the middle of the server's list).
export function step(guess: number | null, dir: number, ladder: readonly number[]): number | null {
  if (ladder.length === 0 || (dir !== 1 && dir !== -1)) return null
  const mid = Math.floor(ladder.length / 2)
  let i: number
  if (guess != null) {
    const j = ladder.indexOf(guess)
    if (j < 0) return ladder[mid]!
    i = j + dir
  } else i = mid
  return ladder[Math.min(ladder.length - 1, Math.max(0, i))]!
}

// The guess text's digits (pilot `gstr`): < 0.01 → 3 · < 0.1 → 2 · < 1 → 1 · else 0.
export const guessDigits = (g: number) => (g < 0.01 ? 3 : g < 0.1 ? 2 : g < 1 ? 1 : 0)

// LOCK open, or why not. Columns come from `sira`; a pair without a book → OFFLINE (KARAR 97).
// X302 (iOS SKP07Saf.bekleme `baglaniyor:`): `connecting` = the first preview answer has not come yet → a missing book waits
// as CONNECTING; after the answer (or the limit, or a failure) a missing book is OFFLINE.
export function waitReason(order: readonly string[], guesses: Readonly<Record<string, number>>, withBook: ReadonlySet<string>, ladder: readonly number[], connecting = false): Wait | null {
  if (connecting && order.length > 0 && order.some((s) => !withBook.has(s))) return 'connecting'
  if (order.length === 0 || order.some((s) => !withBook.has(s))) return 'offline'
  if (order.some((s) => !(s in guesses) || !ladder.includes(guesses[s]!))) return 'missingGuess'
  return null
}

// The lock body `{tahminler: {SYMBOL: step}}` (Server `OyuncuKilitGovdesiSemasi`): only the pairs in `sira`, only step
// values; one missing → null (the body never goes out short).
export function lockBody(order: readonly string[], guesses: Readonly<Record<string, number>>, ladder: readonly number[]): Record<string, number> | null {
  const g: Record<string, number> = {}
  for (const s of order) {
    const t = guesses[s]
    if (t == null || !ladder.includes(t)) return null
    g[s] = t
  }
  return Object.keys(g).length ? g : null
}

// d2 B1: while the lock request runs (the server locks, waits `KILIT_SN` and fills in ONE request; the answer comes closed)
// the counter's target = the lock tap's moment + the lesson constant `KILIT_SN`. Display; the server waits for the fill.
export const localTargetMs = (lockAtMs: number, lockSec: number) => lockAtMs + lockSec * 1_000

// d3 W1: which axis labels are drawn — narrower than `threshold` → only the first and the last; else all.
export function axisLabelPick(count: number, width: number, threshold: number): number[] {
  if (count <= 0) return []
  if (!(width < threshold) || count <= 2) return Array.from({ length: count }, (_, i) => i)
  return [0, count - 1]
}

// d2 B4: the preview's book state → the live badge (KARAR 97). All live → true; one missing → false.
export const bookLive = (withBook: ReadonlySet<string>, order: readonly string[]) => order.length > 0 && order.every((s) => withBook.has(s))

// KARAR 97 Ek 1 · X252 (iOS SKKalipLikidite.rozetDurumu): the badge tells the state of the BOOK ON SCREEN. `book` = the
// book's own state from the preview (live / offline; null before the first answer). No running round on screen → null
// (the badge reads the feed; an old round's LIVE is not carried). Guess stage before the lock → the book's state, CONNECTING
// before the first answer. From the lock on the book is FROZEN on screen (d2 B1) → a live book reads LAST TRADE.
export function p07Badge(o: { roundOn: boolean; guessing: boolean; book: FeedStatus | null; previewShown: boolean }): FeedStatus | null {
  if (!o.roundOn) return null
  if (o.guessing) return o.book ?? 'connecting'
  return o.book === 'live' && o.previewShown ? 'lastTrade' : o.book
}

// Remaining ms → counter phase. > 0 → seconds rounded UP (3 · 2 · 1); ≤ 0 or not finite → reading.
export function counterPhase(leftMs: number): CounterPhase {
  if (!Number.isFinite(leftMs) || leftMs <= 0) return { kind: 'reading' }
  return { kind: 'counting', n: Math.ceil(leftMs / 1_000) }
}

// d2 B2 · pilot `mini()` axis (P07-A017 :333): EN `.01 · .1 · 1%` (the leading 0 drops, `%` only on the last) · TR
// `%0,01 · %0,1 · %1` (KARAR 52 i). The one percent formatter (iOS `SKSayi.bps`: unsigned, 0–2 digits).
export function axisLabel(yuzde: number, last: boolean, l: MoneyLang): string {
  const full = fmtPercent(yuzde, l, { min: 0, max: 2 })
  if (l !== 'en') return full
  const short = full.startsWith('0.') ? full.slice(1) : full
  return last ? short : short.slice(0, -1)
}

// The visible state of a P07 round (Server `LikiditeGorunurDurum`, generated reader) — and what iOS
// `SKTrainLikiditeGorunurDurumu` refuses on top of the shape: a pair twice in `sira` (the column key would collide) and a
// stage it does not know (the generated reader is tolerant there; a P07 view cannot draw an unknown stage). As in
// iOS, an ABSENT guesses / lock / fill key reads as null (the guess stage; the real server writes `null`, iOS d1 Z3).
const OPTIONAL = ['tahminler', 'kilitMs', 'dolumEnErkenMs'] as const
const STAGES = ['tahmin', 'dolum-bekliyor', 'bitti'] as const
export function readVisible(v: unknown): LikiditeGorunurDurum | null {
  if (v == null || typeof v !== 'object' || Array.isArray(v)) return null
  const o = { ...(v as Record<string, unknown>) }
  for (const k of OPTIONAL) if (!(k in o)) o[k] = null
  const g = readShape(o)
  if (!g || new Set(g.sira).size !== g.sira.length || !(STAGES as readonly unknown[]).includes(g.asama)) return null
  return g
}

// The lesson constants (read, not computed; iOS SKLikiditeKurulumu). One unreadable → null: nothing is invented.
export type Setup = { amount: number; refreshMs: number; lockSec: number }
export function setupOf(c: Readonly<Record<string, { value: unknown } | undefined>>): Setup | null {
  const n = (k: string) => {
    const v = c[k]?.value
    return typeof v === 'number' && Number.isFinite(v) ? v : null
  }
  const amount = n('TUTAR')
  const refreshMs = n('YENILEME_TUR_MS')
  const lockSec = n('KILIT_SN')
  if (amount == null || !(amount > 0) || refreshMs == null || !(refreshMs > 0) || lockSec == null || !(lockSec >= 0)) return null
  return { amount, refreshMs, lockSec }
}

// Before the lock, a player who leaves and comes back finds the guesses in place (P07-PLAN live window C(3)); memory only,
// one round at a time, by round id; deleted on the lock (iOS SKP07TahminHafizasi).
let memory: { round: string; guesses: Record<string, number> } | null = null
export const guessMemory = {
  read: (round: string): Record<string, number> => (memory?.round === round ? { ...memory.guesses } : {}),
  write: (round: string, guesses: Record<string, number>) => void (memory = { round, guesses: { ...guesses } }),
  clear: (round: string) => void (memory?.round === round && (memory = null)),
}

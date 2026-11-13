// TRAIN · P04 `bolge` — the pure presenter, the web twin of iOS `SKBolgeSunum.swift` (Blok 536-i · R3 I3 · Brif 545 ·
// KARAR 143) and the zone state's word/role table (`SKTrainBolgeDurumu.metinAnahtari` · `.rol`). No React, no colour:
// what to show is decided here and pinned to the iOS guards' own tables (sk_train_p04_545_probe · sk_train_bolge_536i_probe);
// the view only draws. NO MATH on the server's numbers (§3.11 · KARAR 61): the band edges, side, state, turns, scored closes,
// distance, best move, countdown are the server's (`gorunurDurum.bolgeler`); the client's only product is the drawing's two
// prices, read from the chart's own scale. The arithmetic here is display: a ratio for a bar, a time on the candle axis.
import type { BolgeGorunurDurum } from '../../../../api/train-sozlesme'

export type Zone = BolgeGorunurDurum['bolgeler'][number]
export const ZONE_STATES = ['wait', 'eval', 'held', 'broken', 'flat', 'expired', 'void'] as const
export type ZoneState = (typeof ZONE_STATES)[number]
export type ZoneRole = 'soluk' | 'amber' | 'veri' | 'zarar'
/** Watched (drawn as a live band): waiting or being scored. */
export const active = (st: string) => st === 'wait' || st === 'eval'

// ── the state's word and role (iOS 536-i D1; VOID = the round's VOID badge role, not the player's error, KARAR 9b) ──────
export const STATE_WORD: Readonly<Record<ZoneState, string>> = {
  wait: 'durum.bekliyor',
  eval: 'p04.durum.eval',
  held: 'p03.tuttu',
  broken: 'p04.durum.broken',
  flat: 'p04.durum.flat',
  expired: 'p04.durum.expired',
  void: 'p04.durum.void',
}
export const STATE_ROLE: Readonly<Record<ZoneState, ZoneRole>> = { wait: 'soluk', eval: 'amber', held: 'veri', broken: 'zarar', flat: 'soluk', expired: 'soluk', void: 'soluk' }
const known = (st: string): st is ZoneState => (ZONE_STATES as readonly string[]).includes(st)
export const stateRole = (st: string): ZoneRole => (known(st) ? STATE_ROLE[st] : 'soluk')

// ── the event (pilot `toast(z)` P04-T013:557-563) and its catalog sound (KARAR 143) ───────────────────────────────────
export type ZoneEvent = 'degdi' | 'tuttu' | 'kirildi' | 'tepkisiz' | 'sinanmadi' | 'void'
export const ZONE_EVENTS: readonly ZoneEvent[] = ['degdi', 'tuttu', 'kirildi', 'tepkisiz', 'sinanmadi', 'void']
export function eventOf(st: string): ZoneEvent | null {
  switch (st) {
    case 'eval':
      return 'degdi'
    case 'held':
      return 'tuttu'
    case 'broken':
      return 'kirildi'
    case 'flat':
      return 'tepkisiz'
    case 'expired':
      return 'sinanmadi'
    case 'void':
      return 'void'
    default:
      return null
  }
}
/** touched tradeOpen·medium (scoring opened) · held win·successPop · broken loss·warning · no reaction / not tested / void
 *  dismiss·light (not the player's error, KARAR 9b). The names are iOS's; the web plays its own catalog sound for each. */
export function soundOf(e: ZoneEvent): { sound: 'tradeOpen' | 'win' | 'loss' | 'dismiss'; haptic: 'medium' | 'successPop' | 'warning' | 'light' } {
  if (e === 'degdi') return { sound: 'tradeOpen', haptic: 'medium' }
  if (e === 'tuttu') return { sound: 'win', haptic: 'successPop' }
  if (e === 'kirildi') return { sound: 'loss', haptic: 'warning' }
  return { sound: 'dismiss', haptic: 'light' }
}

/** One zone in one read — the event diff looks at these only (the server's fields). */
export type Trace = { id: string; roundId: string; st: string; touchT: number | null; resT: number | null; roundEnded: boolean }
export type EventMoment = { zoneId: string; event: ZoneEvent; sounds: boolean }

/** New events against the previous read (KARAR 143 «once»):
 *  · the first read (`old == null`, opening / reopening) → none (an old event never plays);
 *  · a zone absent before → not an event (the lock's sound played at the opening);
 *  · the same state and no new `touchT` / `resT` → none (a second read does not repeat);
 *  · a new state with no event (`wait`) → none.
 *  The read that closes the round leaves the sound to the player's round sound (no double). */
export function newEvents(old: readonly Trace[] | null, next: readonly Trace[]): EventMoment[] {
  if (!old) return []
  const before = new Map<string, Trace>()
  for (const t of old) if (!before.has(t.id)) before.set(t.id, t)
  const out: EventMoment[] = []
  for (const z of next) {
    const o = before.get(z.id)
    if (!o) continue
    const changed = o.st !== z.st || (o.touchT == null && z.touchT != null) || (o.resT == null && z.resT != null)
    const e = eventOf(z.st)
    if (!changed || !e) continue
    out.push({ zoneId: z.id, event: e, sounds: !(z.roundEnded && !o.roundEnded) })
  }
  return out
}
/** One sound per read: the last event that sounds. */
export const toPlay = (events: readonly EventMoment[]): ZoneEvent | null => [...events].reverse().find((e) => e.sounds)?.event ?? null
/** The toast carries the read's last event (shown even when silent — the round sound is its own layer). */
export const toastEvent = (events: readonly EventMoment[]): EventMoment | null => events.at(-1) ?? null

/** Pilot `.toast` 4500 ms (P04-T013:565) · `.zr.vurus` 1.2 s × 2 (P04-T013:30). */
export const TOAST_S = 4.5
export const PULSE_S = 1.2
export const PULSE_N = 2
export type PulseMode = 'twoPulses' | 'oneChange'
/** Motion on → two pulses (pilot); the player's reduced motion → one colour change (no travel, short). */
export const pulseMode = (motionOn: boolean, reduceMotion: boolean): PulseMode => (motionOn && !reduceMotion ? 'twoPulses' : 'oneChange')
/** The two pulses' amber share (0…1) — pilot `@keyframes vurus{0%{amber}100%{line}}` `1.2s ease-out 2`: each pulse eases
 *  from amber to the line. Past the end → null (the edge returns to the line colour). */
export function pulseAmber(elapsed: number): number | null {
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= PULSE_S * PULSE_N) return null
  const p = (elapsed % PULSE_S) / PULSE_S
  return (1 - p) * (1 - p)
}

// ── the band (pilot `plot` P04-T013:480-500) ─────────────────────────────────────────────────────────────────────────
export type BandRole = 'destek' | 'direnc' | 'soluk' | 'taslak'
export type ZoneBand = { id: string; top: number; bottom: number; role: BandRole; fill: number; dashed: boolean }
export const FILL_WATCHED = 0.16
export const FILL_ENDED = 0.1
export const FILL_DRAFT = 0.22
export const DRAFT_DASH: readonly number[] = [4, 3]

/** A watched zone (`wait` / `eval`) in its side's colour .16; an ended / void zone muted .10 — only when its result falls in
 *  the chart's window (pilot `z.resT >= kl[0].t`, :455). No window start (no candles) → no ended band. */
export function bands(zones: readonly Zone[], windowStartMs: number | null): ZoneBand[] {
  return zones.flatMap((z): ZoneBand[] => {
    const top = Math.max(z.y0, z.y1)
    const bottom = Math.min(z.y0, z.y1)
    if (active(String(z.st))) return [{ id: z.id, top, bottom, role: z.side === 'S' ? ('destek' as const) : ('direnc' as const), fill: FILL_WATCHED, dashed: false }]
    if (windowStartMs == null || z.resT == null || z.resT < windowStartMs) return []
    return [{ id: z.id, top, bottom, role: 'soluk' as const, fill: FILL_ENDED, dashed: false }]
  })
}

/** The touch point's candle: `touchT` (ms) sits on its candle's open (UTC s). Outside the window (pilot `z.touchT>=t0`) or no
 *  interval → null. */
export function touchCandle(touchTMs: number, intervalSec: number | null, windowStartMs: number | null): number | null {
  if (intervalSec == null || intervalSec <= 0 || windowStartMs == null || !Number.isFinite(touchTMs) || touchTMs < windowStartMs) return null
  return Math.floor(touchTMs / 1000 / intervalSec) * intervalSec
}
/** The chart's first candle open (ms) — the window = candle count × interval, back from now (display, not money). */
export function windowStartMs(nowMs: number, intervalSec: number | null, candles: number): number | null {
  if (intervalSec == null || intervalSec <= 0 || candles <= 0) return null
  return (Math.floor(nowMs / (intervalSec * 1000)) - (candles - 1)) * intervalSec * 1000
}
/** The draft band's side — the SAME rule as Server `bolgeYargisi` (`bolge.ts:300`): the band's middle below the live price →
 *  SUPPORT, else RESISTANCE. Measured in the chart (y grows down): the live price is the server's last fresh price
 *  (`gorunurDurum.canli`) → y. None → no label (the lock price and the clip are the server's → the label carries «?»). */
export function draftSideY(start: number, end: number, liveY: number | null): 'S' | 'R' | null {
  if (liveY == null || !Number.isFinite(liveY) || !Number.isFinite(start) || !Number.isFinite(end)) return null
  return (start + end) / 2 > liveY ? 'S' : 'R'
}

// ── the closeness bars (KARAR 143; the scale constants are the lesson's FAR · AWAY) ──────────────────────────────────
/** A waiting zone: `1 − uzaklik.atr / FAR` (pilot `r=1-g/(FAR*atr)`, :601). The ratio is the server's ATR number. */
export function closeness(distanceAtr: number | null, far: number | null): number | null {
  if (distanceAtr == null || far == null || !Number.isFinite(distanceAtr) || far <= 0) return null
  return Math.min(1, Math.max(0, 1 - distanceAtr / far))
}
/** A zone being scored: `bestAtr / AWAY` (pilot `prog=best/(AWAY*atr)`, :605) — amber. */
export function moveAway(bestAtr: number | null, away: number | null): number | null {
  if (bestAtr == null || away == null || !Number.isFinite(bestAtr) || away <= 0) return null
  return Math.min(1, Math.max(0, bestAtr / away))
}

// ── K3 focus (pilot `focusZone` :583-587) ────────────────────────────────────────────────────────────────────────────
/** Being scored (the last touched) → the last tested (held / broken / no reaction) → among the waiting the one with the
 *  smallest server ATR distance. VOID and NOT TESTED are not tested (Server `sinandiMi`). */
export function focus(zones: readonly Zone[]): Zone | null {
  const maxBy = (xs: readonly Zone[], k: (z: Zone) => number) => xs.reduce<Zone | null>((m, z) => (m == null || k(z) > k(m) ? z : m), null)
  const e = maxBy(zones.filter((z) => z.st === 'eval'), (z) => z.touchT ?? 0)
  if (e) return e
  const d = maxBy(zones.filter((z) => z.st === 'held' || z.st === 'broken' || z.st === 'flat'), (z) => z.resT ?? 0)
  if (d) return d
  return zones.filter((z) => z.st === 'wait' && z.uzaklik != null).reduce<Zone | null>((m, z) => (m == null || (z.uzaklik?.atr ?? Infinity) < (m.uzaklik?.atr ?? Infinity) ? z : m), null)
}

// ── the OFFLINE drawing lock (pilot `gOrtu` :528-531) ───────────────────────────────────────────────────────────────
/** Drawing locked: no fresh server price (`canli == null`) or the chart OFFLINE. Never swallowed silently — the veil and one
 *  line are drawn, and a touch builds no request. */
export const drawLocked = (liveFresh: boolean, chartOffline: boolean) => !liveFresh || chartOffline

/** Pilot `zname`: the side + the zone's place in the campaign (R2) — the server's two fields side by side. */
export const zoneName = (z: Pick<Zone, 'side' | 'n'>) => `${String(z.side)}${z.n}`
/** A tap or a drag (px on the drawing surface, not a price). */
export const TAP_PX = 6

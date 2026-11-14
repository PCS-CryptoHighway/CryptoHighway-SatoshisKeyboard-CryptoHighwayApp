// X165 web (KARAR 153 K3 · iOS `PnlYas.hal` + `SKPnlYasiKatmani`): a position's PnL is only as fresh as the price it was
// marked with. The web card marks with the feed's last tick (§4.6, display only), so the price's moment is the tick's own
// `ts` — the same «asOf» iOS reads from the Server's `pnlUpdate`. One threshold, the terminal's (Server `TAZE_MS`, iOS
// `SKTerminalTazelik.tazeMs`): older than 5 s → the value fades to 0.6 (OFFLINE's precedent) and a line under it says
// «last seen · N s» (`terminal:sonGorulenKisa`, the Server-copied word iOS uses). No moment → nothing changes.

export const PNL_FRESH_MS = 5_000
export const PNL_FADED_OPACITY = 0.6

export type PnlAge = { kind: 'none' } | { kind: 'fresh' } | { kind: 'faded'; seconds: number }

export function pnlAge(asOfMs: number | null | undefined, nowMs: number): PnlAge {
  if (asOfMs == null || !Number.isFinite(asOfMs) || !Number.isFinite(nowMs)) return { kind: 'none' }
  const ageMs = Math.round(nowMs - asOfMs)
  if (!(ageMs > PNL_FRESH_MS)) return { kind: 'fresh' }
  return { kind: 'faded', seconds: Math.floor(ageMs / 1000) }
}

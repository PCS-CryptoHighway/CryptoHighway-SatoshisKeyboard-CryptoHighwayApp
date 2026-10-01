// BTC Fall v2 score submission (W8): the run starts on the game server's seed and power stock, and at the end the
// event ledger goes to the server, which checks that it could have happened and counts the score itself
// (Server photon/mergefall/v2.denetim.ts, M4 note 4.4). The game loop is untouched: this file only asks for the
// run and turns the engine's ledger into the server's wire format. Without a session nothing is asked and the run
// stays on this device, as before.

import { postBtcFallFinish, postBtcFallStart, type BtcFallFinish, type BtcFallStart, type BtcFallWireEvent } from '../../api/m4'
import { getSession } from '../../api/session'
import { answer, type M4Answer } from '../../store/sunucu/m4'
import type { Ledger } from './ledger'
import { MAX_TIER, dumpTiers, spawnTier, type Layout } from './rules'

// A server run for a signed-in player; null without a session (nothing is asked).
export async function startServerRun(): Promise<M4Answer<BtcFallStart> | null> {
  if (!getSession()) return null
  return answer(await postBtcFallStart())
}

// The engine's ledger in the server's format (v2.denetim.ts):
//   drop  {i, x, t}        → ['d', i, tier, x 0…1, t]   tier = spawnTier(seed, i); x across the box, recorded only
//   merge {tier (born), t} → ['m', tier − 1, t]          the server names the tier that merged, not the one born
//   TOKEN_BURN / PUMP_IT   → ['p', id, t, tier]
//   P2P_SWAP               → ['p', id, t]
//   DUST_SWEEP             → ['p', id, t, tier, n]       n = every coin of the lowest tier; the top tier sweeps 0;
//                            an empty box → ['p', id, t]
// Times are whole milliseconds, floored (the server's rule: floors keep every gap at least as long).
export function toWire(ledger: Ledger, layout: Pick<Layout, 'wallInnerX'>): BtcFallWireEvent[] {
  const counts = new Array<number>(MAX_TIER + 2).fill(0)
  for (const tier of dumpTiers(ledger.seed)) counts[tier]!++
  const out: BtcFallWireEvent[] = []
  const half = layout.wallInnerX
  for (const e of ledger.events) {
    const t = Math.max(0, Math.floor(e.t))
    if (e.type === 'drop') {
      const tier = spawnTier(ledger.seed, e.i)
      counts[tier]!++
      const x = Math.min(1, Math.max(0, (e.x + half) / (2 * half)))
      out.push(['d', e.i, tier, Math.round(x * 1000) / 1000, t])
      continue
    }
    if (e.type === 'merge') {
      counts[e.tier - 1]! -= 2
      counts[e.tier]!++
      out.push(['m', e.tier - 1, t])
      continue
    }
    if (e.id === 'TOKEN_BURN' || e.id === 'PUMP_IT') {
      const tier = e.targets[0]!
      counts[tier]!--
      if (e.id === 'PUMP_IT') counts[tier + 1]!++
      out.push(['p', e.id, t, tier])
    } else if (e.id === 'P2P_SWAP') {
      out.push(['p', e.id, t])
    } else if (e.targets.length > 0) {
      const tier = e.targets[0]!
      counts[tier]! -= e.targets.length
      out.push(['p', e.id, t, tier, e.targets.length])
    } else {
      // Nothing swept: only top-tier coins on the board (they do not sweep), or an empty box.
      out.push(counts.some((n) => n > 0) ? ['p', e.id, t, MAX_TIER, 0] : ['p', e.id, t])
    }
  }
  return out
}

export async function submitRun(runId: string, ledger: Ledger, layout: Pick<Layout, 'wallInnerX'>): Promise<M4Answer<BtcFallFinish>> {
  return answer(await postBtcFallFinish(runId, toWire(ledger, layout)))
}

// The move ledger a run produces and the consistency check the server will run on it
// (M4 note 4.4). Physics is not deterministic across devices, so board positions are not
// checked; what is checked is that the ledger could have happened: every merge had two coins,
// every power had stock and a target, timings are human, and the score is the server's sum.
// This client copy exists so the web can show "ledger holds" before anything is sent and so
// the server port (photon/mergefall/v2) has a one-to-one reference with vectors.

import { MAX_TIER, TIMING, dumpTiers, spawnTier, tierPoints, type PowerId } from './rules'

export const RULES_VERSION = 'SK_2' as const

export type DropEvent = { type: 'drop'; i: number; x: number; t: number }
export type MergeEvent = { type: 'merge'; tier: number; t: number }
// `targets` are the tiers of the coins the power touched, one per coin.
export type PowerEvent = { type: 'power'; id: PowerId; targets: number[]; t: number }
export type LedgerEvent = DropEvent | MergeEvent | PowerEvent

export type Ledger = {
  rulesVersion: typeof RULES_VERSION
  seed: string
  startedAt: number
  finishedAt: number | null
  events: LedgerEvent[]
}

export type LedgerVerdict =
  | { ok: true; score: number; counts: number[]; drops: number; merges: number }
  | { ok: false; reason: string; at: number; score: number; counts: number[]; drops: number; merges: number }

export type VerifyOptions = {
  // Power stock the account had when the run started; missing id = 0.
  stock?: Partial<Record<PowerId, number>>
  // Wall-clock length of the run as the server saw it (finish - start), in ms.
  wallMs?: number
}

const DROP_GAP_MS = TIMING.nextItemS * 1000 * 0.9
const DROP_RATE_MS = 580
const POWER_COOLDOWN_MS = TIMING.powerCooldownS * 1000

export function emptyLedger(seed: string, startedAt: number): Ledger {
  return { rulesVersion: RULES_VERSION, seed, startedAt, finishedAt: null, events: [] }
}

export function verifyLedger(ledger: Ledger, opts: VerifyOptions = {}): LedgerVerdict {
  const counts = new Array<number>(MAX_TIER + 2).fill(0)
  for (const tier of dumpTiers(ledger.seed)) counts[tier]++
  const stock: Record<string, number> = { ...(opts.stock ?? {}) }
  let score = 0
  let drops = 0
  let merges = 0
  let lastT = -Infinity
  let lastDropT = -Infinity
  let lastPowerT = -Infinity
  const fail = (reason: string, at: number): LedgerVerdict => ({ ok: false, reason, at, score, counts, drops, merges })

  if (ledger.rulesVersion !== RULES_VERSION) return fail('rulesVersion', -1)

  for (let k = 0; k < ledger.events.length; k++) {
    const e = ledger.events[k]!
    if (!Number.isFinite(e.t) || e.t < 0) return fail('time', k)
    if (e.t < lastT) return fail('time-order', k)
    lastT = e.t

    if (e.type === 'drop') {
      if (e.i !== drops) return fail('drop-index', k)
      if (e.t - lastDropT < DROP_GAP_MS) return fail('drop-gap', k)
      lastDropT = e.t
      drops++
      counts[spawnTier(ledger.seed, e.i)]++
      continue
    }

    if (e.type === 'merge') {
      const from = e.tier - 1
      if (e.tier < 2 || e.tier > MAX_TIER) return fail('merge-tier', k)
      if (counts[from]! < 2) return fail('merge-count', k)
      counts[from]! -= 2
      counts[e.tier]!++
      score += tierPoints(e.tier)
      merges++
      continue
    }

    // power
    if (e.t - lastPowerT < POWER_COOLDOWN_MS) return fail('power-cooldown', k)
    if ((stock[e.id] ?? 0) < 1) return fail('power-stock', k)
    stock[e.id] = (stock[e.id] ?? 0) - 1
    lastPowerT = e.t
    const targets = e.targets
    const present = (tier: number, need: number) => tier >= 1 && tier <= MAX_TIER && counts[tier]! >= need
    switch (e.id) {
      case 'TOKEN_BURN': {
        const tier = targets[0]
        if (targets.length !== 1 || tier === undefined || tier >= MAX_TIER || !present(tier, 1)) return fail('power-target', k)
        counts[tier]!--
        score += tierPoints(tier + 1)
        break
      }
      case 'PUMP_IT': {
        const tier = targets[0]
        if (targets.length !== 1 || tier === undefined || tier >= MAX_TIER || !present(tier, 1)) return fail('power-target', k)
        counts[tier]!--
        counts[tier + 1]!++
        score += tierPoints(tier + 1)
        break
      }
      case 'P2P_SWAP': {
        const [a, b] = targets
        if (targets.length !== 2 || a === undefined || b === undefined) return fail('power-target', k)
        if (a >= MAX_TIER || b >= MAX_TIER) return fail('power-target', k)
        if (a === b ? !present(a, 2) : !present(a, 1) || !present(b, 1)) return fail('power-target', k)
        break
      }
      case 'DUST_SWEEP': {
        let lowest = 0
        for (let tier = 1; tier <= MAX_TIER; tier++) {
          if (counts[tier]! > 0) {
            lowest = tier
            break
          }
        }
        if (lowest === 0 || lowest >= MAX_TIER) return fail('power-target', k)
        if (targets.length !== counts[lowest] || targets.some((t) => t !== lowest)) return fail('power-target', k)
        score += targets.length * tierPoints(lowest + 1)
        counts[lowest] = 0
        break
      }
      default:
        return fail('power-id', k)
    }
  }

  if (opts.wallMs !== undefined) {
    if (lastT > opts.wallMs + 2000) return fail('duration', ledger.events.length - 1)
    if (drops > opts.wallMs / DROP_RATE_MS + 1) return fail('drop-rate', ledger.events.length - 1)
  }

  return { ok: true, score, counts, drops, merges }
}

export function ledgerScore(ledger: Ledger): number {
  return verifyLedger(ledger).score
}

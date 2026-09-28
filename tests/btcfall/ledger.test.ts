import { describe, expect, it } from 'vitest'
import { emptyLedger, verifyLedger, type Ledger, type LedgerEvent } from '../../src/games/btcfall/ledger'
import { dumpTiers, spawnTier, tierPoints } from '../../src/games/btcfall/rules'
import vectors from './vektorler.json'

const SEED = 'ledger-1'

function ledgerWith(events: LedgerEvent[], seed = SEED): Ledger {
  return { ...emptyLedger(seed, 0), events }
}

// A tier the opening dump holds at least twice, so a merge of it is legal from the start.
function twiceInDump(seed: string): number {
  const counts = new Map<number, number>()
  for (const t of dumpTiers(seed)) counts.set(t, (counts.get(t) ?? 0) + 1)
  return [...counts.entries()].find(([, n]) => n >= 2)![0]
}

describe('btcfall ledger consistency check (M4 note 4.4)', () => {
  it('accepts a clean ledger and sums the score itself', () => {
    const tier = twiceInDump(SEED)
    const v = verifyLedger(ledgerWith([{ type: 'drop', i: 0, x: 0, t: 1000 }, { type: 'merge', tier: tier + 1, t: 1500 }, { type: 'drop', i: 1, x: 0.5, t: 2000 }]))
    expect(v.ok).toBe(true)
    expect(v.score).toBe(tierPoints(tier + 1))
    expect(v.drops).toBe(2)
    expect(v.merges).toBe(1)
  })

  it('rejects a merge of a tier the board did not have twice', () => {
    const v = verifyLedger(ledgerWith([{ type: 'merge', tier: 9, t: 100 }]))
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('merge-count')
  })

  it('rejects drops out of index order and drops faster than the 0.65 s dropper', () => {
    const bad = verifyLedger(ledgerWith([{ type: 'drop', i: 1, x: 0, t: 100 }]))
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.reason).toBe('drop-index')
    const fast = verifyLedger(ledgerWith([{ type: 'drop', i: 0, x: 0, t: 100 }, { type: 'drop', i: 1, x: 0, t: 500 }]))
    expect(fast.ok).toBe(false)
    if (!fast.ok) expect(fast.reason).toBe('drop-gap')
    const ok = verifyLedger(ledgerWith([{ type: 'drop', i: 0, x: 0, t: 100 }, { type: 'drop', i: 1, x: 0, t: 100 + 585 }]))
    expect(ok.ok).toBe(true)
  })

  it('rejects time going backwards', () => {
    const v = verifyLedger(ledgerWith([{ type: 'drop', i: 0, x: 0, t: 1000 }, { type: 'drop', i: 1, x: 0, t: 900 }]))
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('time-order')
  })

  it('needs stock and the 5 s cooldown for powers', () => {
    const tier = dumpTiers(SEED)[0]!
    const noStock = verifyLedger(ledgerWith([{ type: 'power', id: 'TOKEN_BURN', targets: [tier], t: 100 }]))
    expect(noStock.ok).toBe(false)
    if (!noStock.ok) expect(noStock.reason).toBe('power-stock')
    const withStock = verifyLedger(ledgerWith([{ type: 'power', id: 'TOKEN_BURN', targets: [tier], t: 100 }]), { stock: { TOKEN_BURN: 1 } })
    expect(withStock.ok).toBe(true)
    expect(withStock.score).toBe(tierPoints(tier + 1))
    const twice = verifyLedger(
      ledgerWith([
        { type: 'power', id: 'TOKEN_BURN', targets: [tier], t: 100 },
        { type: 'power', id: 'TOKEN_BURN', targets: [tier], t: 3000 },
      ]),
      { stock: { TOKEN_BURN: 2 } },
    )
    expect(twice.ok).toBe(false)
    if (!twice.ok) expect(twice.reason).toBe('power-cooldown')
  })

  it('moves one coin up a tier on PUMP_IT and clears the lowest tier on DUST_SWEEP', () => {
    const dump = dumpTiers(SEED)
    const lowest = Math.min(...dump)
    const lowestCount = dump.filter((t) => t === lowest).length
    const pump = verifyLedger(ledgerWith([{ type: 'power', id: 'PUMP_IT', targets: [lowest], t: 100 }]), { stock: { PUMP_IT: 1 } })
    expect(pump.ok).toBe(true)
    expect(pump.counts[lowest]).toBe(lowestCount - 1)
    expect(pump.counts[lowest + 1]).toBe(dump.filter((t) => t === lowest + 1).length + 1)
    const sweep = verifyLedger(ledgerWith([{ type: 'power', id: 'DUST_SWEEP', targets: new Array(lowestCount).fill(lowest), t: 100 }]), { stock: { DUST_SWEEP: 1 } })
    expect(sweep.ok).toBe(true)
    expect(sweep.counts[lowest]).toBe(0)
    expect(sweep.score).toBe(lowestCount * tierPoints(lowest + 1))
    const partial = verifyLedger(ledgerWith([{ type: 'power', id: 'DUST_SWEEP', targets: [lowest], t: 100 }]), { stock: { DUST_SWEEP: 1 } })
    expect(partial.ok).toBe(lowestCount === 1)
  })

  it('bounds the run by the wall clock the server saw', () => {
    const long = verifyLedger(ledgerWith([{ type: 'drop', i: 0, x: 0, t: 10_000 }]), { wallMs: 5000 })
    expect(long.ok).toBe(false)
    if (!long.ok) expect(long.reason).toBe('duration')
  })

  it('reproduces the pinned ledger vectors', () => {
    for (const v of vectors.ledger) {
      const verdict = verifyLedger({ ...emptyLedger(v.seed, 0), events: v.events as LedgerEvent[] }, v.opts ?? {})
      expect(verdict.ok, v.name).toBe(v.ok)
      expect(verdict.score, v.name).toBe(v.score)
      if (!verdict.ok) expect(verdict.reason, v.name).toBe(v.reason)
    }
    // The drop tiers those vectors rely on come from the same seeded function.
    expect(spawnTier(vectors.ledger[0]!.seed, 0)).toBe(vectors.ledger[0]!.firstDropTier)
  })
})

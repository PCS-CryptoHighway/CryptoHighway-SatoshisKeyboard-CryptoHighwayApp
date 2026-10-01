import { describe, expect, it } from 'vitest'
import { BtcFallEngine, type EngineEvent } from '../../src/games/btcfall/engine'
import { verifyLedger } from '../../src/games/btcfall/ledger'
import { makeBody } from '../../src/games/btcfall/physics'
import { PHYSICS, TIMING, dumpPlacement, dumpTiers, layoutFor, spawnTier, tierMass, tierRadius } from '../../src/games/btcfall/rules'

const L = layoutFor(393 / 852)
const STEPS_PER_S = Math.round(1 / PHYSICS.fixedStep)
// A seed whose 12 opening coins are all still apart 12 steps in (no two equal tiers spawn touching), so the box
// holds exactly the seeded opening. Changed from 'engine-1' when the seeds became the server's (W8: `:btc-fall:opening`).
const OPENING_SEED = 'engine-1-14'

function engineFor(seed: string, stock?: ConstructorParameters<typeof BtcFallEngine>[3]) {
  const e = new BtcFallEngine(seed, L, 1_700_000_000_000, stock)
  e.start()
  return e
}

function steps(e: BtcFallEngine, n: number, sink?: EngineEvent[]) {
  for (let i = 0; i < n; i++) {
    e.step()
    if (sink) sink.push(...e.drain())
  }
}

// Plays like a thumb: aim at x, let go, wait for the next coin, repeat.
function play(e: BtcFallEngine, seconds: number, xs: number[], sink?: EngineEvent[]) {
  let k = 0
  for (let s = 0; s < seconds * STEPS_PER_S; s++) {
    if (e.phase === 'live' && e.heldCoin && s % Math.round(0.7 * STEPS_PER_S) === 0) {
      e.pointerAt(xs[k++ % xs.length]!)
      e.pointerUp()
    }
    e.step()
    if (sink) sink.push(...e.drain())
  }
}

describe('btcfall engine', () => {
  it('opens with 12 seeded coins in the box and the first seeded coin in the dropper', () => {
    const e = engineFor(OPENING_SEED)
    steps(e, 12)
    const dropped = e.bodies.filter((b) => !b.held)
    expect(dropped.map((b) => b.tier)).toEqual(dumpTiers(OPENING_SEED))
    expect(e.heldCoin?.tier).toBe(spawnTier(OPENING_SEED, 0))
    expect(e.snapshot().nextTier).toBe(spawnTier(OPENING_SEED, 1))
    // Coins land inside the padded Area bounds, then physics spreads them within the walls.
    for (let j = 0; j < 12; j++) {
      const p = dumpPlacement(OPENING_SEED, j, L)
      expect(p.x).toBeGreaterThanOrEqual(L.areaMinX)
      expect(p.x).toBeLessThanOrEqual(L.areaMaxX)
      expect(p.y).toBeGreaterThanOrEqual(L.areaMinY)
      expect(p.y).toBeLessThanOrEqual(L.areaMaxY)
    }
    for (const b of dropped) expect(Math.abs(b.x)).toBeLessThan(L.wallInnerX)
  })

  it('drops on release, logs the drop, and serves the next coin 0.65 s later', () => {
    const e = engineFor('engine-2')
    steps(e, 12)
    e.pointerAt(0.4)
    expect(e.heldCoin?.x).toBeCloseTo(0.4)
    e.pointerUp()
    expect(e.heldCoin).toBeNull()
    expect(e.ledger.events.filter((ev) => ev.type === 'drop')).toEqual([{ type: 'drop', i: 0, x: 0.4, t: expect.any(Number) }])
    steps(e, Math.round(TIMING.nextItemS * STEPS_PER_S) - 1)
    expect(e.heldCoin).toBeNull()
    steps(e, 1)
    expect(e.heldCoin?.tier).toBe(spawnTier('engine-2', 1))
  })

  it('clamps the held coin between the dropper points minus its radius', () => {
    const e = engineFor('engine-3')
    steps(e, 12)
    const r = tierRadius(e.heldCoin!.tier)
    e.pointerAt(99)
    expect(e.heldCoin!.x).toBeCloseTo(L.spawnPointX - r)
    e.pointerAt(-99)
    expect(e.heldCoin!.x).toBeCloseTo(-L.spawnPointX + r)
  })

  it('merges touching coins of one tier into the next, scores it, and keeps a ledger that holds', () => {
    const e = engineFor('engine-4')
    const sink: EngineEvent[] = []
    play(e, 25, [0, -0.6, 0.6, -1.2, 1.2, 0.3, -0.3], sink)
    const merges = sink.filter((ev) => ev.type === 'merge')
    expect(merges.length).toBeGreaterThan(0)
    expect(e.merges).toBe(merges.length)
    expect(e.ledger.events.filter((ev) => ev.type === 'merge')).toHaveLength(merges.length)
    const v = verifyLedger(e.ledger)
    expect(v.ok).toBe(true)
    expect(v.score).toBe(e.score)
    expect(e.score).toBeGreaterThan(0)
    // Every coin on the board is accounted for by the ledger's counts.
    const onBoard = e.bodies.filter((b) => !b.held && !b.merging).map((b) => b.tier)
    for (let tier = 1; tier <= 9; tier++) expect(onBoard.filter((t) => t === tier).length, `tier ${tier}`).toBe(v.counts[tier])
  })

  it('ends the run when the box stays full past the line, and the ledger still holds', () => {
    const e = engineFor('engine-5')
    const sink: EngineEvent[] = []
    play(e, 120, [0], sink)
    expect(e.phase).toBe('over')
    const over = sink.find((ev) => ev.type === 'over')
    expect(over).toBeDefined()
    expect(e.ledger.finishedAt).not.toBeNull()
    expect(e.heldCoin).toBeNull()
    expect(verifyLedger(e.ledger, { wallMs: e.timeS * 1000 }).ok).toBe(true)
  })

  it('ends the run at once when a dropped coin spills below the floor', () => {
    const e = engineFor('engine-6')
    steps(e, 12)
    const spill = makeBody(2, tierRadius(2), tierMass(2), L.wallOuterX + 1, 0)
    e.bodies.push(Object.assign(spill, { anim: null, soundAt: -Infinity }))
    const sink: EngineEvent[] = []
    steps(e, 3 * STEPS_PER_S, sink)
    expect(e.phase).toBe('over')
    expect(sink.find((ev) => ev.type === 'over')).toEqual({ type: 'over', reason: 'out' })
  })

  it('runs the four powers only with stock and cooldown, logging each in the ledger', () => {
    const e = engineFor('engine-7', { DUST_SWEEP: 1, TOKEN_BURN: 1, PUMP_IT: 1, P2P_SWAP: 1 })
    steps(e, 4 * STEPS_PER_S)
    const lowest = Math.min(...e.bodies.filter((b) => !b.held).map((b) => b.tier))
    const lowestCount = e.bodies.filter((b) => !b.held && b.tier === lowest).length
    expect(e.selectPower('DUST_SWEEP')).toBe(true)
    expect(e.bodies.filter((b) => !b.held && b.tier === lowest)).toHaveLength(0)
    expect(e.powerStock.DUST_SWEEP).toBe(0)
    expect(e.selectPower('DUST_SWEEP')).toBe(false)
    expect(e.selectPower('TOKEN_BURN')).toBe(false)
    steps(e, Math.round(TIMING.powerCooldownS * STEPS_PER_S) + 1)
    expect(e.selectPower('TOKEN_BURN')).toBe(true)
    expect(e.snapshot().selecting).toBe('TOKEN_BURN')
    const target = e.bodies.find((b) => !b.held && !b.merging && b.tier < 9)!
    expect(e.selectAt(target.x, target.y)).toBe(true)
    expect(e.bodies.includes(target)).toBe(false)
    steps(e, Math.round(TIMING.powerCooldownS * STEPS_PER_S) + 1)
    expect(e.selectPower('PUMP_IT')).toBe(true)
    const pumpTarget = e.bodies.find((b) => !b.held && !b.merging && b.tier < 9)!
    const before = e.bodies.filter((b) => b.tier === pumpTarget.tier + 1).length
    e.selectAt(pumpTarget.x, pumpTarget.y)
    expect(e.bodies.filter((b) => b.tier === pumpTarget.tier + 1)).toHaveLength(before + 1)
    const powers = e.ledger.events.filter((ev) => ev.type === 'power')
    expect(powers.map((p) => p.type === 'power' && p.id)).toEqual(['DUST_SWEEP', 'TOKEN_BURN', 'PUMP_IT'])
    expect(powers[0]!.type === 'power' && powers[0]!.targets).toEqual(new Array(lowestCount).fill(lowest))
    const v = verifyLedger(e.ledger, { stock: { DUST_SWEEP: 1, TOKEN_BURN: 1, PUMP_IT: 1, P2P_SWAP: 1 } })
    expect(v.ok).toBe(true)
    expect(v.score).toBe(e.score)
  })

  it('pauses the dropper while a power waits for its target', () => {
    const e = engineFor('engine-8', { TOKEN_BURN: 1 })
    steps(e, 12)
    e.selectPower('TOKEN_BURN')
    e.pointerAt(0)
    e.pointerUp()
    expect(e.heldCoin).not.toBeNull()
    e.cancelPower()
    steps(e, Math.round(TIMING.powerResumeS * STEPS_PER_S) + 1)
    e.pointerAt(0)
    e.pointerUp()
    expect(e.heldCoin).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { DROP_WEIGHTS, DUMP_WEIGHTS, MAX_TIER, TIERS, containerScaleX, dumpTier, dumpTiers, layoutFor, spawnTier, tierMass, tierPoints, tierRadius } from '../../src/games/btcfall/rules'
import vectors from './vektorler.json'

const PHONE = 393 / 852

describe('btcfall rules (Unity values)', () => {
  it('has nine tiers in the Unity order with ascending collider radius and mass 2 x scale', () => {
    expect(TIERS.map((t) => t.logo)).toEqual(['pepe', 'doge', 'usdt', 'xrp', 'neo', 'sol', 'eth', 'btc', 'pix'])
    expect(TIERS.map((t) => t.scale)).toEqual([0.6, 0.8, 0.95, 1.15, 1.45, 1.8, 2.2, 2.6, 3.1])
    for (let i = 1; i < TIERS.length; i++) expect(tierRadius(i + 1)).toBeGreaterThan(tierRadius(i))
    expect(tierRadius(9)).toBeCloseTo(1.55)
    expect(tierMass(1)).toBeCloseTo(1.2)
    expect(MAX_TIER).toBe(9)
  })

  it('scores the born tier like mergefall.config.ts (2, 4, ... 256)', () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9].map(tierPoints)).toEqual([2, 4, 8, 16, 32, 64, 128, 256])
    expect(tierPoints(1)).toBe(0)
    expect(tierPoints(10)).toBe(512)
  })

  it('fits the container to the screen like HorizontalScreenScaler', () => {
    // FOV 60 at distance 10: frustum height 11.547; width x aspect, minus 0.5 padding, over 6.
    expect(containerScaleX(PHONE)).toBeCloseTo((11.547 * PHONE - 0.5) / 6, 3)
    const L = layoutFor(PHONE)
    expect(L.wallInnerX).toBeCloseTo((3.8 - 0.25) * 0.65 * L.scaleX, 5)
    expect(L.floorTop).toBeCloseTo(-5.1 * 0.7 - 0.3 + 0.175, 5)
    expect(L.sensorY).toBeCloseTo(4.35 * 0.7 - 0.3, 5)
    expect(L.spawnY).toBeCloseTo(5.35 * 0.7 - 0.3, 5)
    expect(L.outTop).toBe(-4.5)
    // The biggest coin fits between the walls on the phone the original shipped on.
    expect(2 * L.wallInnerX).toBeGreaterThan(2 * tierRadius(9))
  })

  it('draws droppable tiers 5/3/2 and opening tiers 4/3/2/1 from the seed', () => {
    const n = 20000
    const drop = [0, 0, 0, 0, 0]
    const dump = [0, 0, 0, 0, 0]
    for (let i = 0; i < n; i++) {
      drop[spawnTier('dist', i)]!++
      dump[dumpTier('dist', i)]!++
    }
    const dropTotal = DROP_WEIGHTS.reduce((s, [, w]) => s + w, 0)
    for (const [tier, w] of DROP_WEIGHTS) expect(drop[tier]! / n).toBeCloseTo(w / dropTotal, 1)
    expect(drop[4]).toBe(0)
    const dumpTotal = DUMP_WEIGHTS.reduce((s, [, w]) => s + w, 0)
    for (const [tier, w] of DUMP_WEIGHTS) expect(dump[tier]! / n).toBeCloseTo(w / dumpTotal, 1)
    expect(dumpTiers('x')).toHaveLength(12)
  })

  it('is deterministic per seed and differs across seeds', () => {
    const a = Array.from({ length: 30 }, (_, i) => spawnTier('seed-a', i))
    expect(Array.from({ length: 30 }, (_, i) => spawnTier('seed-a', i))).toEqual(a)
    expect(Array.from({ length: 30 }, (_, i) => spawnTier('seed-b', i))).not.toEqual(a)
  })

  // Pinned vectors: the server port (photon/mergefall v2, M4 note 4.4) must reproduce these.
  it('matches the pinned spawn vectors', () => {
    for (const v of vectors.spawn) {
      expect(Array.from({ length: v.drops.length }, (_, i) => spawnTier(v.seed, i))).toEqual(v.drops)
      expect(dumpTiers(v.seed)).toEqual(v.dump)
    }
  })
})

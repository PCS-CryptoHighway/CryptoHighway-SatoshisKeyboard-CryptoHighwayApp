import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BtcFallEngine } from '../../src/games/btcfall/engine'
import { toWire } from '../../src/games/btcfall/gonderim'
import { emptyLedger, type LedgerEvent } from '../../src/games/btcfall/ledger'
import { PHYSICS, dumpTier, dumpTiers, layoutFor, spawnTier } from '../../src/games/btcfall/rules'
import { dropTier, openingTier } from '../fixtures/server/btc-fall.rules'
import { btcFallDenetle } from '../fixtures/server/btc-fall-v2.denetim'

// W8 · a web BTC Fall run is counted by the game server. The server's check and rules below are the server's own
// files at the contract commit (import lines pointed at the copies here); the first tests prove that.

const SHA = '24b2d3c7'
const SERVER = join(import.meta.dirname, '..', '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))
const FIXTURES = join(import.meta.dirname, '..', 'fixtures', 'server')
const serverFile = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8' })

describe.skipIf(!serverAvailable)(`the fixtures are the server's files at ${SHA}`, () => {
  it('btc-fall.rules.ts and v2.denetim.ts differ only in their import paths', () => {
    expect(readFileSync(join(FIXTURES, 'btc-fall.rules.ts'), 'utf8')).toBe(
      serverFile('src/features/sk-arena/btc-fall.rules.ts').replace("from '../sk-cekirdek/hash.rules'", "from '@ch/sk-core/rules/hash'"),
    )
    expect(readFileSync(join(FIXTURES, 'btc-fall-v2.denetim.ts'), 'utf8')).toBe(
      serverFile('src/features/photon/mergefall/v2.denetim.ts').replace("from '../../sk-arena/btc-fall.rules';", "from './btc-fall.rules';"),
    )
  })

  it("the web seeds reproduce the server's pinned vector (tests/sk/vektorler/btc-fall.json, korunum-01)", () => {
    const file = JSON.parse(serverFile('tests/sk/vektorler/btc-fall.json')) as {
      vektorler: Array<{ id: string; adimlar: Array<{ ad?: string; ifade?: unknown; iddia?: { beklenen: unknown } }> }>
    }
    const v = file.vektorler.find((x) => x.id === 'btc-fall.yeni.korunum-01')!
    const seed = v.adimlar.find((a) => a.ad === 'seed')!.ifade as string
    const claims = v.adimlar.filter((a) => a.iddia).map((a) => a.iddia!.beklenen as number[])
    expect(Array.from({ length: 12 }, (_, i) => dumpTier(seed, i))).toEqual(claims[0])
    expect(Array.from({ length: 5 }, (_, i) => spawnTier(seed, i))).toEqual(claims[1])
  })
})

describe("the web's seeded tiers are the server's", () => {
  it('drops and opening coins, 40 seeds × 40 coins, the server seed format included', () => {
    for (let k = 0; k < 40; k++) {
      const seed = k % 2 === 0 ? `seed-${k}` : `${k.toString(16).padStart(8, '0')}a3f19c27e4b05d6688c1f2a9e0b7d3c4`
      for (let i = 0; i < 40; i++) {
        expect(spawnTier(seed, i)).toBe(dropTier(seed, i))
        if (i < 12) expect(dumpTier(seed, i)).toBe(openingTier(seed, i))
      }
    }
  })
})

const L = layoutFor(393 / 852)
const STEPS_PER_S = Math.round(1 / PHYSICS.fixedStep)
const STOCK = { TOKEN_BURN: 2, PUMP_IT: 2, P2P_SWAP: 2, DUST_SWEEP: 2 }

// A thumb at a phone: aim, let go, wait for the next coin; now and then a power on a coin in the box.
function play(seed: string, seconds: number, powers: boolean) {
  const e = new BtcFallEngine(seed, L, 1_700_000_000_000, powers ? STOCK : undefined)
  e.start()
  const xs = [-1.1, 0.9, -0.3, 0.4, 1.2, -0.8, 0.05]
  let k = 0
  for (let s = 0; s < seconds * STEPS_PER_S && e.phase !== 'over'; s++) {
    if (e.phase === 'live' && e.heldCoin && s % Math.round(0.7 * STEPS_PER_S) === 0) {
      e.pointerAt(xs[k++ % xs.length]!)
      e.pointerUp()
    }
    if (powers && e.phase === 'live' && s > 0 && s % (6 * STEPS_PER_S) === 0) {
      const id = (['DUST_SWEEP', 'TOKEN_BURN', 'PUMP_IT', 'P2P_SWAP'] as const)[(s / (6 * STEPS_PER_S)) % 4]!
      if (e.selectPower(id)) {
        for (const b of e.bodies.filter((x) => !x.held && !x.merging && x.tier < 9)) if (!e.snapshot().selecting || !e.selectAt(b.x, b.y)) break
        if (e.snapshot().selecting) e.cancelPower()
      }
    }
    e.step()
    e.drain()
  }
  return e
}

describe('a web run, sent in the wire format, is valid on the server and scores the same', () => {
  for (const powers of [false, true]) {
    it(`${powers ? 'with' : 'without'} powers, 12 runs`, () => {
      let merges = 0
      let used = 0
      for (let k = 0; k < 12; k++) {
        const seed = `wire-${powers ? 'p' : 'n'}-${k}`
        const e = play(seed, 60, powers)
        const events = toWire(e.ledger, L)
        const wallMs = Math.round(e.timeS * 1000) + 1_000
        const v = btcFallDenetle({ seed, events, serverDurationMs: wallMs, stock: powers ? STOCK : {} })
        if (!v.gecerli) throw new Error(`${seed}: ${v.voidReason}`)
        expect(v.serverScore, seed).toBe(e.score)
        expect(v.ozet.drops).toBe(e.drops)
        expect(v.ozet.merges).toBe(e.merges)
        merges += v.ozet.merges
        used += v.ozet.powers
        // The wire keeps the server's shapes: whole-ms times, x across the box.
        for (const ev of events) {
          const t = ev[0] === 'd' ? ev[4] : ev[2]
          expect(Number.isInteger(t) && t >= 0).toBe(true)
          if (ev[0] === 'd') expect(ev[3]).toBeGreaterThanOrEqual(0), expect(ev[3]).toBeLessThanOrEqual(1)
        }
      }
      expect(merges).toBeGreaterThan(20)
      if (powers) expect(used).toBeGreaterThan(4)
    })
  }

  it('a ledger sent with the old local seed salts would be void on the first drop (why the seeds moved)', () => {
    const seed = 'old-salts'
    const e = play(seed, 20, false)
    const events = toWire(e.ledger, L).map((ev) => (ev[0] === 'd' ? (['d', ev[1], ev[2] === 1 ? 2 : 1, ev[3], ev[4]] as typeof ev) : ev))
    expect(btcFallDenetle({ seed, events, serverDurationMs: 21_000, stock: {} }).voidReason).toMatch(/^SPAWN#/)
  })

  it('a sweep that took nothing: bare on an empty box (valid), top tier with n = 0 when only top coins could remain', () => {
    const seed = 'sweep-empty'
    const tiers = [...new Set(dumpTiers(seed))].sort((a, b) => a - b)
    const stock = { DUST_SWEEP: tiers.length + 1 }
    const events: LedgerEvent[] = tiers.map((tier, k) => ({ type: 'power', id: 'DUST_SWEEP', targets: dumpTiers(seed).filter((x) => x === tier), t: 1_000 + k * 5_100 }))
    events.push({ type: 'power', id: 'DUST_SWEEP', targets: [], t: 1_000 + tiers.length * 5_100 })
    const wire = toWire({ ...emptyLedger(seed, 0), events }, L)
    expect(wire.at(-1)).toEqual(['p', 'DUST_SWEEP', 1_000 + tiers.length * 5_100])
    expect(btcFallDenetle({ seed, events: wire, serverDurationMs: 60_000, stock }).gecerli).toBe(true)
    // With coins still in the box, an empty sweep can only mean top-tier coins: the server's form says so.
    const early = toWire({ ...emptyLedger(seed, 0), events: [{ type: 'power', id: 'DUST_SWEEP', targets: [], t: 500 }] }, L)
    expect(early).toEqual([['p', 'DUST_SWEEP', 500, 9, 0]])
  })
})

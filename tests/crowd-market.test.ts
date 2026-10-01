import { beforeEach, describe, expect, it, vi } from 'vitest'

// KARAR 29 (K9b), "product" project (vitest.config.ts): __SK_SIM_CROWD__ is false exactly as in a build and the dev
// server. Manipulation mode has no generated market, the launchpad no generated crowd and the event list no made-up
// event; the rule math (positions, the bonding curve, fees, RUG_DROP, eventPayout) stays. Every case here goes red
// when its gate is removed (DURUM K9b, mutation table). The same generators keep their rules in the "rules" project.

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { SIM_CROWD } = await import('@ch/sk-core/rules/crowd')
const mm = await import('@ch/sk-core/rules/manip-market')
const lp = await import('@ch/sk-core/rules/launchpad')
const ev = await import('@ch/sk-core/rules/events')
const { tokenStateAt } = await import('../src/store/tokens')
const { useGame } = await import('../src/store/store')

type Impact = import('@ch/sk-core/rules/manip-market').Impact

const T0 = Date.parse('2026-09-15T12:03:20Z')
const HOUR = 3_600_000
const DAY = 24 * HOUR
const SEEDS = ['a', 'crowd-market', 'k9b', 'world-7']
const KEYS = mm.MANIP_BY_ID.KEYS
const COPIES = Object.values(mm.MANIP_BY_ID)

const push = (kind: Impact['kind'], ago: number, logImpact: number): Impact => ({ instrumentId: 'KEYS', at: T0 - ago, kind, logImpact, rampMs: 0, halfLifeMs: 60_000, size: 500 })

describe('KARAR 29: manipulation mode has no generated market', () => {
  it('lists no instrument and draws no price for a copy', () => {
    expect(SIM_CROWD).toBe(false)
    expect(mm.MANIP_INSTRUMENTS).toEqual([])
    // The label table stays for the player's own past orders and positions.
    expect(KEYS.short).toBe('sKEYS')
    for (const seed of SEEDS) {
      for (let d = 0; d < 5; d++) {
        for (const inst of COPIES) {
          expect(mm.basePrice(seed, inst, T0 + d * DAY)).toBeNaN()
          expect(mm.priceNow(seed, inst, T0 + d * DAY, [])).toBeNaN()
        }
      }
    }
  })

  it('makes no whale, pump or dump, and nobody answers a push', () => {
    for (const seed of SEEDS) {
      for (const inst of COPIES) {
        expect(mm.botImpacts(seed, inst, T0 - 5 * DAY, T0)).toEqual([])
        for (const p of [0.005, 0.02, 0.2, -0.2]) expect(mm.crowdReaction(seed, inst, `order-${p}`, T0, p)).toBeNull()
      }
    }
  })

  it('shows an empty book and fills nothing against it', () => {
    for (const seed of SEEDS) {
      for (const inst of COPIES) {
        const book = mm.bookAt(seed, inst, inst.anchor, T0)
        expect(book).toEqual({ bids: [], asks: [] })
        for (const side of ['buy', 'sell'] as const) {
          expect(mm.walkBook(book, inst, inst.anchor, side, 5_000)).toMatchObject({ qty: 0, notional: 0, levels: 0, logImpact: 0 })
          expect(mm.walkBook(book, inst, inst.anchor, side, 3, 'qty')).toMatchObject({ qty: 0, notional: 0, levels: 0 })
        }
      }
    }
  })

  it('still walks a real book level by level, and invents nothing past it', () => {
    const book = { bids: [{ price: 0.99, size: 100 }], asks: [{ price: 1.01, size: 100 }, { price: 1.02, size: 100 }] }
    const part = mm.walkBook(book, KEYS, 1, 'buy', 150)
    expect(part.levels).toBe(2)
    expect(part.notional).toBeCloseTo(150, 9)
    expect(part.lastPrice).toBe(1.02)
    const big = mm.walkBook(book, KEYS, 1, 'buy', 10_000)
    expect(big.notional).toBeCloseTo(200, 9)
    expect(big.levels).toBe(2)
  })

  it('puts only the player’s own orders on the tape and raises no alarm', () => {
    // A pump and a whale kept in an old save (a crowd answer, a presenter push) are not the player's.
    const kept = [push('you', 10_000, 0.01), push('liquidation', 5_000, -0.02), push('pump', 3_000, 0.05), push('whale-buy', 2_000, 0.03), push('dump', 1_000, -0.04)]
    for (const seed of SEEDS) {
      expect(mm.tapeAt(seed, KEYS, T0, kept, 14).map((p) => p.kind).sort()).toEqual(['liquidation', 'you'])
      expect(mm.tapeAt(seed, KEYS, T0, [], 14)).toEqual([])
      expect(mm.recentAlarms(seed, T0, 30_000, kept)).toEqual([])
      expect(mm.recentAlarms(seed, T0, 4 * HOUR, kept)).toEqual([])
    }
  })
})

describe('KARAR 29 in the store: no position without a counterparty, and an old one comes back whole', () => {
  beforeEach(() => {
    memory.clear()
    useGame.setState(useGame.getInitialState(), true)
    useGame.setState({ worldSeed: 'crowd-market' })
    useGame.getState().connectWallet('passkey', T0)
  })

  it('opens nothing on a copy and takes nothing', () => {
    const before = useGame.getState()
    for (const side of ['long', 'short'] as const) {
      expect(useGame.getState().openManip({ instrumentId: 'KEYS', side, margin: 100, now: T0 }).status).toBe('too-big')
    }
    const s = useGame.getState()
    expect(s.balances).toEqual(before.balances)
    expect(s.manip.positions).toEqual([])
    expect(s.manip.impacts).toEqual([])
    expect(s.manip.orders).toEqual([])
  })

  it('hands back a position kept from before: margin and gold, nothing gained or lost', () => {
    const s0 = useGame.getState()
    const pos = { id: 'manip-old', instrumentId: 'PAL' as const, side: 'short' as const, margin: 250, leverage: 3, notional: 750, qty: 0.05, entry: 15_000, liq: 19_500, openedAt: T0 - HOUR, gold: 3, keyboardId: s0.equippedId!, keyboardName: 'kept' }
    useGame.setState((s) => ({ manip: { ...s.manip, positions: [pos] } }))
    const closed = useGame.getState().closeManip('manip-old', T0, 'manual')
    expect(closed).toMatchObject({ reason: 'no-market', pnl: 0, payout: 250, entry: 15_000, exit: 15_000 })
    const s = useGame.getState()
    expect(s.balances.usd).toBeCloseTo(s0.balances.usd + 250, 2)
    expect(s.balances.gold).toBeCloseTo(s0.balances.gold + 3, 2)
    expect(s.manip.positions).toEqual([])
    expect(s.manip.realized).toEqual([])
    expect(s.manip.orders).toEqual([])
    expect(s.manip.impacts).toEqual([])
  })
})

describe('KARAR 29: the launchpad has no generated crowd', () => {
  const launch = (seed: string, devBuy: number, antiSniper = false, vestPct = 0) =>
    lp.playerLaunch({ seed, id: `you-${devBuy}-${antiSniper}`, ticker: 'MINE', name: 'Mine', creator: '@me', launchedAt: T0, antiSniper, vestPct, devBuy })

  it('draws no fate and no hype for the player’s launch', () => {
    for (const seed of SEEDS) {
      for (const devBuy of [0, 500, 25_000]) {
        for (const anti of [false, true]) {
          const def = launch(seed, devBuy, anti, anti ? 20 : 0)
          expect(def).toMatchObject({ fate: 'fade', hype: 0, rugAt: null, you: true })
        }
      }
    }
  })

  it('lets nobody but the player trade it over its whole life: no sniper, crowd buy or sell, whale or holder', () => {
    for (const seed of SEEDS) {
      for (const devBuy of [0, 2_000]) {
        for (const anti of [false, true]) {
          const def = launch(seed, devBuy, anti)
          const start = lp.initialToken(def)
          const st = tokenStateAt(seed, def, T0 + 7 * HOUR, [], '@me', [])
          expect(st.trades.map((t) => t.kind)).toEqual(devBuy > 0 ? ['dev'] : [])
          expect(st.trades.every((t) => t.handle === '@me')).toBe(true)
          expect(st.botTokens).toBe(0)
          expect(st.holders).toBe(devBuy > 0 ? 1 : 0)
          expect(st.curve.raised).toBeCloseTo(start.curve.raised, 9)
          expect(st.graduatedAt).toBeNull()
          expect(st.ruggedAt).toBeNull()
        }
      }
    }
  })

  it('counts holders as the real accounts with tokens: on your own launch, at most you', () => {
    const trade = (def: ReturnType<typeof launch>, at: number, side: 'buy' | 'sell', amount: number, dev = false) =>
      ({ tokenId: def.id, at: T0 + at, side, quote: side === 'buy' ? amount : 0, tokens: side === 'sell' ? amount : 0, dev })

    const plain = launch('k9b', 0)
    const a = lp.initialToken(plain)
    expect(a.holders).toBe(0)
    lp.applyPlayerTrade(plain, a, trade(plain, 60_000, 'buy', 500), '@me')
    expect(a.holders).toBe(1)
    lp.applyPlayerTrade(plain, a, trade(plain, 120_000, 'buy', 300), '@me')
    expect(a.holders).toBe(1)
    lp.applyPlayerTrade(plain, a, trade(plain, 180_000, 'sell', a.youTokens), '@me')
    expect(a.holders).toBe(0)

    const withBag = launch('k9b', 1_000)
    const b = lp.initialToken(withBag)
    expect(b.holders).toBe(1)
    lp.applyPlayerTrade(withBag, b, trade(withBag, 60_000, 'buy', 400), '@me')
    expect(b.holders).toBe(1)
    lp.applyPlayerTrade(withBag, b, trade(withBag, 120_000, 'sell', b.devTokens, true), '@me')
    expect(b.holders).toBe(1)
    lp.applyPlayerTrade(withBag, b, trade(withBag, 180_000, 'sell', b.youTokens), '@me')
    expect(b.holders).toBe(0)
  })

  it('counts no holder for a presenter push: a dev tool is not an account', () => {
    for (const seed of SEEDS) {
      const def = launch(`${seed}-presenter`, 0)
      const st = tokenStateAt(`${seed}-presenter`, def, T0 + 10 * 60_000, [], '@me', [{ tokenId: def.id, at: T0 + 5 * 60_000, kind: 'whale' }])
      expect(st.trades.map((t) => t.kind)).toEqual(['whale'])
      expect(st.holders).toBe(0)
    }
  })

  it('sends no panic into a rug, even when bags a crowd would have held are there', () => {
    for (const seed of SEEDS) {
      const def = launch(seed, 20_000)
      const st = lp.initialToken(def)
      st.botTokens = st.devTokens * 3
      const kept = st.botTokens
      lp.applyPlayerTrade(def, st, { tokenId: def.id, at: T0 + 90_000, side: 'sell', quote: 0, tokens: st.devTokens, dev: true }, '@me')
      // RUG_DROP is a rule and stays: the creator's sale is marked as a rug.
      expect(st.ruggedAt).toBe(T0 + 90_000)
      expect(st.trades.map((t) => t.kind)).toEqual(['dev', 'rug'])
      expect(st.botTokens).toBe(kept)
    }
  })
})

describe('KARAR 29 (e): no made-up event is listed; crypto lines stay', () => {
  it('lists no sports or economics event on any day', () => {
    for (const seed of SEEDS) for (let d = 0; d < 30; d++) expect(ev.demoMarkets(seed, T0 + d * DAY)).toEqual([])
  })

  it('keeps the crypto line: the live price in, the live close out, a right share pays $1', () => {
    const m = ev.cryptoMarket('BTCUSDT', 100_100, T0)
    expect(m).toMatchObject({ category: 'crypto', line: { symbol: 'BTCUSDT', price: 100_250 }, simulatedYes: null, resolved: null })
    expect(ev.eventPayout(10, 'yes', true)).toBe(10)
    expect(ev.eventPayout(10, 'no', true)).toBe(0)
  })
})

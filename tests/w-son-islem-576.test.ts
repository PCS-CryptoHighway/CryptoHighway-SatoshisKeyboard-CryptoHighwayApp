// Web Blok 576 (X135-w): a quiet symbol is LAST TRADE, not OFFLINE.
// The server writes a socket frame only for coins that traded (binance.service, 500 ms flush). SOL at night trades a few
// times a minute: while BTC flowed, SOL's 5 s silence turned the web badge and chart OFFLINE. The iOS rule
// (SKTerminalTazelik.hal, exam tools/besleme/son_islem_sinav.swift, 22 claims) is the same here:
//   S1 the pure state (feedStatusOf): the iOS claims, with the web's per-coin thresholds (5/5/5/39/33 s) as the step
//      into LAST TRADE and "the server stopped answering" in place of the iOS socket checks.
//   S2 the feed itself: SOL quiet while BTC frames flow → LAST TRADE with SOL's last real price; SOL trades → LIVE;
//      the whole flow quiet → OFFLINE for every coin, JUP inside its 39 s too; the snapshot without a coin stays OFFLINE.
//   S3 every place that names the feed's states names LAST TRADE too (one role, one word), and the money gates still ask
//      for LIVE alone.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resources } from '../src/i18n'
import { COIN_STALE_MS, FLOW_STALE_MS, feedStatusOf, flowAlive, type FeedStatus, type PriceTick } from '../src/sim/prices'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

type Listener = (prices: Record<string, number> | null, partial: boolean) => void
const feed = vi.hoisted(() => ({ listeners: new Set<(p: Record<string, number> | null, partial: boolean) => void>() }))
vi.mock('../src/api/priceFeed', async (orig) => {
  const real = await orig<typeof import('../src/api/priceFeed')>()
  return {
    ...real,
    subscribeServerPrices: (l: Listener) => {
      feed.listeners.add(l)
      return () => void feed.listeners.delete(l)
    },
  }
})
const push = (prices: Record<string, number> | null, partial: boolean) => {
  for (const l of [...feed.listeners]) l(prices, partial)
}

const S = 5_000
const st = (coinAgeMs: number | null, flowAgeMs: number | null, waitedMs = 60_000, staleMs = S) => feedStatusOf({ coinAgeMs, waitedMs, staleMs, flowAgeMs })

describe('S1 · the pure state, claim for claim with iOS', () => {
  it('the numbers are the server’s (TAZE_MS 5 s; per-coin thresholds unchanged)', () => {
    expect(FLOW_STALE_MS).toBe(5_000)
    expect(COIN_STALE_MS).toEqual({ BTC: 5_000, ETH: 5_000, SOL: 5_000, JUP: 39_000, PAXG: 33_000 })
  })

  it('LIVE: a fresh price on a live flow, the threshold inclusive', () => {
    expect(st(300, 300)).toBe('live')
    expect(st(5_000, 5_000)).toBe('live')
  })

  it('the 564 event: SOL 5.4 s quiet while BTC flowed 0.3 s ago is LAST TRADE, not OFFLINE', () => {
    expect(st(5_400, 300)).toBe('lastTrade')
    expect(st(5_001, 5_000)).toBe('lastTrade')
    expect(st(60_000, 500)).toBe('lastTrade')
  })

  it('a real loss: the whole flow quiet is OFFLINE, whatever the coin', () => {
    expect(st(5_400, 5_001)).toBe('offline')
    expect(st(9_000, null)).toBe('offline')
    // The web's stand-in for the iOS "socket closed": the server stopped answering, so even a fresh coin is OFFLINE.
    expect(st(300, 5_001)).toBe('offline')
  })

  it('a slow coin keeps its own threshold as the step into LAST TRADE (JUP 39 s, PAXG 33 s)', () => {
    expect(st(30_000, 300, 60_000, COIN_STALE_MS.JUP)).toBe('live')
    expect(st(39_000, 300, 60_000, COIN_STALE_MS.JUP)).toBe('live')
    expect(st(39_001, 300, 60_000, COIN_STALE_MS.JUP)).toBe('lastTrade')
    expect(st(33_001, 300, 60_000, COIN_STALE_MS.PAXG)).toBe('lastTrade')
    expect(st(20_000, 6_000, 60_000, COIN_STALE_MS.JUP)).toBe('offline')
  })

  it('no price for this coin yet: CONNECTING up to its threshold, then LAST TRADE on a live flow, OFFLINE without one', () => {
    expect(st(null, 300, 300)).toBe('connecting')
    expect(st(null, null, 300)).toBe('connecting')
    expect(st(null, 300, 5_000)).toBe('connecting')
    expect(st(null, 300, 5_001)).toBe('lastTrade')
    expect(st(null, 9_000, 5_001)).toBe('offline')
    expect(st(null, null, 5_001)).toBe('offline')
  })

  it('flowAlive alone (inclusive)', () => {
    expect(flowAlive(5_000)).toBe(true)
    expect(flowAlive(5_001)).toBe(false)
    expect(flowAlive(null)).toBe(false)
  })
})

describe('S2 · the feed: SOL quiet while BTC flows', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('LAST TRADE with the last real price, back to LIVE on the next trade, OFFLINE when nothing flows', async () => {
    const { subscribeFeedStatus, subscribePrice } = await import('../src/sim/prices')
    const last: Record<string, FeedStatus> = {}
    const ticks: PriceTick[] = []
    const stops = ['BTCUSDT', 'SOLUSDT', 'JUPUSDT'].map((s) => subscribeFeedStatus(s, (x) => (last[s] = x)))
    stops.push(subscribePrice('SOLUSDT', (t) => ticks.push(t)))
    push({ BTC: 84_000, SOL: 150.25, JUP: 0.41 }, false)
    expect(last).toEqual({ BTCUSDT: 'live', SOLUSDT: 'live', JUPUSDT: 'live' })

    // Only BTC trades for 8 s: frames carry BTC alone.
    for (let s = 0; s < 8; s++) {
      push({ BTC: 84_000 + s }, true)
      await vi.advanceTimersByTimeAsync(1_000)
    }
    expect(last).toEqual({ BTCUSDT: 'live', SOLUSDT: 'lastTrade', JUPUSDT: 'live' })
    expect(ticks.at(-1)).toMatchObject({ price: 150.25, status: 'lastTrade' })
    expect(new Set(ticks.map((t) => t.price))).toEqual(new Set([150.25]))

    push({ SOL: 150.3 }, true)
    expect(last.SOLUSDT).toBe('live')
    expect(ticks.at(-1)).toMatchObject({ price: 150.3, status: 'live' })

    // Nothing at all: after 5 s every coin is OFFLINE, JUP too although its own 39 s are not over.
    await vi.advanceTimersByTimeAsync(FLOW_STALE_MS + 1_100)
    expect(last).toEqual({ BTCUSDT: 'offline', SOLUSDT: 'offline', JUPUSDT: 'offline' })

    // The flow comes back with BTC alone: SOL and JUP are quiet on a live flow again.
    push({ BTC: 84_200 }, true)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(last.BTCUSDT).toBe('live')
    expect(last.SOLUSDT).toBe('lastTrade')
    stops.forEach((s) => s())
  })

  it('a coin that never trades after the start: CONNECTING, then LAST TRADE on a live flow', async () => {
    const { subscribeFeedStatus } = await import('../src/sim/prices')
    const seen: FeedStatus[] = []
    const stop = subscribeFeedStatus('ETHUSDT', (x) => seen.push(x))
    for (let s = 0; s < 7; s++) {
      push({ BTC: 84_000 + s }, true)
      await vi.advanceTimersByTimeAsync(1_000)
    }
    expect(seen).toEqual(['connecting', 'lastTrade'])
    stop()
  })

  it('the poll path: the server leaves a quiet JUP out of its snapshot → LAST TRADE at once, OFFLINE when answers stop', async () => {
    // Measured 576 (393 EN, no session): `/market/prices` drops JUP past its 39 s (Server market.service getPrices) and
    // the market row read OFFLINE for 7 s while the server answered every second in under 30 ms.
    const { subscribeFeedStatus, subscribePrice } = await import('../src/sim/prices')
    let s: FeedStatus = 'connecting'
    const ticks: PriceTick[] = []
    const stops = [subscribeFeedStatus('JUPUSDT', (x) => (s = x)), subscribePrice('JUPUSDT', (t) => ticks.push(t))]
    push({ BTC: 84_000, JUP: 0.2641 }, false)
    expect(s).toBe('live')
    for (let i = 0; i < 4; i++) {
      push({ BTC: 84_000 + i }, false)
      await vi.advanceTimersByTimeAsync(1_000)
      expect(s).toBe('lastTrade')
    }
    expect(ticks.at(-1)).toMatchObject({ price: 0.2641, status: 'lastTrade' })
    // The server stops answering: the flow dies after 5 s, OFFLINE.
    await vi.advanceTimersByTimeAsync(FLOW_STALE_MS + 1_100)
    expect(s).toBe('offline')
    push({ BTC: 84_100, JUP: 0.2645 }, false)
    expect(s).toBe('live')
    stops.forEach((x) => x())
  })

  it('a page opened while JUP is quiet: the snapshot never had it, still LAST TRADE (the server announces JUP)', async () => {
    // Measured 576 (393 EN): opened during JUP's silence, the row read "— OFFLINE" for 20 s, then JUP traded.
    const { subscribeFeedStatus } = await import('../src/sim/prices')
    let s: FeedStatus = 'connecting'
    const stop = subscribeFeedStatus('ETHUSDT', (x) => (s = x))
    push({ BTC: 84_000 }, false)
    expect(s).toBe('lastTrade')
    push({ ETH: 2_700 }, false)
    expect(s).toBe('live')
    stop()
  })

  it('the server’s whole snapshot without a coin it does not announce stays OFFLINE while the flow lives (no source)', async () => {
    const { subscribeFeedStatus } = await import('../src/sim/prices')
    let s: FeedStatus = 'connecting'
    const stop = subscribeFeedStatus('DOGEUSDT', (x) => (s = x))
    push({ BTC: 84_000 }, false)
    expect(s).toBe('offline')
    for (let i = 0; i < 4; i++) {
      push({ BTC: 84_000 + i }, true)
      await vi.advanceTimersByTimeAsync(1_000)
    }
    expect(s).toBe('offline')
    push({ DOGE: 0.16 }, true)
    expect(s).toBe('live')
    stop()
  })
})

describe('S3 · one role, one word; the money gates still want LIVE', () => {
  it('LAST TRADE is the approved iOS word (terminal.price.lastKnown) in every namespace that names the feed', () => {
    for (const ns of ['terminalScreen', 'liveTerminal', 'livePlay', 'liveAccount']) {
      expect(resources.en[ns]!['feed.lastTrade'], ns).toBe('LAST TRADE')
      expect(resources.tr[ns]!['feed.lastTrade'], ns).toBe('SON İŞLEM')
    }
  })

  it('every place that writes the OFFLINE feed word writes LAST TRADE for the quiet coin', () => {
    const files = [
      'src/components/layout/StatusBadge.tsx',
      'src/screens/terminal/MarketList.tsx',
      'src/screens/terminal/PriceChart.tsx',
      'src/screens/Arcade.tsx',
      'src/screens/MergeFall.tsx',
      'src/components/agent/RealTxSheet.tsx',
      'src/content/info/live/play.ts',
      'src/content/info/live/terminal.ts',
    ]
    for (const f of files) {
      const src = read(f)
      const offline = (src.match(/feed\.offline'/g) ?? []).length
      const quiet = (src.match(/feed\.lastTrade'/g) ?? []).length
      expect(offline, f).toBeGreaterThan(0)
      expect(quiet, f).toBeGreaterThan(0)
    }
    // The market list's header counts a quiet coin with LIVE, never as OFFLINE.
    expect(read('src/screens/terminal/MarketList.tsx')).toContain("s.status[symbol] === 'live' || s.status[symbol] === 'lastTrade'")
  })

  it('the Coins desk trades on LIVE alone (the server refuses a quiet coin at the same 5 s)', () => {
    const coins = read('src/screens/Coins.tsx')
    expect(coins).toContain("const live = status === 'live' && quote != null")
    expect(coins).toContain("disabled={status !== 'live'}")
  })

  it('the chart reads the missed minutes again when the server answers after OFFLINE, quiet coin or not', () => {
    expect(read('src/sim/candles.ts')).toContain("const back = status === 'offline' && (next === 'live' || next === 'lastTrade')")
  })
})

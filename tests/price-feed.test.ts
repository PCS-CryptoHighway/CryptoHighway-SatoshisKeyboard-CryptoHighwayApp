import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { coinOf, pricesFromFrame } from '../src/api/priceFeed'
import { candlesFromPoints, roundResultsFromCandles } from '../src/sim/candles'
import { STALE_MS, subscribeFeedStatus, subscribePrice, type FeedStatus, type PriceTick } from '../src/sim/prices'

const MIN = 60_000

describe('price feed: server only', () => {
  it('maps market symbols to server coins, and SIM: symbols to none', () => {
    expect(coinOf('BTCUSDT')).toBe('BTC')
    expect(coinOf('AAPLBUSDT')).toBe('AAPLB')
    expect(coinOf('SIM:KEYSUSD')).toBeNull()
  })

  it('reads market:price_update frames and ignores everything else', () => {
    expect(pricesFromFrame(JSON.stringify({ type: 'market:price_update', payload: { prices: { BTC: 84500.5, ETH: '2690' } } }))).toEqual({ BTC: 84500.5, ETH: 2690 })
    expect(pricesFromFrame(JSON.stringify({ type: 'onlineCount', payload: { count: 3 } }))).toBeNull()
    expect(pricesFromFrame('not json')).toBeNull()
  })

  it('no browser code calls an exchange directly', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : /\.tsx?$/.test(n) ? [join(dir, n)] : []))
    for (const file of files('src')) expect(readFileSync(file, 'utf8'), file).not.toMatch(/binance\.(com|vision)|wss:\/\/stream\./)
  })
})

describe('candles from the server price record', () => {
  it('second-level prices give real highs and lows; minute prices open at the previous close', () => {
    const t0 = 1_790_000_000_000 - (1_790_000_000_000 % MIN)
    const minutes: Array<[number, number]> = [
      [t0 + 59_000, 100],
      [t0 + MIN + 59_000, 102],
      [t0 + 2 * MIN + 59_000, 999], // covered by second-level data below: dropped
    ]
    const seconds: Array<[number, number]> = [
      [t0 + 2 * MIN + 1_000, 101],
      [t0 + 2 * MIN + 20_000, 105],
      [t0 + 2 * MIN + 40_000, 99],
      [t0 + 2 * MIN + 59_000, 103],
    ]
    const c = candlesFromPoints(minutes, seconds)
    expect(c).toHaveLength(3)
    expect(c[0]).toEqual({ time: t0 / 1000, open: 100, high: 100, low: 100, close: 100 })
    expect(c[1]).toEqual({ time: (t0 + MIN) / 1000, open: 100, high: 102, low: 100, close: 102 })
    expect(c[2]).toEqual({ time: (t0 + 2 * MIN) / 1000, open: 102, high: 105, low: 99, close: 103 })
  })

  it('counts a round only when every minute of it is on record, and only once it closed', () => {
    const start = 1_790_000_100_000 - (1_790_000_100_000 % (5 * MIN))
    const mk = (i: number, open: number, close: number) => ({ time: (start + i * MIN) / 1000, open, high: Math.max(open, close), low: Math.min(open, close), close })
    const full = [mk(0, 10, 11), mk(1, 11, 12), mk(2, 12, 9), mk(3, 9, 12), mk(4, 12, 13)]
    const gap = [mk(5, 13, 14), mk(7, 14, 15), mk(8, 15, 16), mk(9, 16, 12)]
    const now = start + 10 * MIN
    expect(roundResultsFromCandles([...full, ...gap], '5m', 6, now)).toEqual([{ closeAt: start + 5 * MIN, result: 'up' }])
    expect(roundResultsFromCandles(full, '5m', 6, start + 4 * MIN)).toEqual([])
    expect(roundResultsFromCandles(full, '1m', 2, now).map((r) => r.result)).toEqual(['up', 'up'])
  })
})

describe('OFFLINE is honest', () => {
  let serverUp = true
  let btc = 84_000
  beforeEach(() => {
    vi.useFakeTimers()
    serverUp = true
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (!serverUp) throw new TypeError('fetch failed')
        if (String(url).endsWith('/market/prices')) return new Response(JSON.stringify({ data: { BTC: btc, ETH: 2_700 } }), { status: 200 })
        return new Response('{}', { status: 404 })
      }),
    )
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('goes LIVE on server prices, OFFLINE when the server stops answering, and never invents a price', async () => {
    const ticks: PriceTick[] = []
    const statuses: FeedStatus[] = []
    const stopPrice = subscribePrice('BTCUSDT', (t) => ticks.push(t))
    const stopStatus = subscribeFeedStatus('BTCUSDT', (s) => statuses.push(s))
    await vi.advanceTimersByTimeAsync(1_500)
    expect(statuses.at(-1)).toBe('live')
    expect(ticks.at(-1)).toMatchObject({ price: 84_000, status: 'live' })

    btc = 84_100
    await vi.advanceTimersByTimeAsync(1_000)
    expect(ticks.at(-1)).toMatchObject({ price: 84_100, status: 'live' })

    serverUp = false
    const before = ticks.length
    await vi.advanceTimersByTimeAsync(STALE_MS + 2_000)
    expect(statuses.at(-1)).toBe('offline')
    const after = ticks.slice(before)
    // One status tick with the last real price; no new prices while OFFLINE.
    expect(after.map((t) => t.status)).toEqual(['offline'])
    expect(new Set(after.map((t) => t.price))).toEqual(new Set([84_100]))

    serverUp = true
    await vi.advanceTimersByTimeAsync(1_500)
    expect(statuses.at(-1)).toBe('live')
    stopPrice()
    stopStatus()
  })

  it('a market the server does not carry is OFFLINE without a price', async () => {
    const ticks: PriceTick[] = []
    const statuses: FeedStatus[] = []
    const stops = [subscribePrice('JUPUSDT', (t) => ticks.push(t)), subscribeFeedStatus('JUPUSDT', (s) => statuses.push(s))]
    await vi.advanceTimersByTimeAsync(1_500)
    expect(statuses.at(-1)).toBe('offline')
    expect(ticks).toEqual([])
    const sim: FeedStatus[] = []
    stops.push(subscribeFeedStatus('SIM:H2OUSD', (s) => sim.push(s)))
    expect(sim).toEqual(['offline'])
    stops.forEach((s) => s())
  })
})

describe('terminal side panels without a server source', () => {
  const read = (name: string) => readFileSync(join('src/screens/terminal', name), 'utf8')

  it('the Perps flow panel does not start the generated book and never says DEMO', () => {
    const src = read('PerpsFlowPanel.tsx')
    expect(src).not.toMatch(/usePerpsFlow\(/)
    expect(src).not.toMatch(/DEMO/)
    expect(src).toMatch(/<StatusBadge status="offline" \/>/)
  })

  it('the token report card makes up no numbers and never says DEMO', () => {
    const src = read('TokenCard.tsx')
    expect(src).not.toMatch(/createRng|DEMO/)
    expect(src).toMatch(/<StatusBadge status="offline" \/>/)
  })

  it('the chart shows OFFLINE with the last real price and its age, nothing drawn in its place', () => {
    const src = read('PriceChart.tsx')
    expect(src).toMatch(/useFeedStatus\(symbol\)/)
    expect(src).toMatch(/last price \$\$\{fmtPrice\(quote\.price\)\} · \$\{fmtAgo\(now - quote\.ts\)\} ago/)
    expect(src).not.toMatch(/simCandles|createRng|Math\.random/)
  })
})

// The Arcade's ten markets. In the product: Binance for everything Binance lists, Jupiter for the rest.
// The prototype makes no Jupiter calls, so SpaceX, KEYS and H2O run on clearly labeled simulated prices.

export type ArcadeMarketId = 'BTC' | 'SOL' | 'ETH' | 'JUP' | 'GOLD' | 'AAPL' | 'NVDA' | 'SPCX' | 'KEYS' | 'H2O'

export type ArcadeMarket = {
  id: ArcadeMarketId
  name: string
  symbol: string
  source: string
  // Stock rounds run only while the US exchange is open.
  stock: boolean
  // Thin markets: one big buy can move the round.
  thin: boolean
  // Relative size of the crowd's stakes.
  depth: number
}

export const ARCADE_MARKETS: readonly ArcadeMarket[] = [
  { id: 'BTC', name: 'Bitcoin', symbol: 'BTCUSDT', source: 'Binance', stock: false, thin: false, depth: 1 },
  { id: 'SOL', name: 'Solana', symbol: 'SOLUSDT', source: 'Binance', stock: false, thin: false, depth: 0.8 },
  { id: 'ETH', name: 'Ethereum', symbol: 'ETHUSDT', source: 'Binance', stock: false, thin: false, depth: 0.7 },
  { id: 'JUP', name: 'Jupiter', symbol: 'JUPUSDT', source: 'Binance', stock: false, thin: false, depth: 0.35 },
  { id: 'GOLD', name: 'Gold ounce', symbol: 'PAXGUSDT', source: 'Binance · PAXG', stock: false, thin: false, depth: 0.4 },
  { id: 'AAPL', name: 'Apple', symbol: 'AAPLBUSDT', source: 'Binance · bStocks', stock: true, thin: false, depth: 0.3 },
  { id: 'NVDA', name: 'NVIDIA', symbol: 'NVDABUSDT', source: 'Binance · bStocks', stock: true, thin: false, depth: 0.35 },
  { id: 'SPCX', name: 'SpaceX', symbol: 'SIM:SPCXUSD', source: 'Jupiter · SPCX', stock: true, thin: true, depth: 0.15 },
  { id: 'KEYS', name: 'KEYS', symbol: 'SIM:KEYSUSD', source: 'Jupiter', stock: false, thin: true, depth: 0.12 },
  { id: 'H2O', name: 'H2O', symbol: 'SIM:H2OUSD', source: 'Jupiter', stock: false, thin: true, depth: 0.1 },
]

export const ARCADE_MARKET_BY_ID = Object.fromEntries(ARCADE_MARKETS.map((m) => [m.id, m])) as Record<ArcadeMarketId, ArcadeMarket>

export type ArcadePool = { id: string; market: ArcadeMarketId; roundMs: number }

// 1-minute rounds on BTC and SOL only; 5- and 15-minute rounds on every market: 22 pools.
export const ARCADE_POOLS: readonly ArcadePool[] = [
  { id: 'BTC-1m', market: 'BTC', roundMs: 60_000 },
  { id: 'SOL-1m', market: 'SOL', roundMs: 60_000 },
  ...ARCADE_MARKETS.flatMap((m) => [
    { id: `${m.id}-5m`, market: m.id, roundMs: 5 * 60_000 },
    { id: `${m.id}-15m`, market: m.id, roundMs: 15 * 60_000 },
  ]),
]

export const ARCADE_POOL_BY_ID = Object.fromEntries(ARCADE_POOLS.map((p) => [p.id, p])) as Record<string, ArcadePool>

export function poolIdOf(market: ArcadeMarketId, roundMs: number): string {
  return `${market}-${Math.round(roundMs / 60_000)}m`
}

// Longer rounds and deeper markets draw bigger crowds.
export function poolScale(market: ArcadeMarketId, roundMs: number): number {
  return ARCADE_MARKET_BY_ID[market].depth * (roundMs >= 15 * 60_000 ? 2.6 : roundMs >= 5 * 60_000 ? 1.8 : 1)
}


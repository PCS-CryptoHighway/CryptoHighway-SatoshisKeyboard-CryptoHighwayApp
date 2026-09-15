export type MarketId = 'BTC' | 'ETH' | 'SOL' | 'JUP'

export type Market = {
  id: MarketId
  symbol: string
  name: string
  // Demo cost parameters shaped like Jupiter Perps: open and close fee, price impact, hourly borrow,
  // plus a swap-style slippage estimate.
  openFeeBps: number
  closeFeeBps: number
  impactUsdPerBps: number
  borrowPctPerHour: number
  slippageBps: number
}

export const MARKETS: readonly Market[] = [
  { id: 'BTC', symbol: 'BTCUSDT', name: 'Bitcoin', openFeeBps: 6, closeFeeBps: 6, impactUsdPerBps: 2_500_000, borrowPctPerHour: 0.0012, slippageBps: 1 },
  { id: 'ETH', symbol: 'ETHUSDT', name: 'Ethereum', openFeeBps: 6, closeFeeBps: 6, impactUsdPerBps: 1_500_000, borrowPctPerHour: 0.0014, slippageBps: 1 },
  { id: 'SOL', symbol: 'SOLUSDT', name: 'Solana', openFeeBps: 6, closeFeeBps: 6, impactUsdPerBps: 1_000_000, borrowPctPerHour: 0.0018, slippageBps: 2 },
  { id: 'JUP', symbol: 'JUPUSDT', name: 'Jupiter', openFeeBps: 6, closeFeeBps: 6, impactUsdPerBps: 150_000, borrowPctPerHour: 0.003, slippageBps: 6 },
]

export const MARKET_BY_ID = Object.fromEntries(MARKETS.map((m) => [m.id, m])) as Record<MarketId, Market>

export type MarketId = 'BTC' | 'ETH' | 'SOL' | 'JUP'

export type Market = {
  id: MarketId
  symbol: string
  name: string
  // Cost parameters shaped like an on-chain perps exchange: open and close fee (the game's rule, SK_FEE_BPS),
  // price impact, hourly borrow, plus a swap-style slippage estimate.
  openFeeBps: number
  closeFeeBps: number
  impactUsdPerBps: number
  borrowPctPerHour: number
  slippageBps: number
}

// DERSLER KARAR 3: one fee rule, 0.1 % of each fill (entry and exit apart) = 10 bps. The prototype carried a real
// perps venue's 6 bps; the game's rule is 10, as the Server table says (sk-cekirdek/sk.config.ts SK_UCRET_BPS;
// mirrored by tests/w-kucuk-161.test.ts). Every row and the presenter's strike read this one constant.
export const SK_FEE_BPS = 10

export const MARKETS: readonly Market[] = [
  { id: 'BTC', symbol: 'BTCUSDT', name: 'Bitcoin', openFeeBps: SK_FEE_BPS, closeFeeBps: SK_FEE_BPS, impactUsdPerBps: 2_500_000, borrowPctPerHour: 0.0012, slippageBps: 1 },
  { id: 'ETH', symbol: 'ETHUSDT', name: 'Ethereum', openFeeBps: SK_FEE_BPS, closeFeeBps: SK_FEE_BPS, impactUsdPerBps: 1_500_000, borrowPctPerHour: 0.0014, slippageBps: 1 },
  { id: 'SOL', symbol: 'SOLUSDT', name: 'Solana', openFeeBps: SK_FEE_BPS, closeFeeBps: SK_FEE_BPS, impactUsdPerBps: 1_000_000, borrowPctPerHour: 0.0018, slippageBps: 2 },
  { id: 'JUP', symbol: 'JUPUSDT', name: 'Jupiter', openFeeBps: SK_FEE_BPS, closeFeeBps: SK_FEE_BPS, impactUsdPerBps: 150_000, borrowPctPerHour: 0.003, slippageBps: 6 },
]

export const MARKET_BY_ID = Object.fromEntries(MARKETS.map((m) => [m.id, m])) as Record<MarketId, Market>

// Every info sheet: what it is, how it works, where it connects (on-chain or off-chain), its trade-offs and the decision behind it.

// Where it lives in the product: on Solana, off-chain (game server, client or an outside API), or both.
export type InfoChain = 'on-chain' | 'off-chain' | 'both'

export type InfoEntry = {
  title: string
  chain: InfoChain
  what: string
  how: string[]
  connects: { product: string; prototype: string }
  tradeoffs?: string[]
  decisionRef: string
}

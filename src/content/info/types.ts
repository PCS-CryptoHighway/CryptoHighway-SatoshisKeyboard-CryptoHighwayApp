// Every info sheet: what it is, how it works, where it connects (on-chain or off-chain), its trade-offs and the decision behind it.
// The text lives on the game server (Server src/content/sk/info/*) and reaches the web through
// scripts/info-tr-al.ts: prose in the `info` i18n namespace, structure in structure.json.

// Where it lives in the product: on Solana, off-chain (game server, client or an outside API), or both.
export type InfoChain = 'on-chain' | 'off-chain' | 'both'

// The structural part, one per sheet (structure.json).
export type InfoShape = { group: string; chain: InfoChain; decisionRef: string }

// The sheet as the player reads it, in the live language.
export type InfoEntry = {
  title: string
  chain: InfoChain
  what: string
  how: string[]
  // product: the Pro world (satoshiskeyboard.app); here: this game, CryptoHighway (virtual).
  // A hand-written server page (no prototype twin) has no product line: the server never writes one.
  connects: { product?: string; here: string }
  tradeoffs?: string[]
  decisionRef: string
}

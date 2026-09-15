import { sha256Hex } from '../core/sha256'

// Converting an item into a Metaplex Core NFT. The mint and rent (~0.003 SOL) are paid through Kora;
// the player pays the same value in H2O, which goes to the company.

export function mintCostH2O(mintSol: number, solUsd: number, h2oUsd: number, marginPct: number): number {
  return Math.ceil(((mintSol * solUsd) / h2oUsd) * (1 + marginPct / 100) * 10) / 10
}

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

// Looks like a Solana mint address; belongs to nothing on-chain.
export function demoMintAddress(seed: string): string {
  let n = BigInt(`0x${sha256Hex(seed)}`)
  let out = ''
  while (n > 0n) {
    out = BASE58[Number(n % 58n)] + out
    n /= 58n
  }
  return out
}

// Solana base plus priority fee for one transaction, paid by Kora and charged to the player in H2O.
export const NETWORK_FEE_SOL = 0.000015

export function networkFeeInH2O(solUsd: number, h2oUsd: number, marginPct: number): number {
  return Math.ceil(((NETWORK_FEE_SOL * solUsd) / h2oUsd) * (1 + marginPct / 100) * 100) / 100
}

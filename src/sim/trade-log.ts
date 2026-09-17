import { hmacSha256Hex, sha256Hex } from '../core/sha256'
import type { ClosedTrade } from './perps'

// Signed trade record. In the product a session key signs each trade with its price and timestamp,
// so anyone can recompute the leaderboard. Here an HMAC-SHA256 with a demo session secret stands in.

export type SignedTrade = ClosedTrade & { sessionKeyId: string; signature: string }

// Records signed before the mode, the percent and the costs joined the list.
const SIGNED_FIELDS_V1 = [
  'id', 'marketId', 'side', 'leverage', 'margin', 'size', 'entryPrice', 'exitPrice', 'openedAt', 'closedAt', 'reason', 'payout', 'pnlNet',
] as const

const SIGNED_FIELDS = [...SIGNED_FIELDS_V1, 'mode', 'waived', 'pnlPct'] as const

function fields(t: ClosedTrade, keys: readonly (keyof ClosedTrade)[]): string {
  return keys
    .map((k) => {
      const v = t[k]
      return `${k}=${typeof v === 'number' ? v.toFixed(8) : String(v)}`
    })
    .join('|')
}

export function canonicalTrade(t: ClosedTrade): string {
  return `${fields(t, SIGNED_FIELDS)}|costs=${t.costs.total.toFixed(8)}`
}

export function sessionSecret(worldSeed: string, address: string): string {
  return sha256Hex(`sk-session:${worldSeed}:${address}`)
}

export function sessionKeyId(secret: string): string {
  return sha256Hex(secret).slice(0, 16)
}

export function signTrade(t: ClosedTrade, secret: string): SignedTrade {
  return { ...t, sessionKeyId: sessionKeyId(secret), signature: hmacSha256Hex(secret, canonicalTrade(t)) }
}

export function verifyTrade(t: SignedTrade, secret: string): boolean {
  if (t.sessionKeyId !== sessionKeyId(secret)) return false
  if (t.signature === hmacSha256Hex(secret, canonicalTrade(t))) return true
  // Older records were signed before the mode, the percent and the costs were part of the record.
  return t.signature === hmacSha256Hex(secret, fields(t, SIGNED_FIELDS_V1))
}

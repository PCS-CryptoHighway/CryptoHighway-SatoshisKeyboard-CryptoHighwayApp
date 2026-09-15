import { hmacSha256Hex, sha256Hex } from '../core/sha256'
import type { ClosedTrade } from './perps'

// Signed trade record. In the product a session key signs each trade with its price and timestamp,
// so anyone can recompute the leaderboard. Here an HMAC-SHA256 with a demo session secret stands in.

export type SignedTrade = ClosedTrade & { sessionKeyId: string; signature: string }

const SIGNED_FIELDS = [
  'id', 'marketId', 'side', 'leverage', 'margin', 'size', 'entryPrice', 'exitPrice', 'openedAt', 'closedAt', 'reason', 'payout', 'pnlNet',
] as const

export function canonicalTrade(t: ClosedTrade): string {
  return SIGNED_FIELDS.map((k) => {
    const v = t[k]
    return `${k}=${typeof v === 'number' ? v.toFixed(8) : v}`
  }).join('|')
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
  return t.sessionKeyId === sessionKeyId(secret) && t.signature === hmacSha256Hex(secret, canonicalTrade(t))
}

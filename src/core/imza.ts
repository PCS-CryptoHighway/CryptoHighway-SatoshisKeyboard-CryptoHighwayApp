import type { MarketId } from '@ch/sk-core/config/markets'
import type { Mode } from '@ch/sk-core/rules/keyboard'
import type { ClosedTrade } from '@ch/sk-core/rules/perps'
import { canonicalTrade } from '@ch/sk-core/rules/trade-log'
import type { ServerTrade, SigningKey } from '../api/terminal'

// The game server's signature on a closed trade, checked here in the browser (M1D-MIMARI-NOTU.md §3.6, §9 D3).
// The player looks at proof, not at a claim: the server signs the record with Ed25519 (`terminal.imza.ts`,
// Node `crypto.sign(null, …)`), the browser checks it with the server's public key through WebCrypto. No library.
//
//   · Canonical text: `trade-log` canonicalTrade (V2) AS IS — the same function the server signs with (byte-for-byte
//     the same source in @ch/sk-core; tests/terminal-sunucu.test.ts holds the two together).
//   · The record is rebuilt from the report card's own numbers (terminal.rules.ts imzaliKayit: the DTO carries the
//     signed numbers unrounded). Only the mode word is the server rules' own: Fun = `play`, Ranked = `craft`,
//     Classic = `play` (an SK_1 close opened in Classic, skMode null: skdenMod signs it `play`; X408, iOS X406).
//   · Version `v2-ed25519`; public key = raw 32 bytes, base64; keyId = sha256(raw key) first 16 hex.
//
// Nothing else is ever called "signed": a record the server closed without a key (K4) is unsigned, and the browser's
// own records (the local engine's HMAC with a session secret derived in the browser) are not shown as signed at all.

export const SIGNATURE_VERSION = 'v2-ed25519'

//   'valid'       — the server's key signed exactly this record
//   'invalid'     — the signature does not match this record under that key
//   'unsigned'    — the server closed it without a signing key (all three signature fields null)
//   'unknown-key' — signed with a key the server does not show now (or the shown key is not the id it claims)
//   'unsupported' — this browser cannot check Ed25519, or the record carries a signature version this build doesn't know
export type Verdict = 'valid' | 'invalid' | 'unsigned' | 'unknown-key' | 'unsupported'

// The server rules' words (terminal.adapter.ts skdenMod: RANKED → craft, anything else → play): the canonical text
// carries these. The card's `classic` (modAdi, skMode null) is signed `play`, like Fun: the signature tells Ranked
// from the rest, not Fun from Classic (KARAR 2 A — the version and the canonical text stay as they are).
const RULES_MODE = { fun: 'play', ranked: 'craft', classic: 'play' } as const

// The record the server signed, rebuilt from its report card (terminal.rules.ts imzaliKayit).
export function signedRecord(t: ServerTrade): ClosedTrade {
  return {
    id: t.id,
    marketId: t.marketId as MarketId,
    side: t.side,
    leverage: t.leverage,
    margin: t.marginUsd,
    size: t.sizeUsd,
    entryPrice: t.entryPrice,
    exitPrice: t.exitPrice,
    openedAt: Date.parse(t.openedAt),
    closedAt: Date.parse(t.closedAt),
    reason: t.reason,
    keyboardId: '',
    // The web's own Mode type says fun/ranked; the signed text says play/craft. `String(v)` writes it as given.
    mode: RULES_MODE[t.mode] as unknown as Mode,
    // The server signs every SK record with waived=false (KARAR 3: no fee forgiveness; S2-b' strike rows too).
    waived: false,
    payout: t.payoutUsd,
    pnlNet: t.pnlNetUsd,
    pnlPct: t.pnlPct,
    costs: t.costs,
    giftedCosts: 0,
  }
}

export const canonicalOf = (t: ServerTrade): string => canonicalTrade(signedRecord(t))

function fromBase64(b64: string): Uint8Array<ArrayBuffer> | null {
  try {
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

// Checks one closed trade against the server's public key. `subtle` is the browser's WebCrypto (null: there is none).
export async function verifyServerTrade(t: ServerTrade, key: SigningKey | null, subtle: SubtleCrypto | null = globalThis.crypto?.subtle ?? null): Promise<Verdict> {
  if (t.signature == null || t.signatureKeyId == null || t.signatureVersion == null) return 'unsigned'
  if (t.signatureVersion !== SIGNATURE_VERSION) return 'unsupported'
  if (!key || key.keyId !== t.signatureKeyId) return 'unknown-key'
  if (!subtle) return 'unsupported'
  const raw = fromBase64(key.publicKey)
  const sig = fromBase64(t.signature)
  if (!raw || raw.length !== 32 || !sig || sig.length !== 64) return 'invalid'
  // The key must be the one its id names: sha256(raw key) first 16 hex (terminal.imza.ts anahtarKur).
  if (hex(await subtle.digest('SHA-256', raw)).slice(0, 16) !== key.keyId) return 'unknown-key'
  let pub: CryptoKey
  try {
    pub = await subtle.importKey('raw', raw, { name: 'Ed25519' }, false, ['verify'])
  } catch {
    return 'unsupported'
  }
  const data = new TextEncoder().encode(canonicalOf(t))
  try {
    return (await subtle.verify({ name: 'Ed25519' }, pub, sig, data)) ? 'valid' : 'invalid'
  } catch {
    return 'unsupported'
  }
}

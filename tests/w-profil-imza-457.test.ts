import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { signTrade, type SignedTrade } from '@ch/sk-core/rules/trade-log'
import type { ApiResult } from '../src/api/client'
import type { ServerTrade, SigningKey, TradePage } from '../src/api/terminal'
import { canonicalOf } from '../src/core/imza'
import { cardSignatureLine, checkAll, fetchFullRecord, fromLocal, fromServer, tamperCheck } from '../src/store/sunucu/profil'

// Blok 457 (K4-23, ISTEMCI-SOZLESME-BORCU D1-d) · the Profile card's signatures are the game server's.
// Before: Profile checked the browser engine's HMAC (a secret the browser derives itself) and printed
// "signed · session key …" — the web's own rule (core/imza.ts) says a browser record is never shown as signed.
// Now: the record is GET /sk/terminal/trades (every page), each "Verify" is the server's Ed25519 checked here with
// GET /sk/terminal/signing-key, the tamper test changes a server-signed number, and a browser record says it is
// this browser's and not signed.

const ROOT = join(import.meta.dirname, '..')
const src = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const subtle = globalThis.crypto.subtle

// A key shaped like the server's (raw 32-byte public key, base64; keyId = sha256(raw) first 16 hex). Not the server's.
function keyPair() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const raw = Buffer.from(publicKey.export({ type: 'spki', format: 'der' }).subarray(12))
  const key: SigningKey = { keyId: createHash('sha256').update(raw).digest('hex').slice(0, 16), publicKey: raw.toString('base64'), alg: 'ed25519' }
  return { privateKey, key }
}

const base: ServerTrade = {
  id: '45700000-0000-4000-8000-000000000001', marketId: 'BTC', side: 'long', mode: 'fun', leverage: 50, marginUsd: 100, sizeUsd: 5000,
  entryPrice: 64000, exitPrice: 64640, openedAt: new Date(Date.UTC(2026, 9, 1, 10)).toISOString(), closedAt: new Date(Date.UTC(2026, 9, 1, 11)).toISOString(),
  reason: 'manual', payoutUsd: 145.2, pnlNetUsd: 45.2, pnlPct: 45.2, gross: 50, costs: { open: 2, impact: 0.5, slippage: 0.3, borrow: 1, close: 1, total: 4.8 },
  breakEvenMovePct: 0.1, movePct: 1, atr15m: null, signature: null, signatureKeyId: null, signatureVersion: null, source: 'terminal', costsGifted: false,
}

function signed(t: ServerTrade, pair: ReturnType<typeof keyPair>): ServerTrade {
  const sig = sign(null, Buffer.from(canonicalOf(t)), pair.privateKey).toString('base64')
  return { ...t, signature: sig, signatureKeyId: pair.key.keyId, signatureVersion: 'v2-ed25519' }
}

// A record the browser's own engine closed and HMAC'd with the secret it derives itself.
function browserRecord(): SignedTrade {
  const closed = {
    id: 'local-1', marketId: 'BTC', side: 'long', leverage: 50, margin: 100, size: 5000, entryPrice: 64000, exitPrice: 64640,
    openedAt: 1, closedAt: 2, reason: 'manual', keyboardId: 'k', mode: 'fun', waived: false, payout: 145.2, pnlNet: 45.2, pnlPct: 45.2,
    costs: { open: 2, impact: 0.5, slippage: 0.3, borrow: 1, close: 1, total: 4.8 }, giftedCosts: 0,
  } as unknown as Parameters<typeof signTrade>[0]
  return signTrade(closed, 'browser-derived-secret')
}

describe('Profile: a browser record is never shown as signed (counter-example)', () => {
  it('the browser engine’s HMAC record counts as 0 valid signatures and its card line says "this browser · not signed"', async () => {
    const local = browserRecord()
    expect(local.signature.length).toBeGreaterThan(0) // it carries an HMAC…
    const rows = [fromLocal(local)]
    expect(rows[0]!.server).toBeNull()
    const r = await checkAll(rows, async () => 'valid') // …and even a verifier that says yes to everything is not asked
    expect(r).toEqual({ ok: 0, total: 1 })
    expect(cardSignatureLine(rows, 'local')).toEqual({ key: 'terminalScreen:history.local' })
  })

  it('Profile.tsx no longer derives a browser secret or checks an HMAC, and its card line is not the session key', () => {
    const p = src('src/screens/Profile.tsx')
    for (const word of ['verifyTrade', 'sessionSecret', 'sessionKeyId', 'signTrade']) expect(p, word).not.toMatch(new RegExp(`\\b${word}\\b`))
    expect(p).toContain('cardSignatureLine(')
    expect(p).toContain('checkAll(trades, verifyServerRecord)')
    const en = JSON.parse(src('src/i18n/en/account.json'))
    expect(en['card.signed']).not.toMatch(/session key/i)
    expect(en['card.signed']).toMatch(/server key \{\{key\}\}/)
  })
})

describe('Profile: the server’s Ed25519 is the only "valid"', () => {
  const pair = keyPair()
  const good = signed(base, pair)

  it('a server-signed record checks out with the server key; an unsigned one is not counted valid', async () => {
    const unsigned = { ...base, id: '45700000-0000-4000-8000-000000000002' }
    const rows = [fromServer(good), fromServer(unsigned)]
    const { verifyServerTrade } = await import('../src/core/imza')
    const r = await checkAll(rows, (t) => verifyServerTrade(t, pair.key, subtle))
    expect(r).toEqual({ ok: 1, total: 2 })
  })

  it('the tamper test changes a server-signed number and the signature fails; untouched it is valid', async () => {
    const t = await tamperCheck(good, pair.key, subtle)
    expect(t.to).toBeCloseTo(good.pnlNetUsd + 1, 6)
    expect(t.verdict).toBe('invalid')
    const other = keyPair()
    expect((await tamperCheck(good, other.key, subtle)).verdict).toBe('unknown-key')
  })

  it('the card names the server key of the newest signed record; none signed → "not signed · the server had no key"', () => {
    const unsigned = { ...base, id: '45700000-0000-4000-8000-000000000003' }
    expect(cardSignatureLine([fromServer(unsigned), fromServer(good)], 'server')).toEqual({ key: 'card.signed', keyId: pair.key.keyId })
    expect(cardSignatureLine([fromServer(unsigned)], 'server')).toEqual({ key: 'terminalScreen:history.unsigned' })
    expect(cardSignatureLine([], 'server')).toEqual({ key: 'card.signed', keyId: '—' })
  })

  it('a server row carries the report card’s own numbers for the stats', () => {
    const row = fromServer(good)
    expect(row).toMatchObject({ id: good.id, pnlNet: good.pnlNetUsd, pnlPct: good.pnlPct, size: good.sizeUsd, closedAt: Date.parse(good.closedAt), mode: 'fun' })
  })
})

describe('Profile: the whole record from GET /sk/terminal/trades, or an honest refusal', () => {
  const page = (ids: string[], next: string | null): ApiResult<TradePage> => ({ ok: true, data: { items: ids.map((id) => ({ ...base, id })), rows: ids.map((id) => ({ ...base, id })), next, monthCostsUsd: 0 } })

  it('follows `next` to the last page, 50 a page', async () => {
    const asked: Array<[number, string | undefined]> = []
    const pages: Record<string, ApiResult<TradePage>> = { '': page(['a', 'b'], 'c1'), c1: page(['c'], 'c2'), c2: page(['d'], null) }
    const r = await fetchFullRecord(async (limit, cursor) => (asked.push([limit, cursor]), pages[cursor ?? '']!))
    expect(r.data?.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(asked).toEqual([[50, undefined], [50, 'c1'], [50, 'c2']])
  })

  it('a later page that fails fails the whole record (OFFLINE is said, nothing is shown in part)', async () => {
    const pages: Record<string, ApiResult<TradePage>> = { '': page(['a'], 'c1'), c1: { ok: false, reason: 'offline' } }
    const r = await fetchFullRecord(async (_l, cursor) => pages[cursor ?? '']!)
    expect(r).toEqual({ data: null, failure: { reason: 'offline' } })
  })

  it('a cursor that comes back again stops the walk instead of looping', async () => {
    let n = 0
    const r = await fetchFullRecord(async () => (n++, page([`x${n}`], 'same')))
    expect(n).toBe(2)
    expect(r.data?.length).toBe(2)
  })

  it('Profile reads the server record when the terminal is the server’s, and says why when it cannot', () => {
    const p = src('src/screens/Profile.tsx')
    expect(p).toContain('useServerRecord()')
    expect(p).toContain("TERMINAL_SOURCE === 'server'")
    expect(p).toContain('serverRefusal(')
    expect(p).toContain("t('terminalScreen:server.asking')")
  })
})

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../src/api/session'
import { PACK_CURRENCIES, parseCosmeticShelf, parsePackOpening, parsePacks, parseWallet } from '../src/api/ekonomi'
import { MARGIN_SHARES, marginShare } from '../src/screens/terminal/OrderPanel'
import { accountLinked, linkWallet, loadPreview, openGiftPack, refresh, strikeForge, useEconomy } from '../src/store/sunucu/ekonomi'
import { copyFromBoard, refreshPrivacy, setServerPrivacy, useServerTerminal } from '../src/store/sunucu/terminal'

// Web-3 · the web after Server-3 (Server `sk` 3eab805d):
//   1. the server's own pure pack rules at that commit build the catalogue the web reads (gift on the Cosmetic Pack);
//   2. KARAR 36: after Apple/Google is connected the wallet is READ AGAIN from GET /sk/wallet — never patched from the
//      link answer, never asked without a session;
//   3. S2-k actions carry the player's choice (identical-item material, the gift pack) and nothing else;
//   4. S2-b' privacy and copy are the server's answer only;
//   5. the margin share keys fill from the server's balance.
// Bodies a store test serves are shaped by the server's types at 3eab805d (held field by field in
// tests/ekonomi-contract.test.ts and tests/terminal-sunucu.test.ts); the catalogue below is the server's own output.

const SHA = 'f7b4404f'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const hasCommit = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const serverFile = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })

const PURE_PACKS = [
  'src/features/sk-paket/paket.rules.ts',
  'src/features/sk-cekirdek/para.rules.ts',
  'src/features/sk-cekirdek/sk.config.ts',
  'src/features/sk-klavye/cosmetics.rules.ts',
  'src/features/sk-klavye/packs.rules.ts',
  'src/features/sk-klavye/dice.rules.ts',
  'src/features/sk-klavye/keyboard.rules.ts',
  'src/features/sk-cekirdek/sha256.rules.ts',
  'src/features/market/coin-kapsami.ts',
]

/* eslint-disable @typescript-eslint/no-explicit-any */
async function serverPackRules(): Promise<any> {
  const dir = join(import.meta.dirname, '..', 'node_modules', '.cache', 'web3-sunucu3', SHA)
  for (const path of PURE_PACKS) {
    let text: string
    try {
      text = serverFile(path)
    } catch {
      continue // a file this commit does not have is simply not imported by the rules
    }
    mkdirSync(join(dir, path, '..'), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  return import(/* @vite-ignore */ join(dir, 'src/features/sk-paket/paket.rules.ts'))
}

const wire = <T>(x: T): unknown => JSON.parse(JSON.stringify(x))
const signIn = (uid = 'u1') => setSession({ uid, token: async () => 'token' })
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

type Call = { method: string; path: string; body: unknown }
function serveBy(route: (c: Call) => Response | Promise<Response>) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const c = { method: init?.method ?? 'GET', path: String(url).replace(/^\/sk-api/, ''), body: init?.body ? JSON.parse(String(init.body)) : null }
      calls.push(c)
      return route(c)
    }),
  )
  return calls
}

// A wallet body with the CuzdanGovdesi fields (cuzdan.service.ts at 3eab805d).
const walletBody = (connected: boolean, usdCents: number) => ({
  connected,
  provider: connected ? 'APPLE' : null,
  connectedAt: connected ? '2026-10-02T10:00:00.000Z' : null,
  deferCount: 0,
  lastDeferredAt: null,
  account: { guest: false, linked: connected },
  starterPack: { usd: 10_000, grantedAt: connected ? '2026-10-02T10:00:00.000Z' : null },
  connectPrompt: { canAsk: !connected, asksLeft: connected ? 0 : 2 },
  balances: { usdCents, gold: 0, h2oCenti: 0, keyUnits: 0 },
  keyboard: { equipped: null },
  activity: [],
})

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  useEconomy.setState({ wallet: undefined, items: undefined, packs: undefined, openings: undefined, cosmetics: undefined, preview: undefined })
})

describe.skipIf(!hasCommit)(`the server's own pack rules at ${SHA} build what the pack screen reads`, () => {
  it('the gift is on the Cosmetic Pack only, available or not as the server says; KEYS prices are left unread', async () => {
    const rules = await serverPackRules()
    const open = parsePacks(wire(rules.paketKatalogu(true)))!
    const used = parsePacks(wire(rules.paketKatalogu(false)))!
    expect(open).not.toBeNull()
    const cosmetic = open.find((p) => p.id === 'cosmetic')!
    const scroll = open.find((p) => p.id === 'scroll')!
    expect(scroll.gift).toBeNull()
    expect(cosmetic.gift).toEqual({ available: true, ...rules.hediyeBedeli() })
    expect(cosmetic.gift!.buyback).toBeLessThan(cosmetic.gift!.valueGold)
    expect(used.find((p) => p.id === 'cosmetic')!.gift?.available).toBe(false)
    // The server prices KEYS too; the web's price object keeps gold and H2O only.
    expect(Object.keys(rules.paketKatalogu(true)[0].price)).toEqual(['gold', 'h2o', 'keys'])
    expect(Object.keys(cosmetic.price)).toEqual([...PACK_CURRENCIES])
  })
})

describe('openings read whatever paid for them; the screen words gold and H2O only', () => {
  const base = { id: 'o1', packId: 'cosmetic', price: 0, chainFee: 0, oddsId: 'x', rarity: 'rare', reward: { type: 'cosmetic', cosmeticId: 'c', name: 'Amber Phosphor', kind: 'keycaps', rarity: 'rare', serial: 3, season: 1 }, roll: { nonce: 1, clientSeed: 'ab', bps: 10, seedHash: 'h', serverSeed: null }, cosmeticRoll: null, buybackUntil: '2026-10-02T10:01:00.000Z', buybackAmount: 170, soldBackAt: null, createdAt: '2026-10-02T10:00:00.000Z' }
  it('a gift opening (gold, gift true) and a KEYS opening from another device both read; an unknown currency does not', () => {
    expect(parsePackOpening({ ...base, currency: 'gold', gift: true })).toMatchObject({ gift: true, currency: 'gold' })
    expect(parsePackOpening({ ...base, currency: 'keys', gift: false })?.currency).toBe('keys')
    expect(parsePackOpening({ ...base, currency: 'sol', gift: false })).toBeNull()
    // An older server (no `gift`) is not a gift.
    expect(parsePackOpening({ ...base, currency: 'h2o' })?.gift).toBe(false)
  })
})

describe('KARAR 36: connecting Apple or Google, then the wallet is read again', () => {
  it('without a session nothing is asked', async () => {
    const spy = vi.fn()
    vi.stubGlobal('fetch', spy)
    expect(await linkWallet('GOOGLE')).toEqual({ ok: false, reason: 'signed-out' })
    await accountLinked()
    expect(spy).not.toHaveBeenCalled()
  })

  it('a link that lands re-reads GET /sk/wallet (and the items and the packs): the screen shows the GET, not the link answer', async () => {
    signIn()
    let walletReads = 0
    const calls = serveBy((c) => {
      if (c.method === 'POST' && c.path === '/sk/wallet/link') return json({ ...walletBody(true, 0), created: true }, 201)
      if (c.path === '/sk/wallet') {
        walletReads += 1
        return json(walletBody(true, 1_000_000))
      }
      return json({ status: 'error', code: 'X' }, 404)
    })
    const r = await linkWallet('APPLE')
    expect(r.ok).toBe(true)
    expect(calls[0]).toEqual({ method: 'POST', path: '/sk/wallet/link', body: { provider: 'APPLE' } })
    expect(walletReads).toBe(1)
    // The starter pack the server granted in the same call shows because the wallet was read again.
    expect(useEconomy.getState().wallet?.data?.balances.usdCents).toBe(1_000_000)
    expect(useEconomy.getState().wallet?.data?.connectPrompt).toEqual({ canAsk: false, asksLeft: 0 })
    expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining(['/sk/forge/items', '/sk/packs']))
  })

  it('a refused link changes nothing on screen and reads nothing', async () => {
    signIn()
    const calls = serveBy(() => json({ status: 'error', code: 'PROVIDER_PROOF_REQUIRED' }, 403))
    const r = await linkWallet('GOOGLE', '2000-01-01')
    expect(r).toMatchObject({ ok: false, reason: 'refused', code: 'PROVIDER_PROOF_REQUIRED' })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.body).toEqual({ provider: 'GOOGLE', birthDate: '2000-01-01' })
    expect(useEconomy.getState().wallet).toBeUndefined()
  })

  it('there is no e-mail way to connect: the call takes APPLE or GOOGLE only', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'src', 'api', 'ekonomi.ts'), 'utf8')
    expect(src).toContain("export const WALLET_PROVIDERS: readonly WalletProvider[] = ['APPLE', 'GOOGLE']")
    expect(src).toContain("export type WalletProvider = 'APPLE' | 'GOOGLE'")
    // Every account sentence on the web that answers ACCOUNT_REQUIRED for a paying gate names Apple or Google.
    const en = (ns: string) => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'src', 'i18n', 'en', `${ns}.json`), 'utf8')) as Record<string, string>
    // Legend's WALLET_REQUIRED reason is the Server's (claim.reasonText, KARAR 84; Blok 119 dropped the web copy).
    for (const [ns, key] of [['account', 'server.accountRequired'], ['appbar', 'guide.replay.code.ACCOUNT_REQUIRED'], ['growth', 'claim.code.ACCOUNT_REQUIRED']] as const)
      expect(en(ns)[key], `${ns}:${key}`).toBe('Connect your account with Apple or Google first.')
    expect(en('growth')['invite.linkRequired']).toMatch(/Apple or Google/)
    for (const ns of ['account', 'appbar', 'growth', 'legend', 'wallet', 'packs', 'forge'])
      for (const [k, v] of Object.entries(en(ns)))
        // No sentence offers e-mail as the way to connect ("connect … with e-mail", "link your e-mail").
        for (const sentence of v.split(/(?<=[.!?])\s+/)) expect(/\b(link|connect)\b[^.]*\b(with|your)\b[^.]*e-?mail/i.test(sentence), `${ns}:${k}`).toBe(false)
  })

  it('a wallet from an older server (no connectPrompt) still reads; a broken one is malformed', () => {
    const { connectPrompt: _c, ...older } = walletBody(false, 0)
    expect(parseWallet(older)?.connectPrompt).toBeNull()
    expect(parseWallet({ ...walletBody(false, 0), connectPrompt: { canAsk: 'yes' } })).toBeNull()
  })
})

describe('S2-k actions carry the player’s choice', () => {
  it('a strike on an identical item sends copy:false + materialId, and its retry keeps both and the same id', async () => {
    signIn()
    const calls = serveBy(() => Promise.reject(new TypeError('network')))
    expect(await strikeForge('kb-1', false, 'kb-2')).toEqual({ ok: false, reason: 'offline' })
    expect(calls).toHaveLength(2)
    const [a, b] = calls.map((c) => c.body as Record<string, unknown>)
    expect(a).toMatchObject({ keyboardId: 'kb-1', boost: false, copy: false, materialId: 'kb-2' })
    expect(b).toEqual(a)
    // A Copy Scroll strike sends no material at all.
    calls.length = 0
    await strikeForge('kb-1', true)
    expect(calls[0]!.body).toMatchObject({ copy: true })
    expect((calls[0]!.body as Record<string, unknown>).materialId).toBeUndefined()
  })

  it('the preview is asked per material: another material is another question', async () => {
    signIn()
    const calls = serveBy(() => json({ status: 'error', code: 'X' }, 503))
    await loadPreview('kb-1', true, 'copy')
    await loadPreview('kb-1', true, 'kb-2')
    expect(calls.map((c) => c.path)).toEqual(['/sk/forge/preview/kb-1?boost=1&copy=1', '/sk/forge/preview/kb-1?boost=1&copy=0&material=kb-2'])
    expect(useEconomy.getState().preview?.key).toBe('kb-1:1:kb-2')
  })

  it('the gift pack opens as { packId: cosmetic, gift: true } with no currency; GIFT_PACK_USED re-reads the catalogue', async () => {
    signIn()
    const calls = serveBy((c) => (c.method === 'POST' ? json({ status: 'error', code: 'GIFT_PACK_USED' }, 409) : json([])))
    const r = await openGiftPack()
    expect(r).toMatchObject({ ok: false, code: 'GIFT_PACK_USED' })
    const body = calls[0]!.body as Record<string, unknown>
    expect(body).toMatchObject({ packId: 'cosmetic', gift: true })
    expect(body.currency).toBeUndefined()
    expect(String(body.openingId)).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    expect(calls.slice(1).map((c) => c.path)).toEqual(['/sk/packs'])
  })

  it('the cosmetics shelf asks the session’s own items, SK_COSMETIC only; a variant the catalogue lacks is a name only', async () => {
    signIn('player-7')
    const calls = serveBy(() =>
      json({
        data: [
          { id: 'ui1', itemCode: 'SK_COSMETIC', quantity: 1, level: 4, name: 'Amber Phosphor', sk: { kind: 'COSMETIC', cosmeticId: 'amber-phosphor', name: 'Amber Phosphor', rarity: 'rare', cosmeticKind: 'keycaps', serial: 4 } },
          { id: 'ui2', itemCode: 'SK_COSMETIC', quantity: 1, level: 9, name: 'Keyboard Cosmetic', sk: { kind: 'COSMETIC', cosmeticId: null, name: 'Keyboard Cosmetic', rarity: null, cosmeticKind: null, serial: 9 } },
        ],
        cursor: 'c',
        limit: 100,
      }),
    )
    await refresh('cosmetics')
    expect(decodeURIComponent(calls[0]!.path)).toBe('/users/player-7/items?query=item.itemCode==SK_COSMETIC&limit=100')
    const shelf = useEconomy.getState().cosmetics?.data
    expect(shelf?.items.map((c) => [c.name, c.rarity, c.kind, c.serial])).toEqual([['Amber Phosphor', 'rare', 'keycaps', 4], ['Keyboard Cosmetic', null, null, 9]])
    expect(shelf?.more).toBe(false)
    // A row that is not an SK cosmetic, or has no `sk` view, is not the contract.
    expect(parseCosmeticShelf({ data: [{ id: 'x', itemCode: 'SK_KEYBOARD', quantity: 1, sk: { kind: 'KEYBOARD' } }] })).toBeNull()
    expect(parseCosmeticShelf({ data: [{ id: 'x', itemCode: 'SK_COSMETIC', quantity: 1 }] })).toBeNull()
  })
})

describe("S2-b' privacy and copy are the server's answer", () => {
  it('without a session nothing is asked', async () => {
    const spy = vi.fn()
    vi.stubGlobal('fetch', spy)
    await refreshPrivacy()
    expect(await setServerPrivacy({ hideLive: true })).toEqual({ ok: false, reason: 'signed-out' })
    expect(await copyFromBoard('u2')).toEqual({ ok: false, reason: 'signed-out' })
    expect(spy).not.toHaveBeenCalled()
  })

  it('a switch shows the new state only after the server wrote it; a refusal leaves the old one', async () => {
    signIn()
    let stored = { hideLive: false, blockCopy: false }
    const calls = serveBy((c) => {
      if (c.method === 'PUT') {
        stored = { ...stored, ...(c.body as object) }
        return json(stored)
      }
      return json(stored)
    })
    await refreshPrivacy()
    expect(useServerTerminal.getState().privacy).toEqual({ data: { hideLive: false, blockCopy: false } })
    await setServerPrivacy({ blockCopy: true })
    expect(calls.at(-1)).toEqual({ method: 'PUT', path: '/sk/terminal/privacy', body: { blockCopy: true } })
    expect(useServerTerminal.getState().privacy?.data).toEqual({ hideLive: false, blockCopy: true })
    serveBy(() => json({ status: 'error', code: 'ACCOUNT_REQUIRED' }, 409))
    const r = await setServerPrivacy({ hideLive: true })
    expect(r).toMatchObject({ ok: false, code: 'ACCOUNT_REQUIRED' })
    expect(useServerTerminal.getState().privacy?.data).toEqual({ hideLive: false, blockCopy: true })
  })

  it('copy asks the server and returns its market and side; a 404 PLAYER_NOT_FOUND keeps its code', async () => {
    signIn()
    serveBy(() => json({ marketId: 'ETH', side: 'short', from: { id: 'u2', handle: 'neo' }, keyboard: { id: null, name: "Satoshi's Keyboard Standard +0", tier: 'standard', plus: 0, leverage: 1, serial: null, legend: false, trialEndsAt: null } }))
    expect(await copyFromBoard('u2')).toMatchObject({ ok: true, data: { marketId: 'ETH', side: 'short', from: { handle: 'neo' } } })
    serveBy(() => json({ status: 'error', code: 'PLAYER_NOT_FOUND' }, 404))
    expect(await copyFromBoard('nobody')).toMatchObject({ ok: false, reason: 'closed', code: 'PLAYER_NOT_FOUND' })
  })
})

describe('First Strike in the record: the real costs, marked as the gift (no fee forgiveness, KARAR 3 + 10)', () => {
  it('the server record table always shows the cost total; "gifted" is a note beside it, never a replacement', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'src', 'screens', 'terminal', 'TradeHistory.tsx'), 'utf8')
    const server = src.slice(src.indexOf('function ServerTradeHistory('))
    expect(server).toMatch(/<td className="py-1\.5 text-right">\s*\{fmtUsd\(trade\.costs\.total, currentLang\(\)\)\}\s*\{trade\.costsGifted && /)
    expect(server).not.toMatch(/costsGifted \?/)
    expect(server).toContain("trade.source === 'first-strike'")
  })
})

describe('the margin share keys fill from the server balance', () => {
  it('10 · 25 · 50 % · MAX of the virtual dollars, floored to the cent', () => {
    expect([...MARGIN_SHARES]).toEqual([0.1, 0.25, 0.5, 1])
    expect(MARGIN_SHARES.map((f) => marginShare(1_234_567, f))).toEqual(['1234.56', '3086.41', '6172.83', '12345.67'])
    expect(marginShare(0, 1)).toBe('0')
  })

  it('the server order panel draws the keys only when the server gave a balance, and reads it from /sk/wallet', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'src', 'screens', 'terminal', 'OrderPanel.tsx'), 'utf8')
    const server = src.slice(src.indexOf('function ServerOrderPanel('))
    expect(server).toContain('const { balances } = useServerBalances()')
    expect(server).toMatch(/\{balances &&\s+MARGIN_SHARES\.map/)
    // No local balance reaches the server panel.
    expect(server).not.toMatch(/useGame\(\(s\) => s\.balances/)
  })
})

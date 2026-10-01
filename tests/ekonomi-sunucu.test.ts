import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { commitSeed, randomSeedHex, rollBps } from '@ch/sk-core/rules/dice'
import { setSession } from '../src/api/session'
import type { DiceRoll, ForgeLogEntry, PackOpening } from '../src/api/ekonomi'
import {
  changeClientSeed,
  checkRevealedRolls,
  hotStreak,
  loadPreview,
  openPack,
  refresh,
  sellBackOpen,
  sellBackPack,
  strikeForge,
  useEconomy,
  validClientSeed,
} from '../src/store/sunucu/ekonomi'

// W5 economy store: every number comes from the server, nothing is asked without a session, and an action that
// gets no answer is sent once more with the same id (one strike, one charge).

const FIXTURES = join(import.meta.dirname, 'fixtures', 'sk-api')
const recorded = (name: string) => JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as { status: number; body: unknown }
const serve = (name: string) => {
  const r = recorded(name)
  const spy = vi.fn(async () => new Response(JSON.stringify(r.body), { status: r.status }))
  vi.stubGlobal('fetch', spy)
  return spy
}
const signIn = (uid = 'u1') => setSession({ uid, token: async () => 'token' })

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
})

describe('no session: nothing is asked, every action is signed out', () => {
  it('actions and refreshes make no request', async () => {
    const spy = vi.fn()
    vi.stubGlobal('fetch', spy)
    expect(await strikeForge('k', true)).toEqual({ ok: false, reason: 'signed-out' })
    expect(await openPack('scroll', 'gold')).toEqual({ ok: false, reason: 'signed-out' })
    expect(await sellBackPack('o')).toEqual({ ok: false, reason: 'signed-out' })
    expect(await changeClientSeed('abcdef12')).toEqual({ ok: false, reason: 'signed-out' })
    await refresh('wallet')
    await loadPreview('k', true)
    expect(spy).not.toHaveBeenCalled()
    expect(useEconomy.getState().wallet).toBeUndefined()
    expect(useEconomy.getState().preview?.answer).toEqual({ data: null, failure: { reason: 'signed-out' } })
  })
})

describe('with a session, the server decides', () => {
  it('the recorded 401 of /sk/wallet leaves the wallet signed out, with no balances', async () => {
    signIn()
    serve('sk-wallet')
    await refresh('wallet')
    expect(useEconomy.getState().wallet).toEqual({ data: null, failure: { reason: 'signed-out', code: 'INVALID_CREDENTIAL' } })
  })

  it('a closed surface (404) is closed, not empty and not zero', async () => {
    signIn()
    serve('fun-web')
    await refresh('items')
    expect(useEconomy.getState().items?.failure?.reason).toBe('closed')
    expect(useEconomy.getState().items?.data).toBeNull()
  })

  it('no answer is OFFLINE', async () => {
    signIn()
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('network'))))
    await refresh('packs')
    expect(useEconomy.getState().packs).toEqual({ data: null, failure: { reason: 'offline' } })
  })

  it('a strike with no answer is sent once more with the same strikeId (the server answers the first result again)', async () => {
    signIn()
    const bodies: unknown[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        bodies.push(init?.body ? JSON.parse(String(init.body)) : null)
        throw new TypeError('network')
      }),
    )
    const r = await strikeForge('kb-1', true)
    expect(r).toEqual({ ok: false, reason: 'offline' })
    expect(bodies).toHaveLength(2)
    const [a, b] = bodies as Array<{ strikeId: string; keyboardId: string; boost: boolean; copy: boolean }>
    expect(a).toEqual(b)
    expect(a!.strikeId).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    expect(a).toMatchObject({ keyboardId: 'kb-1', boost: true, copy: true })
  })

  it('a pack opening likewise; a refused one (4xx) is not sent again', async () => {
    signIn()
    const bodies: Array<{ openingId: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body)))
        throw new TypeError('network')
      }),
    )
    await openPack('cosmetic', 'h2o')
    expect(bodies).toHaveLength(2)
    expect(bodies[0]!.openingId).toBe(bodies[1]!.openingId)
    // A refusal is an answer: the recorded 401 is signed out once, not sent again as if nothing came back.
    const spy = serve('sk-wallet')
    expect(await openPack('scroll', 'gold')).toMatchObject({ ok: false, reason: 'signed-out' })
    expect(spy.mock.calls.filter((c) => String((c as unknown[])[0]).endsWith('/sk/packs/open'))).toHaveLength(1)
  })

  it("another player's session forgets everything the last one saw", async () => {
    signIn('a')
    serve('sk-wallet')
    await refresh('wallet')
    expect(useEconomy.getState().wallet).toBeDefined()
    signIn('b')
    expect(useEconomy.getState()).toEqual({})
  })
})

describe('client seed, hot anvil, sell-back window', () => {
  it("the player's seed follows the server's rule: 8–64 hex", () => {
    expect(validClientSeed('abcdef12')).toBe(true)
    expect(validClientSeed('ABCDEF12')).toBe(true)
    expect(validClientSeed('abc')).toBe(false)
    expect(validClientSeed('xyz-1234')).toBe(false)
    expect(validClientSeed('a'.repeat(65))).toBe(false)
  })

  it('hot = successful strikes at the head of the record', () => {
    const e = (success: boolean) => ({ success }) as ForgeLogEntry
    expect(hotStreak([e(true), e(true), e(false), e(true)])).toBe(2)
    expect(hotStreak([e(false), e(true)])).toBe(0)
    expect(hotStreak(null)).toBe(0)
  })

  it('sell-back: only the latest opening, not sold back, before the server time it ends', () => {
    const o = { id: 'o1', soldBackAt: null, buybackUntil: '2026-10-01T00:01:00.000Z' } as PackOpening
    const end = Date.parse(o.buybackUntil)
    expect(sellBackOpen(o, 'o1', end - 1)).toBe(true)
    expect(sellBackOpen(o, 'o1', end)).toBe(false)
    expect(sellBackOpen(o, 'o2', end - 1)).toBe(false)
    expect(sellBackOpen({ ...o, soldBackAt: '2026-10-01T00:00:30.000Z' }, 'o1', end - 1)).toBe(false)
  })
})

describe('verifiable dice: the web recomputes, it does not trust', () => {
  // A real commit and real rolls made with the same HMAC the server uses (tests/ekonomi-contract.test.ts pins that).
  const { serverSeed, hash } = commitSeed(randomSeedHex(32))
  const roll = (nonce: number, revealed: boolean): DiceRoll => ({ nonce, clientSeed: 'abcdef12', bps: rollBps(serverSeed, 'abcdef12', nonce), seedHash: hash, serverSeed: revealed ? serverSeed : null })

  it('revealed rolls check out; a secret seed is not counted', () => {
    expect(checkRevealedRolls([roll(1, true), roll(2, false)], [])).toEqual({ checked: 1, valid: 1 })
    expect(checkRevealedRolls([roll(1, false), roll(2, false)], [{ id: 's', serverSeed, hash, revealedAt: '', nonceCount: 20 }])).toEqual({ checked: 2, valid: 2 })
  })

  it('a roll changed by one basis point fails, and so does a seed that is not the committed one', () => {
    expect(checkRevealedRolls([{ ...roll(3, true), bps: roll(3, true).bps + 1 }], [])).toEqual({ checked: 1, valid: 0 })
    expect(checkRevealedRolls([{ ...roll(3, true), serverSeed: randomSeedHex(32) }], [])).toEqual({ checked: 1, valid: 0 })
  })
})

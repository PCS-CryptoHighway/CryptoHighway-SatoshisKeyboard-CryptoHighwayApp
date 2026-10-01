import { afterAll, describe, expect, it, vi } from 'vitest'

// KARAR 21 · W8, "product" project (generators off, as in a build). The M4 games with nobody signed in — today's web:
// not one request, not one socket, from any M4 action. Other players (boards, opponents, seats) appear only with a
// session AND the server crowd source; your own runs only need the session.

const fetchSpy = vi.fn(async () => {
  throw new Error('no request may leave without a session')
})
vi.stubGlobal('fetch', fetchSpy)
const sockets = vi.fn()
vi.stubGlobal(
  'WebSocket',
  class {
    constructor() {
      sockets()
    }
  },
)

afterAll(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('M4 games with the server crowd switched on and nobody signed in', async () => {
  vi.stubEnv('VITE_SK_CROWD', 'server')
  vi.resetModules()
  const m4 = await import('../src/store/sunucu/m4')
  const { startServerRun, submitRun } = await import('../src/games/btcfall/gonderim')
  const { emptyLedger } = await import('../src/games/btcfall/ledger')

  it('nobody is signed in: no own games, no other players', () => {
    expect(m4.m4Own(null)).toBe(false)
    expect(m4.m4Crowd(null)).toBe(false)
  })

  it('every M4 action answers signed-out without a request', async () => {
    const answers = await Promise.all([
      m4.startLaser(),
      m4.finishLaser('r', { hits: [], misses: [], powers: [], endedMs: 45_000 }),
      m4.startFocus(180, 'BTC'),
      m4.focusPower('s', 'i'),
      m4.endFocus('s'),
      m4.equipLfk('i', true),
      m4.startMergeFall(),
      m4.finishMergeFall('g', [{ i: 0, col: 2 }]),
      m4.joinQueue(60),
      m4.leaveQueue(),
      m4.forfeitDuel('d'),
      m4.joinRoyale(),
      m4.leaveRoyale(),
      submitRun('m', emptyLedger('s', 0), { wallInnerX: 1 }),
    ])
    for (const a of answers) expect(a).toMatchObject({ ok: false, reason: 'signed-out' })
    expect(await startServerRun()).toBeNull()
    const trade = await m4.matchTrade('d', 'BTC', 'long', null, 1000)
    expect(trade.opened).toMatchObject({ ok: false, reason: 'signed-out' })
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(sockets).not.toHaveBeenCalled()
  })

  it('a session with the server crowd: own games and other players', () => {
    expect(m4.m4Own('u')).toBe(true)
    expect(m4.m4Crowd('u')).toBe(true)
  })
})

describe('M4 games with the crowd closed (the build default)', async () => {
  vi.unstubAllEnvs()
  vi.resetModules()
  const m4 = await import('../src/store/sunucu/m4')

  it('a session plays its own server games but sees no other player (KARAR 21: nobody but you)', () => {
    expect(m4.m4Own('u')).toBe(true)
    expect(m4.m4Crowd('u')).toBe(false)
  })
})

import { afterAll, describe, expect, it, vi } from 'vitest'

// KARAR 21 · H, "product" project (generators off, as in a build): the crowd source switched to 'server' by the build
// switch, with no signed-in player — today's web. Nothing may appear: no count, no row, no message, no market, and
// not one request for anything that needs a player. A request would only bring a 401; a row could only be invented.

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})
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

vi.stubEnv('VITE_SK_CROWD', 'server')
vi.resetModules()
const { SIM_CROWD } = await import('@ch/sk-core/rules/crowd')
const { CROWD_SOURCE, crowdCount, funBoardView, laneBoardView, startCrowdPresence, useCrowd } = await import('../src/store/crowd')
const { holdPoll } = await import('../src/api/poll')
const { fetchFunBoard, fetchLaneBoard, fetchEvents } = await import('../src/api/sk')
const { sendChat, useChat } = await import('../src/store/chatRuntime')
const { buyServerEvent } = await import('../src/store/events')
const { useSocket } = await import('../src/api/ws')

afterAll(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('KARAR 21 with the server as crowd source and nobody signed in', () => {
  it('runs with the generators off and the server source open', () => {
    expect(SIM_CROWD).toBe(false)
    expect(CROWD_SOURCE).toBe('server')
  })

  it('holds presence without opening a socket, and shows no count', () => {
    const stop = startCrowdPresence()
    expect(sockets).not.toHaveBeenCalled()
    expect(useSocket.getState().status).toBe('idle')
    expect(crowdCount()).toBeNull()
    stop()
  })

  it('boards answer "signed out" without a request, and draw as no board', async () => {
    const results: unknown[] = []
    const stops = [
      holdPoll('t:fun', 5_000, fetchFunBoard, (r) => results.push(r), true),
      holdPoll('t:lane', 5_000, (s) => fetchLaneBoard('play', 'today', s), (r) => results.push(r), true),
      holdPoll('t:events', 5_000, fetchEvents, (r) => results.push(r), true),
    ]
    await new Promise((r) => setTimeout(r, 20))
    stops.forEach((s) => s())
    expect(results).toEqual([
      { ok: false, reason: 'signed-out' },
      { ok: false, reason: 'signed-out' },
      { ok: false, reason: 'signed-out' },
    ])
    expect(funBoardView(null, null)).toEqual({ rows: [], you: null, total: null })
    expect(laneBoardView(null)).toEqual({ rows: [], you: null, total: null })
    expect(useCrowd.getState().online).toBeNull()
  })

  it('chat takes no message and shows none; a market takes no stake', async () => {
    expect(sendChat('gm')).toBe('no-wallet')
    expect(useChat.getState().messages).toEqual([])
    expect(await buyServerEvent('crypto-line-BTC-1', 'yes', 10)).toBe('signed-out')
  })

  it('not one request and not one socket left the page', () => {
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(sockets).not.toHaveBeenCalled()
  })
})

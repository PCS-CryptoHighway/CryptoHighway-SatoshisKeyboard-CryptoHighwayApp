import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

// H · the api layer against the running local game server (http://localhost:3000): GET only, plus one socket whose
// token the server refuses. Nothing is written to the server or its database. When the server does not answer, every
// test here is skipped and counted as not measured, never as passed.

const LOCAL = 'http://localhost:3000'
const LIVE = await fetch(`${LOCAL}/sk/time`, { signal: AbortSignal.timeout(1_500) })
  .then((r) => r.ok)
  .catch(() => false)

vi.stubEnv('VITE_SK_API_BASE', LOCAL)
vi.resetModules()
const { apiGet } = await import('../src/api/client')
const { fetchBootstrap, fetchKlines, fetchServerTime, fetchSourceTrail, fetchFunBoard, parseFunBoard } = await import('../src/api/sk')
const { offsetFrom } = await import('../src/api/sync')
const { fetchCandles } = await import('../src/sim/candles')
const { setSession } = await import('../src/api/session')
const { onFrame, useSocket } = await import('../src/api/ws')
const { perfRecord } = await import('../src/api/telemetry')

afterAll(() => {
  setSession(null)
  vi.unstubAllEnvs()
})

async function until(check: () => boolean, ms: number): Promise<boolean> {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (check()) return true
    await new Promise((r) => setTimeout(r, 50))
  }
  return check()
}

describe.skipIf(!LIVE)('local server 3000: public answers', () => {
  // This one compares two real clocks; under the shifted test clock (tests/setup/saat.ts, SK_TEST_NOW) it measures
  // nothing → skipped, counted as not measured (Blok 135).
  it.skipIf(!!process.env.SK_TEST_NOW)('the server clock, measured with half the round trip, agrees with this machine', async () => {
    const sentAt = Date.now()
    const r = await fetchServerTime()
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(Math.abs(offsetFrom(r.data, sentAt, Date.now()))).toBeLessThan(2_000)
  })

  it('bootstrap flags and the source trail', async () => {
    const boot = await fetchBootstrap()
    expect(boot.ok && boot.data.globalFlags.SK_BOOTSTRAP_ENABLED).toBe(true)
    const trail = await fetchSourceTrail()
    expect(trail.ok).toBe(true)
    if (trail.ok) expect(trail.data.kayitlar.length).toBeGreaterThan(100)
  })

  it('chart history is real klines for a coin the server lists, and refused for one it does not', async () => {
    const k = await fetchKlines('BTC', '1m', 30)
    expect(k.ok).toBe(true)
    if (k.ok) expect(k.data.candles).toHaveLength(30)
    expect(await fetchKlines('XXX', '1m', 5)).toMatchObject({ ok: false, reason: 'refused', status: 400, code: 'VALIDATION_ERROR' })
    const candles = await fetchCandles('BTCUSDT', 30)
    expect(candles).toHaveLength(30)
    for (const c of candles!) expect(c.time % 60).toBe(0)
  })
})

describe.skipIf(!LIVE)('local server 3000: a player the server does not accept', () => {
  it('HTTP: no session → not asked; a refused token → 401 → signed out after one fresh token', async () => {
    setSession(null)
    expect(await fetchFunBoard()).toEqual({ ok: false, reason: 'signed-out' })
    const asked: boolean[] = []
    setSession({ uid: 'not-a-player', token: async (force) => (asked.push(force), 'not-a-firebase-token') })
    expect(await apiGet('/sk/terminal/board', parseFunBoard, { auth: true })).toMatchObject({ ok: false, reason: 'signed-out', status: 401 })
    expect(asked).toEqual([false, true])
    setSession(null)
  })

  it('socket: refused twice (1008), then signed out with no retry loop', async () => {
    setSession({ uid: 'not-a-player', token: async () => 'not-a-firebase-token' })
    const frames: unknown[] = []
    const stop = onFrame('onlineCount', (p) => frames.push(p))
    const statuses: string[] = []
    const unsub = useSocket.subscribe((s) => statuses.push(s.status))
    const reached = await until(() => useSocket.getState().status === 'signed-out', 8_000)
    expect(statuses, statuses.join(' → ')).toContain('reconnecting')
    expect(reached).toBe(true)
    expect(frames).toEqual([])
    // Signed out stays signed out: nothing reopens it until the session changes.
    await new Promise((r) => setTimeout(r, 1_500))
    expect(useSocket.getState().status).toBe('signed-out')
    unsub()
    stop()
    setSession(null)
    expect(useSocket.getState().status).toBe('idle')
  }, 15_000)
})

// W8: the record the telemetry would send, checked by the server's own schema (Server checkout, ui-log.schema.ts).
const SCHEMA = join(import.meta.dirname, '..', '..', 'Server', 'src', 'features', 'ui-log', 'ui-log.schema.ts')

describe.skipIf(!existsSync(SCHEMA))("telemetry record against the server's own body schema", () => {
  it('passes the strict schema and its PII gate; nothing else is sent', async () => {
    const { markInput } = await import('../src/core/input-latency')
    vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => cb(16))
    for (let i = 0; i < 25; i++) markInput({ type: 'pointerdown', timeStamp: i % 5 } as unknown as Event)
    vi.unstubAllGlobals()
    const record = perfRecord()
    expect(record).not.toBeNull()
    const { createUiLogRequestSchema } = (await import(/* @vite-ignore */ SCHEMA)) as { createUiLogRequestSchema: { safeParse: (v: unknown) => { success: boolean; error?: unknown } } }
    const parsed = createUiLogRequestSchema.safeParse({ body: record })
    expect(parsed.error).toBeUndefined()
    expect(parsed.success).toBe(true)
    expect(Object.keys(record!).sort()).toEqual(['appVersion', 'locale', 'message', 'meta', 'url', 'userAgent'])
  })
})

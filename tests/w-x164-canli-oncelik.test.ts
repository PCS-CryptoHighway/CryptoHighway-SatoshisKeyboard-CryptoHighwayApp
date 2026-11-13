// X164-web — the iOS X157 rule ("a REST/poll answer does not overwrite a fresh WS price", sk 17ca8332,
// tools/numbers/x157_canli_oncelik_guard.py) measured on the web: NOT NEEDED, and copying it would hurt.
// iOS: `/market/tickers` is CoinGecko behind a 30 s server cache, so its price is older than the socket's and sent the
// price back 18-22 times in 70 s. Web: the only REST price is `/market/prices` — the same Binance stream the socket
// carries — and src/api/priceFeed.ts does not poll at all while the socket delivered within POLL_MS × 2 = 2 s.
// Measured (karne/web/w-x164/olcum, real priceFeed + the local server's own frames + real polls, 300 s each):
//   natural   585 frames · 1 poll (the opening one) · 0 poll writes onto a fresh coin · 0 overwrites
//   gaps      3 s socket silence every 15 s: 36 polls · 117 writes onto a coin whose frame was ≤ 5 s old:
//             26 same price · 91 NEWER than the frame · 0 older · 0 polls with a frame arriving in flight
// The iOS 5 s rule would have refused those 91 newer prices. So the web keeps its own rule, pinned here on the iOS
// probe's cases (same ages, the web's answers) plus the 2 s boundary:
//   C1 whether a poll is sent at "now", given the last socket frame's time (iOS YAZAR vectors + 1.999 / 2.0 s).
//   C2 the poll answer passes through unchanged (no 5 s refusal): a newer server price reaches the feed.
//   C3 the measurement records hold what this header says.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const ws = vi.hoisted(() => ({ handler: null as null | ((p: unknown) => void) }))
vi.mock('../src/api/ws', () => ({
  onFrame: (_type: string, h: (p: unknown) => void) => {
    ws.handler = h
    return () => void (ws.handler = null)
  },
}))

const T0 = 1_794_541_000_000 // the iOS probe's T0 (1_794_541_000 s), in ms
// iOS x157_canli_oncelik_guard.py YAZAR (son WS an, şimdi) in seconds → here ms; then the web's own 2 s boundary.
const CASES: Array<{ name: string; frame: number | null; now: number; ios: boolean; web: boolean }> = [
  { name: 'no socket frame yet', frame: null, now: T0, ios: true, web: true },
  { name: 'frame 0 s old', frame: T0, now: T0, ios: false, web: false },
  { name: 'frame 4.999 s old', frame: T0, now: T0 + 4_999, ios: false, web: true },
  { name: 'frame 5.0 s old', frame: T0, now: T0 + 5_000, ios: false, web: true },
  { name: 'frame 5.001 s old', frame: T0, now: T0 + 5_001, ios: true, web: true },
  { name: 'frame 30 s old', frame: T0, now: T0 + 30_000, ios: true, web: true },
  { name: 'frame from the future (clock skew)', frame: T0 + 1_000, now: T0, ios: false, web: false },
  { name: 'frame 1.999 s old (web boundary)', frame: T0, now: T0 + 1_999, ios: false, web: false },
  { name: 'frame 2.0 s old (web boundary)', frame: T0, now: T0 + 2_000, ios: false, web: true },
]

type Fetched = { at: number }
async function setup(answer: () => Record<string, number>) {
  vi.resetModules()
  ws.handler = null
  const fetched: Fetched[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    fetched.push({ at: Date.now() })
    expect(String(url)).toContain('/market/prices')
    return new Response(JSON.stringify({ success: true, data: answer() }), { status: 200, headers: { 'content-type': 'application/json' } })
  })
  const feed = await import('../src/api/priceFeed')
  return { feed, fetched }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('C1 · is a poll sent now? (iOS X157 probe ages, web answers)', () => {
  for (const c of CASES) {
    it(`${c.name}: web ${c.web ? 'polls' : 'waits'} (iOS ${c.ios ? 'writes' : 'refuses'})`, async () => {
      // The poll timer ticks every second from `start`; start 3 s before `now` so one tick lands exactly on `now`.
      const start = c.now - 3_000
      vi.useFakeTimers({ now: Math.min(start, c.frame ?? start) - 10_000, toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] })
      const { feed, fetched } = await setup(() => ({ BTC: 1 }))
      vi.setSystemTime(start)
      const stop = feed.subscribeServerPrices(() => {})
      await vi.advanceTimersByTimeAsync(0)
      if (c.frame != null) {
        // Deliver the frame at its own time, then come back to the tick schedule.
        vi.setSystemTime(c.frame)
        ws.handler!({ prices: { BTC: 2 } })
        vi.setSystemTime(start)
      }
      fetched.length = 0
      await vi.advanceTimersByTimeAsync(3_000)
      stop()
      expect(fetched.some((f) => f.at === c.now), JSON.stringify(fetched)).toBe(c.web)
    })
  }
})

describe('C2 · the poll answer passes through (no 5 s refusal)', () => {
  it('after 2 s of socket silence a newer server price reaches the listener, though the frame is under 5 s old', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] })
    let server = 100
    const { feed } = await setup(() => ({ BTC: server }))
    const heard: Array<{ at: number; price: number; partial: boolean }> = []
    const stop = feed.subscribeServerPrices((p, partial) => p && heard.push({ at: Date.now() - T0, price: p.BTC!, partial }))
    await vi.advanceTimersByTimeAsync(0)
    ws.handler!({ prices: { BTC: 101 } }) // frame at +0
    server = 102 // the exchange moved; the socket went quiet
    await vi.advanceTimersByTimeAsync(3_000)
    stop()
    const afterFrame = heard.filter((h) => h.at >= 0 && !h.partial && h.price === 102)
    expect(heard.find((h) => h.partial)?.price).toBe(101)
    expect(afterFrame.length).toBeGreaterThan(0)
    expect(afterFrame[0]!.at).toBeLessThan(5_000) // reached while the frame was still "fresh" by the iOS clock
  })
})

describe('C3 · the measurement records', () => {
  const rec = (f: string) => JSON.parse(readFileSync(join(ROOT, 'karne/web/w-x164/olcum', f), 'utf8'))
  it('natural flow: no poll write onto a fresh coin, no overwrite', () => {
    const r = rec('canli-dogal.json')
    expect(r.sure_sn).toBe(300)
    expect(r.kare).toBeGreaterThan(300)
    expect([r.yoklamaTazeyeYazdi, r.ezme, r.sinif.eski]).toEqual([0, 0, 0])
  })
  it('with socket gaps: the poll takes over and hands back; never an older price', () => {
    const r = rec('canli-bosluk.json')
    expect(r.sure_sn).toBe(300)
    expect(r.bosluk).toMatchObject({ her: 15, sn: 3 })
    expect(r.yoklamaIstegi).toBeGreaterThan(20)
    expect(r.sinif.eski).toBe(0)
    expect(r.sinif.yeni).toBeGreaterThan(0)
    expect(r.sinif.ayni + r.sinif.yeni + r.sinif.eski + r.sinif.belirsiz).toBe(r.yoklamaTazeyeYazdi)
  })
})

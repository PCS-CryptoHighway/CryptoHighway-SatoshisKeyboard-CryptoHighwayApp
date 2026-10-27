// Web Blok 518-d1 · the "seen" contract of GET /sk/train/sinyaller (Server sinyal.service.ts (2)): the read stamps the
// offer seen, so it is made only while the signal view is up and the tab is visible. Behaviour, on fake timers:
//   S1 hidden → no read · S2 back to visible → one read at once · S3 a codeless 404 (module closed) → no second read
//   S4 unmount → no read and no pending timer · S5 hidden while waiting → the wait is cancelled
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fetchOpenSignals = vi.fn()
vi.mock('../src/api/train', async (orig) => ({ ...(await orig<typeof import('../src/api/train')>()), fetchOpenSignals: () => fetchOpenSignals() }))
vi.mock('../src/api/session', async (orig) => ({ ...(await orig<typeof import('../src/api/session')>()), getSession: () => ({ uid: 'u' }) }))

const { pollOpenSignals } = await import('../src/store/sunucu/train')

function fakeDoc(state: 'visible' | 'hidden') {
  const listeners = new Set<() => void>()
  return {
    visibilityState: state as DocumentVisibilityState,
    addEventListener: (_: string, f: () => void) => void listeners.add(f),
    removeEventListener: (_: string, f: () => void) => void listeners.delete(f),
    set(s: 'visible' | 'hidden') {
      this.visibilityState = s
      for (const f of [...listeners]) f()
    },
  }
}
const asDoc = (d: ReturnType<typeof fakeDoc>) => d as unknown as Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>
const OK = { ok: true, data: [] }
const CLOSED = { ok: false, reason: 'closed', status: 404 }
const wait = () => 5

beforeEach(() => {
  vi.useFakeTimers()
  fetchOpenSignals.mockReset()
  fetchOpenSignals.mockResolvedValue(OK)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the signal read follows the tab', () => {
  it('S1 hidden: no read, however long it waits', async () => {
    const stop = pollOpenSignals(asDoc(fakeDoc('hidden')), wait, () => {})
    await vi.advanceTimersByTimeAsync(120_000)
    expect(fetchOpenSignals).toHaveBeenCalledTimes(0)
    stop()
  })
  it('S2 back to visible: one read at once', async () => {
    const doc = fakeDoc('hidden')
    const stop = pollOpenSignals(asDoc(doc), wait, () => {})
    doc.set('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchOpenSignals).toHaveBeenCalledTimes(1)
    stop()
  })
  it('S3 module closed (codeless 404): no second read', async () => {
    fetchOpenSignals.mockResolvedValue(CLOSED)
    const seen: unknown[] = []
    const stop = pollOpenSignals(asDoc(fakeDoc('visible')), wait, (a) => seen.push(a))
    await vi.advanceTimersByTimeAsync(120_000)
    expect(fetchOpenSignals).toHaveBeenCalledTimes(1)
    expect(seen).toEqual([{ ok: false, failure: 'closed' }])
    stop()
  })
  it('S4 unmount: no read after it, no timer left behind', async () => {
    const stop = pollOpenSignals(asDoc(fakeDoc('visible')), wait, () => {})
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchOpenSignals).toHaveBeenCalledTimes(1)
    stop()
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(120_000)
    expect(fetchOpenSignals).toHaveBeenCalledTimes(1)
  })
  it('S5 hidden while waiting: the wait is cancelled; the rhythm runs only while visible', async () => {
    const doc = fakeDoc('visible')
    const stop = pollOpenSignals(asDoc(doc), wait, () => {})
    await vi.advanceTimersByTimeAsync(5_000)
    expect(fetchOpenSignals).toHaveBeenCalledTimes(2)
    doc.set('hidden')
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(120_000)
    expect(fetchOpenSignals).toHaveBeenCalledTimes(2)
    stop()
  })
})

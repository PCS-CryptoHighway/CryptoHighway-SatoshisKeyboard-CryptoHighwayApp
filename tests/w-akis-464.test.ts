import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Web Blok 464 · W-2 (DERSLER KARAR 135 a): the Perps flow panel is fed by the game server's one flow endpoint,
// GET /sk/flow, and nudged by the `sk` socket topic (`sk:update` with `tur: 'sk:flow'`). Nothing is generated in the
// browser and nothing calls itself Jupiter. Four guards:
//   A1. signed in, the store holds exactly the server's answer, asked at /sk/flow and nowhere else;
//   A2. 404 (SK_FLOW_ENABLED off) is 'closed', no answer is 'offline'; neither shows a row or a LIVE badge;
//   A3. an `sk:flow` frame asks again at once;
//   A4. the panel and the Perps flow info sheet read the server store, not the local book.

const SRC = join(import.meta.dirname, '..', 'src')
const read = (path: string) => readFileSync(join(SRC, path), 'utf8')

const NOW = Date.UTC(2026, 9, 24, 12, 0, 0)
const FLOW = {
  threshold: { usd: 1000, op: '>=', sourceCode: 'EPMAMFDP' },
  items: [
    { id: 'a1b2c3', kind: 'liquidation', marketId: 'SOL', side: 'long', mode: 'fun', leverage: 50, band: { minUsd: 5000, maxUsd: 10000 }, at: new Date(NOW - 30_000).toISOString() },
    { id: 'd4e5f6', kind: 'open', marketId: 'BTC', side: 'short', mode: 'ranked', leverage: 10, band: { minUsd: 1000, maxUsd: 5000 }, at: new Date(NOW - 90_000).toISOString() },
  ],
  liq10m: { longs: 7500, shorts: 0, count: 1 },
  windowMs: 600_000,
  at: new Date(NOW).toISOString(),
}

class FakeSocket {
  static last: FakeSocket | null = null
  readyState = 1
  onopen: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  onclose: ((e: { code: number }) => void) | null = null
  sent: string[] = []
  constructor() {
    FakeSocket.last = this
  }
  send(s: string) {
    this.sent.push(s)
  }
  close() {}
}

const settle = async (until: () => boolean) => {
  for (let i = 0; i < 50 && !until(); i++) await new Promise((r) => setTimeout(r, 5))
}

async function fresh() {
  vi.resetModules()
  return {
    flow: await import('../src/store/perpsFlow'),
    session: await import('../src/api/session'),
  }
}

type Reply = { status: number; body: unknown } | 'network'
function serve(replies: Reply[]) {
  const paths: string[] = []
  const spy = vi.fn(async (url: string) => {
    paths.push(String(url).replace(/^\/sk-api/, '').split('?')[0]!)
    const r = replies.length > 1 ? replies.shift()! : replies[0]!
    if (r === 'network') throw new TypeError('network')
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } })
  })
  vi.stubGlobal('fetch', spy)
  return paths
}

afterEach(() => {
  vi.unstubAllGlobals()
  FakeSocket.last = null
})

describe('A1 · the flow is the server’s answer', () => {
  it('signed in: GET /sk/flow, and the store holds that body as the view', async () => {
    const { flow, session } = await fresh()
    vi.stubGlobal('WebSocket', undefined)
    const paths = serve([{ status: 200, body: FLOW }])
    session.setSession({ uid: 'u1', token: async () => 'tok' })
    const stop = flow.startFlowWatch()
    await settle(() => flow.useServerFlow.getState().answer !== undefined)
    stop()
    session.setSession(null)
    expect(new Set(paths)).toEqual(new Set(['/sk/flow', '/sk/flow/totals', '/sk/flow/liquidations'])) // #377 added the two other flow ends
    const view = flow.flowView(flow.useServerFlow.getState().answer)
    expect(view.state).toBe('flow')
    if (view.state !== 'flow') return
    expect(view.flow.items.map((i) => i.id)).toEqual(['a1b2c3', 'd4e5f6'])
    expect(view.flow.liq10m).toEqual({ longs: 7500, shorts: 0, count: 1 })
    expect(flow.flowBadge(flow.useServerFlow.getState().answer)).toBe('live')
  })

  it('signed out: nothing is asked and the view is the account line', async () => {
    const { flow } = await fresh()
    vi.stubGlobal('WebSocket', undefined)
    const paths = serve([{ status: 200, body: FLOW }])
    const stop = flow.startFlowWatch()
    await settle(() => flow.useServerFlow.getState().answer !== undefined)
    stop()
    expect(paths).toEqual([])
    expect(flow.flowView(flow.useServerFlow.getState().answer)).toEqual({ state: 'failed', failure: { reason: 'signed-out' } })
  })

  it('before the first answer the view is asking and the badge is not LIVE', async () => {
    const { flow } = await fresh()
    expect(flow.flowView(undefined)).toEqual({ state: 'asking' })
    expect(flow.flowBadge(undefined)).toBe('connecting')
  })
})

describe('A2 · closed and OFFLINE are honest states', () => {
  it('404 → closed: no rows, badge not LIVE', async () => {
    const { flow, session } = await fresh()
    vi.stubGlobal('WebSocket', undefined)
    serve([{ status: 404, body: { status: 'error', message: 'Not Found' } }])
    session.setSession({ uid: 'u1', token: async () => 'tok' })
    const stop = flow.startFlowWatch()
    await settle(() => flow.useServerFlow.getState().answer !== undefined)
    stop()
    session.setSession(null)
    const answer = flow.useServerFlow.getState().answer
    expect(flow.flowView(answer)).toMatchObject({ state: 'failed', failure: { reason: 'closed' } })
    expect(flow.flowBadge(answer)).toBe('connecting')
  })

  it('no answer → offline: OFFLINE badge, no rows', async () => {
    const { flow, session } = await fresh()
    vi.stubGlobal('WebSocket', undefined)
    serve(['network'])
    session.setSession({ uid: 'u1', token: async () => 'tok' })
    const stop = flow.startFlowWatch()
    await settle(() => flow.useServerFlow.getState().answer !== undefined)
    stop()
    session.setSession(null)
    const answer = flow.useServerFlow.getState().answer
    expect(flow.flowView(answer)).toMatchObject({ state: 'failed', failure: { reason: 'offline' } })
    expect(flow.flowBadge(answer)).toBe('offline')
  })

  it('an empty flow is empty, not filled', async () => {
    const { flow } = await fresh()
    const view = flow.flowView({ ok: true, data: { ...FLOW, items: [], liq10m: { longs: 0, shorts: 0, count: 0 } } })
    expect(view.state).toBe('empty')
  })
})

describe('A3 · the socket nudges', () => {
  it('subscribes to the sk topic and asks again on an sk:flow frame (not on another tur)', async () => {
    const { flow, session } = await fresh()
    vi.stubGlobal('WebSocket', FakeSocket)
    const paths = serve([{ status: 200, body: FLOW }])
    session.setSession({ uid: 'u3', token: async () => 'tok' })
    const stop = flow.startFlowWatch()
    await settle(() => FakeSocket.last !== null && paths.length >= 1)
    const ws = FakeSocket.last!
    ws.onopen?.()
    ws.onmessage!({ data: JSON.stringify({ type: 'onlineCount', payload: { count: 1 } }) })
    await settle(() => ws.sent.some((s) => s.includes('"sk"')))
    expect(ws.sent.some((s) => s.includes('"subscribe"') && s.includes('"sk"'))).toBe(true)
    const before = paths.length
    ws.onmessage!({ data: JSON.stringify({ type: 'sk:update', payload: { tur: 'sk:cutoff', at: new Date(NOW).toISOString() } }) })
    await new Promise((r) => setTimeout(r, 20))
    expect(paths.length).toBe(before)
    ws.onmessage!({ data: JSON.stringify({ type: 'sk:update', payload: { tur: 'sk:flow', kind: 'open', id: 'zz', large: true, marketId: 'ETH', side: 'long', leverage: 5, band: { minUsd: 1000, maxUsd: 5000 }, chat: null, at: new Date(NOW).toISOString() } }) })
    await settle(() => paths.length > before)
    expect(paths.length).toBe(before + 3) // #377: /sk/flow and its totals and liquidations
    expect(paths.slice(before)).toContain('/sk/flow')
    stop()
    session.setSession(null)
  })
})

describe('A4 · panel and info sheet read the server', () => {
  it('the panel reads the server store, owns no fixed badge and never says Jupiter', () => {
    const src = read('screens/terminal/PerpsFlowPanel.tsx')
    expect(src).toMatch(/startFlowWatch\(/)
    expect(src).toMatch(/useServerFlow\(/)
    expect(src).not.toMatch(/usePerpsFeed|usePerpsFlow\(/)
    expect(src).not.toMatch(/status="offline"/)
    expect(src).not.toMatch(/Jupiter/i)
    expect(src).not.toMatch(/sizeUsd|owner|createRng/)
  })

  it('the runtime module no longer says it is Jupiter’s flow, and the local book is not started anywhere', () => {
    expect(read('store/perpsFlow.ts')).not.toMatch(/Jupiter/i)
    for (const file of ['screens/Terminal.tsx', 'screens/terminal/PerpsFlowPanel.tsx', 'content/info/live/agent.ts']) expect(read(file), file).not.toMatch(/usePerpsFlow\(/)
  })

  it('the Perps flow info sheet reads the server store, not the local book', () => {
    const src = read('content/info/live/agent.ts')
    expect(src).toMatch(/useServerFlow/)
    expect(src).not.toMatch(/usePerpsFeed/)
  })
})

// Onay 112 SOR-1 (KARAR 93 b): the Perps flow info sheet says OFFLINE only when there was no answer; closed, signed out
// and still asking say the same approved lines the panel's ServerLine says.
describe('A5 · the info sheet names each server state', () => {
  it('asking · closed · signed out · offline each get their own line; OFFLINE only for offline', async () => {
    const { flow } = await fresh()
    const { AGENT_LIVE } = await import('../src/content/info/live/agent')
    const { t } = await import('../src/i18n')
    const sheet = (answer: Parameters<typeof flow.flowView>[0]) => {
      flow.useServerFlow.setState({ answer })
      return AGENT_LIVE['perps.flow']!({} as never)
    }
    const offline = String(t('liveAgent:flow.offline'))
    expect(sheet(undefined)).toEqual([[String(t('liveAgent:flow.title')), String(t('terminal:akis.bekliyor'))]])
    expect(sheet({ ok: false, reason: 'closed', status: 404 })).toEqual([[String(t('liveAgent:flow.title')), String(t('account:server.closed'))]])
    expect(sheet({ ok: false, reason: 'signed-out' })).toEqual([[String(t('liveAgent:flow.title')), String(t('account:server.accountRequired'))]])
    expect(sheet({ ok: false, reason: 'offline' })).toEqual([[String(t('liveAgent:flow.title')), offline]])
    for (const answer of [undefined, { ok: false as const, reason: 'closed' as const }, { ok: false as const, reason: 'signed-out' as const }])
      expect(JSON.stringify(sheet(answer))).not.toContain(offline)
    const rows = sheet({ ok: true, data: FLOW as never })
    expect(rows).toHaveLength(3)
  })
})

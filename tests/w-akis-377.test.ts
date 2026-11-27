import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

// #377 · KARAR 181: /sk/flow/totals feeds one line on the panel, /sk/flow/liquidations feeds the ⓘ live page, rows say LONG / SHORT.
const SRC = join(import.meta.dirname, '..', 'src')
const read = (p: string) => readFileSync(join(SRC, p), 'utf8')
const THRESHOLD = { usd: 1000, op: '>=', sourceCode: 'EPMAMFDP' }
const NOW = Date.UTC(2026, 10, 27, 12, 0, 0)
const ROW = { id: 'a1', kind: 'liquidation', marketId: 'SOL', side: 'long', mode: 'fun', leverage: 50, band: { minUsd: 5000, maxUsd: null }, at: new Date(NOW - 5_000).toISOString() }
const TOTALS = { threshold: THRESHOLD, open: { count: 3, longs: 2, shorts: 1 }, byMarket: [{ marketId: 'BTC', longs: 2, shorts: 1 }], liq10m: { longs: 0, shorts: 0, count: 0 }, windowMs: 600_000, at: new Date(NOW).toISOString() }
const LIQ = { threshold: THRESHOLD, items: [ROW], sinceMs: 86_400_000, at: new Date(NOW).toISOString() }
const FLOW = { threshold: THRESHOLD, items: [], liq10m: { longs: 0, shorts: 0, count: 0 }, windowMs: 600_000, at: new Date(NOW).toISOString() }

const settle = async (until: () => boolean) => {
  for (let i = 0; i < 50 && !until(); i++) await new Promise((r) => setTimeout(r, 5))
}
afterEach(() => vi.unstubAllGlobals())

function serve(reply: (path: string) => { status: number; body: unknown } | 'network') {
  const paths: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const path = String(url).replace(/^\/sk-api/, '').split('?')[0]!
    paths.push(path)
    const r = reply(path)
    if (r === 'network') throw new TypeError('network')
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } })
  }))
  return paths
}

async function run(reply: Parameters<typeof serve>[0]) {
  vi.resetModules()
  const flow = await import('../src/store/perpsFlow')
  const session = await import('../src/api/session')
  vi.stubGlobal('WebSocket', undefined)
  const paths = serve(reply)
  session.setSession({ uid: 'u1', token: async () => 'tok' })
  const stop = flow.startFlowWatch()
  await settle(() => flow.useServerFlowTotals.getState().answer !== undefined && flow.useServerFlowLiquidations.getState().answer !== undefined)
  stop()
  session.setSession(null)
  return { flow, paths }
}

describe('parsers', () => {
  it('parseFlowTotals and parseFlowLiquidations read the Server bodies and refuse broken ones', async () => {
    const { parseFlowTotals, parseFlowLiquidations } = await import('../src/api/sk')
    expect(parseFlowTotals(TOTALS)?.open).toEqual({ count: 3, longs: 2, shorts: 1 })
    expect(parseFlowTotals({ ...TOTALS, open: { count: 3 } })).toBeNull()
    expect(parseFlowLiquidations(LIQ)?.items[0]?.band.maxUsd).toBeNull()
    expect(parseFlowLiquidations({ ...LIQ, items: [{ id: 'x' }] })).toBeNull()
  })
})

describe('store', () => {
  it('asks /sk/flow/totals and /sk/flow/liquidations and holds the server answers', async () => {
    const { flow, paths } = await run((p) => ({ status: 200, body: p.endsWith('/totals') ? TOTALS : p.endsWith('/liquidations') ? LIQ : FLOW }))
    expect(new Set(paths)).toEqual(new Set(['/sk/flow', '/sk/flow/totals', '/sk/flow/liquidations']))
    const t = flow.useServerFlowTotals.getState().answer
    const l = flow.useServerFlowLiquidations.getState().answer
    expect(t?.ok && t.data.open.longs).toBe(2)
    expect(l?.ok && l.data.items.length).toBe(1)
  })
  it('404 is closed and no answer is offline; nothing is filled in', async () => {
    const closed = await run(() => ({ status: 404, body: { status: 'error', message: 'Not Found' } }))
    expect(closed.flow.useServerFlowTotals.getState().answer).toMatchObject({ ok: false, reason: 'closed' })
    expect(closed.flow.useServerFlowLiquidations.getState().answer).toMatchObject({ ok: false, reason: 'closed' })
    const off = await run(() => 'network')
    expect(off.flow.useServerFlowTotals.getState().answer).toMatchObject({ ok: false, reason: 'offline' })
  })
})

describe('surfaces', () => {
  it('the panel draws the totals line and the LONG / SHORT word, no bare arrows', () => {
    const panel = read('screens/terminal/PerpsFlowPanel.tsx')
    expect(panel).toContain('useServerFlowTotals')
    expect(panel).toContain("t('flow.longs'")
    expect(panel).toContain("t('flow.shorts'")
    expect(panel).toContain("'side.long'")
    expect(panel).not.toContain("'↑' : '↓'")
  })
  it('the ⓘ live page lists the 24 h liquidations from the store', () => {
    expect(read('content/info/live/agent.ts')).toContain('useServerFlowLiquidations')
  })
  it('every key the new lines use exists in EN and TR', () => {
    for (const lang of ['en', 'tr']) {
      const ts = JSON.parse(read(`i18n/${lang}/terminalScreen.json`))
      for (const k of ['flow.open', 'flow.longs', 'flow.shorts', 'side.long', 'side.short']) expect(ts[k], `${lang} ${k}`).toBeTruthy()
    }
  })
})

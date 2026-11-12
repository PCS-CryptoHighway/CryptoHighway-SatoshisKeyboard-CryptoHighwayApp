import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseFocusSession, parseLfkMe } from '../src/api/m4'
import { parsePosition } from '../src/api/terminal'

// Web-5 · the web against Server `sk` f7b4404f and two Server branches not yet in `sk` (read as optional fields):
//   `sk-lfk-uclar` a035e22f — the focus session carries its open position (PositionDTO) → the screen gets it back
//   after a reload and closes it with POST /sk/terminal/positions/:id/close;
//   `sk-coin` 59612be0 — measured per-coin freshness (COIN_TAZE_MS) → the web's OFFLINE badge uses the same numbers.
// Also: the LSA start card's keyboard (`/me.focusKeyboard`, S5-a′) and the LFK board's tier/plus.

const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const has = (sha: string) => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${sha}^{commit}`])
    return true
  } catch {
    return false
  }
}
const serverFile = (sha: string, path: string) => execFileSync('git', ['-C', SERVER, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
const webFile = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8')
const SK = 'f7b4404f'
const UCLAR = 'a035e22f'
const COIN = '59612be0'

function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z_]+ = |interface |type [A-Z])/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}

// ── 1 · the focus session's open position ──────────────────────────────────────────────────────────────────
// A terminal PositionDTO (the same shape tests/terminal-sunucu.test.ts checks against the server's own pozisyonDto),
// as `odakPozisyonu` returns it: the match row, leverage frozen into the session, the session's keyboard.
const positionDto = {
  id: 'pos-1', marketId: 'SOL', side: 'long', mode: 'fun', rulesVersion: 'SK_1', leverage: 2.3, marginUsd: 400, collateralUsd: 399.1, sizeUsd: 920,
  qty: 6.1, entryPrice: 150.8, markAtOpen: 150.7, openedAt: '2026-10-02T10:00:00.000Z', tp: null, sl: null, trailPct: null, trailAnchor: null,
  feeSnapshot: { openFeeBps: 6, closeFeeBps: 6, borrowPctPerHour: 0.01, slippageBps: 2, impactUsdPerBps: 10000 }, costsSoFar: { open: 0.55, impact: 0.1, slipEntry: 0.2 },
  liqPrice: 86.4, status: 'OPEN', keyboard: { id: 'kb-1', name: "Satoshi's Keyboard Paragon +3", tier: 'paragon', plus: 3, leverage: 2.3, serial: 2, legend: false, trialEndsAt: null },
}
const session = (over: Record<string, unknown> = {}) => ({
  sessionId: 's1', status: 'OPEN', market: 'SOL', durationS: 300, startedAt: '2026-10-02T10:00:00.000Z', endsAt: '2026-10-02T10:05:00.000Z', remainingMs: 120000,
  bankrollP1x: 100000, stakeP1x: 100000, battery: { gold: 2 }, leverage: 2.3, keyboardId: 'kb-1', loadout: [], powers: [], result: null, ...over,
})

describe('1 · the focus session reads its open position, when the server says it', () => {
  it('position: the terminal’s own row (it also reads as a terminal position) · null · absent (older server)', () => {
    expect(parsePosition(positionDto)?.keyboard?.id).toBe('kb-1')
    const s = parseFocusSession(session({ position: positionDto }))!
    expect(s.position).toMatchObject({ id: 'pos-1', marketId: 'SOL', side: 'long', leverage: 2.3, marginUsd: 400 })
    expect(s.leverage).toBe(2.3)
    expect(s.keyboardId).toBe('kb-1')
    expect(parseFocusSession(session({ position: null }))!.position).toBeNull()
    expect('position' in parseFocusSession(session())!).toBe(false)
    // A broken position is not the contract.
    expect(parseFocusSession(session({ position: { id: 'x' } }))).toBeNull()
    // Before S5-a′: no leverage, no keyboardId → null.
    const { leverage: _l, keyboardId: _k, ...older } = session()
    expect(parseFocusSession(older)).toMatchObject({ leverage: null, keyboardId: null })
  })

  it('the screen takes the server’s position on each read (a reload brings it back) and closes it with the terminal’s close', () => {
    const src = webFile('src/screens/lfa/ServerLfk.tsx')
    const focus = src.slice(src.indexOf('export function ServerFocusSession('))
    expect(focus).toContain('if (r.data.position !== undefined) setFocusPosition(r.data.position)')
    expect(focus).toContain('if (me.openFocus.position !== undefined) setFocusPosition(me.openFocus.position)')
    expect(webFile('src/api/m4.ts')).toContain('export const postMatchClose = (positionId: string) => post(`/sk/terminal/positions/${id(positionId)}/close`')
  })
})

describe.skipIf(!has(UCLAR))(`1b · Server sk-lfk-uclar ${UCLAR}: the focus session's position field`, () => {
  it('OdakSeansi + position (pozisyonDto, SK_1 only, the session keyboard), null when closed or the session ended', () => {
    const svc = serverFile(UCLAR, 'src/features/sk-lfk/lfk.service.ts')
    expect(block(svc, /export interface OdakSeansi /)).toContain('position: OdakPozisyonu | null;')
    expect(svc).toContain("type OdakPozisyonu = Extract<ReturnType<typeof pozisyonDto>, { rulesVersion: 'SK_1' }>;")
    const fn = block(svc, /async function odakPozisyonu\(/)
    expect(fn).toContain("if (s.status !== 'OPEN') return null;")
    expect(fn).toContain("where: { userId: s.userId, matchContext: 'FOCUS', matchId: s.id, status: 'OPEN' },")
    expect(fn).toContain('return { ...d, keyboard: klavyeOzeti(k ? kusanilmisGorunum(k) : null) };')
    expect(svc).toContain('position: await odakPozisyonu(s, now),')
  })
})

// ── 2 · the LSA start card and the LFK board ───────────────────────────────────────────────────────────────
const me = (over: Record<string, unknown> = {}) => ({
  data: { items: [], loadout: [], slots: 3, runs: [], openRun: null, openFocus: null, board: { windowStart: '2026-10-02T00:00:00.000Z', rows: [], you: null, total: 0 }, forge: { open: false }, ...over },
})
const row = (rank: number, over: Record<string, unknown> = {}) => ({ rank, userId: `u${rank}`, handle: `p${rank}`, you: false, score: 900 - rank, runs: 2, tier: 'paragon', plus: 3, ...over })

describe('2 · the start card’s keyboard and the board’s tier/plus', () => {
  it('focusKeyboard: the next session’s keyboard, leverage and battery; the default slot has no id; older server null', () => {
    const fk = { keyboardId: null, tier: 'standard', plus: 0, serial: null, name: "Satoshi's Keyboard Standard +0", leverage: 1, battery: { gold: 1, h2o: 0, networkFeeH2o: 0 } }
    expect(parseLfkMe(me({ focusKeyboard: fk }))?.focusKeyboard).toEqual(fk)
    expect(parseLfkMe(me())?.focusKeyboard).toBeNull()
    expect(parseLfkMe(me({ focusKeyboard: { ...fk, tier: 'diamond' } }))).toBeNull()
  })

  it('board rows: tier and plus together, from the ladder; null when the server says none; a half pair is not the contract', () => {
    const b = parseLfkMe(me({ board: { windowStart: '2026-10-02T00:00:00.000Z', rows: [row(1), row(2, { tier: null, plus: null })], you: row(1, { you: true }), total: 2 } }))!.board
    expect(b.rows.map((r) => [r.tier, r.plus])).toEqual([['paragon', 3], [null, null]])
    expect(b.you).toMatchObject({ tier: 'paragon', plus: 3 })
    expect(parseLfkMe(me({ board: { windowStart: 'x', rows: [row(1, { plus: null })], you: null, total: 1 } }))).toBeNull()
    expect(parseLfkMe(me({ board: { windowStart: 'x', rows: [row(1, { tier: 'wood' })], you: null, total: 1 } }))).toBeNull()
  })

  it('the server screens draw the start card from focusKeyboard and the board’s keyboard from the rows', () => {
    const src = webFile('src/screens/lfa/ServerLfk.tsx')
    expect(src).toContain("me.focusKeyboard ? t('m4:focus.batteryValue', { gold: me.focusKeyboard.battery.gold })")
    expect(src).toContain('fmtLeverage(me.focusKeyboard.leverage, currentLang())')
    expect(src).toMatch(/b\.you\?\.tier && /)
    expect(src).toMatch(/b\.rows\[0\]\?\.tier && /)
  })
})

describe.skipIf(!has(SK))(`2b · Server ${SK}: focusKeyboard and the board's tier`, () => {
  it('OdakKlavyesi, LfkBen.focusKeyboard, the board rows’ tier/plus', () => {
    const kl = serverFile(SK, 'src/features/sk-lfk/lfk.klavye.ts')
    const k = block(kl, /export interface OdakKlavyesi /)
    for (const f of ['keyboardId: string | null', 'tier: Tier', 'plus: number', 'serial: number | null', 'name: string', 'leverage: number', 'battery: Batarya']) expect(k, f).toContain(f)
    const svc = serverFile(SK, 'src/features/sk-lfk/lfk.service.ts')
    expect(block(svc, /export interface LfkBen /)).toContain('focusKeyboard: OdakKlavyesi;')
    expect(svc).toContain("const kademeli = (r: LfkBoardRow): LfkBoardRow => ({ ...r, ...(kademe.get(r.userId) ?? { tier: 'standard', plus: 0 }) });")
    expect(serverFile(SK, 'src/features/sk-arena/board.reader.ts')).toContain('type Ortak = { rank: number; userId: string; handle: string; tier: Tier | null; plus: number | null; you: boolean };')
    expectBattery(serverFile(SK, 'src/features/sk-terminal/terminal.rules.ts'))
  })
})
function expectBattery(rules: string) {
  const b = block(rules, /export type Batarya = /)
  for (const f of ['gold', 'h2o', 'networkFeeH2o']) expect(b).toMatch(new RegExp(`\\b${f}\\b`))
}

// ── 3 · per-coin OFFLINE, and a socket frame is not the whole snapshot ─────────────────────────────────────
type Listener = (prices: Record<string, number> | null, partial: boolean) => void
const feed = vi.hoisted(() => ({ listeners: new Set<(p: Record<string, number> | null, partial: boolean) => void>() }))
vi.mock('../src/api/priceFeed', async (orig) => {
  const real = await orig<typeof import('../src/api/priceFeed')>()
  return {
    ...real,
    subscribeServerPrices: (l: Listener) => {
      feed.listeners.add(l)
      return () => void feed.listeners.delete(l)
    },
  }
})
const push = (prices: Record<string, number> | null, partial: boolean) => {
  for (const l of [...feed.listeners]) l(prices, partial)
}

describe('3 · OFFLINE per coin, measured by the server', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  // Blok 576 (X135-w): past its threshold on a live flow a quiet coin is LAST TRADE, not OFFLINE; OFFLINE is the whole
  // flow quiet (w-son-islem-576).
  it('a socket frame without a quiet coin keeps it LIVE up to its own threshold; BTC 5 s, PAXG 33 s, JUP 39 s', async () => {
    const { subscribeFeedStatus, staleMsOf } = await import('../src/sim/prices')
    const last: Record<string, string> = {}
    const stops = ['BTCUSDT', 'PAXGUSDT', 'JUPUSDT'].map((s) => subscribeFeedStatus(s, (st) => (last[s] = st)))
    push({ BTC: 84_000, PAXG: 2_650, JUP: 0.41 }, false)
    expect(last).toEqual({ BTCUSDT: 'live', PAXGUSDT: 'live', JUPUSDT: 'live' })
    // From now on only BTC trades: frames carry BTC alone.
    for (let s = 0; s < 34; s++) {
      push({ BTC: 84_000 + s }, true)
      await vi.advanceTimersByTimeAsync(1_000)
    }
    expect(last).toEqual({ BTCUSDT: 'live', PAXGUSDT: 'lastTrade', JUPUSDT: 'live' })
    for (let s = 0; s < 6; s++) {
      push({ BTC: 84_100 + s }, true)
      await vi.advanceTimersByTimeAsync(1_000)
    }
    expect(last.JUPUSDT).toBe('lastTrade')
    // Nothing at all, from any coin: 5 s, and every coin is OFFLINE.
    await vi.advanceTimersByTimeAsync(staleMsOf('BTC') + 1_100)
    expect(last).toEqual({ BTCUSDT: 'offline', PAXGUSDT: 'offline', JUPUSDT: 'offline' })
    stops.forEach((s) => s())
  })

  // Blok 576: the server leaves a priced coin out of its snapshot when its last trade is past the coin's threshold
  // (market.service getPrices) — quiet, LAST TRADE at once; a coin it never priced has no source, OFFLINE at once.
  it('the server’s whole snapshot without a coin: LAST TRADE if it priced it before, OFFLINE if never (the poll path)', async () => {
    const { subscribeFeedStatus } = await import('../src/sim/prices')
    let st = ''
    const stop = subscribeFeedStatus('PAXGUSDT', (s) => (st = s))
    push({ PAXG: 2_650 }, false)
    expect(st).toBe('live')
    push({ BTC: 84_000 }, false)
    expect(st).toBe('lastTrade')
    stop()
    let never = ''
    const stopNever = subscribeFeedStatus('AAPLBUSDT', (s) => (never = s))
    push({ BTC: 84_000 }, false)
    expect(never).toBe('offline')
    stopNever()
  })

  it('the socket path marks its frames partial; the poll path sends the whole snapshot', () => {
    const src = webFile('src/api/priceFeed.ts')
    const frames = src.slice(src.indexOf("stopFrames = onFrame('market:price_update'"), src.indexOf('function stop()'))
    expect(frames).toContain('broadcast(prices, true)')
    const poll = src.slice(src.indexOf('async function pollOnce('), src.indexOf('function start()'))
    expect(poll).toMatch(/broadcast\(prices\)\s*\n/)
  })

  it('the thresholds are the server’s numbers (unknown coin: 5 s)', async () => {
    const { COIN_STALE_MS, STALE_MS, staleMsOf } = await import('../src/sim/prices')
    expect(COIN_STALE_MS).toEqual({ BTC: 5_000, ETH: 5_000, SOL: 5_000, JUP: 39_000, PAXG: 33_000 })
    expect(staleMsOf('DOGE')).toBe(STALE_MS)
    expect(staleMsOf(null)).toBe(STALE_MS)
  })

  it.skipIf(!has(COIN))(`Server sk-coin ${COIN}: COIN_TAZE_MS is the same table, and frames carry only coins that traded`, async () => {
    const { COIN_STALE_MS } = await import('../src/sim/prices')
    const src = serverFile(COIN, 'src/features/marketplace/coin-fiyati.ts')
    const table = block(src, /export const COIN_TAZE_MS: /)
    for (const [coin, ms] of Object.entries(COIN_STALE_MS)) expect(table, coin).toMatch(new RegExp(`\\b${coin}: ${ms.toLocaleString('en-US').replace(',', '_')},`))
    const measured = JSON.parse(serverFile(COIN, 'tools/kaynak-izi/coin-tazelik-olcum.json')) as unknown
    expect(JSON.stringify(measured)).toMatch(/JUP/)
    // Frames are the flush of trades since the last one (binance.service), not a snapshot of every coin.
    expect(serverFile(SK, 'src/features/market/binance.service.ts')).toContain('if (priceBuffer.size === 0) return false;')
  })
})

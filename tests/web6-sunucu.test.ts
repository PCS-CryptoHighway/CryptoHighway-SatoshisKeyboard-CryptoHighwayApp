import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../src/api/session'
import {
  DESK_CODES,
  DESK_FEE_BPS,
  DESK_MINIMUM_P1X,
  checkDesk,
  coinToE8,
  deskAmount,
  e8ToCoin,
  holdingsPath,
  p1xToUsd,
  parseCoinBook,
  parseCoinHoldings,
  parseCoinPairs,
  parseDeskHistory,
  parseDeskTrade,
} from '../src/api/coins'
import { parseRoyaleView } from '../src/api/m4'
import { deskTrade, useCoins } from '../src/store/sunucu/coins'

// Web-6 · COINS and the LIVE PRICE DESK on the web (eksiltme: iOS has them, the web did not), the arena/MF boards'
// tier and the royale seat keyboard. Sources: Server `sk` f7b4404f (desk, pairs, book) and two branches not in `sk`
// yet — `sk-coin` 59612be0 (holdings `quantityE8`) and `sk-lfk-uclar` a035e22f (seat keyboards) — read as optional.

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
const COIN = '59612be0'
const UCLAR = 'a035e22f'

function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z_]+ = |interface |type [A-Z])/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  useCoins.setState({ pairs: undefined, books: {}, history: undefined, holdings: undefined })
})

describe('1 · the desk’s numbers are the server’s rule', () => {
  it('0.5 SOL at $119.63: BUY 5982 / 5988 / fee 6, SELL 5981 / 5975 / fee 6 (the server’s own test vector)', () => {
    const buy = deskAmount(coinToE8('0.5')!, 119.63, 'BUY')!
    const sell = deskAmount(coinToE8('0.5')!, 119.63, 'SELL')!
    expect([buy.grossP1x, buy.netP1x, buy.feeP1x]).toEqual([5982n, 5988n, 6n])
    expect([sell.grossP1x, sell.netP1x, sell.feeP1x]).toEqual([5981n, 5975n, 6n])
    expect(p1xToUsd(buy.netP1x, 'en')).toBe('$59.88')
    expect(p1xToUsd(buy.netP1x, 'tr')).toBe('$59,88')
  })

  it('every rounding is against the player and under one cent, at any amount', () => {
    for (const text of ['0.001', '0.123', '0.5', '1', '3.14159', '83.59107247']) {
      const e8 = coinToE8(text)!
      const exact = (Number(e8) * 11963) / 1e8
      const b = deskAmount(e8, 119.63, 'BUY')!
      const s = deskAmount(e8, 119.63, 'SELL')!
      expect(Number(b.netP1x)).toBeGreaterThanOrEqual(exact * 1.001 - 1e-9)
      expect(Number(b.netP1x) - exact * 1.001).toBeLessThan(1)
      expect(Number(s.netP1x)).toBeLessThanOrEqual(exact * 0.999 + 1e-9)
      expect(exact * 0.999 - Number(s.netP1x)).toBeLessThan(1)
      expect(b.netP1x).toBe(b.grossP1x + b.feeP1x)
      expect(s.netP1x).toBe(s.grossP1x - s.feeP1x)
    }
  })

  it('the input: step, a whole number of steps, a live price, the $5 minimum; no live price → no estimate', () => {
    expect(checkDesk('', '0.001', 119.63, 'BUY').kind).toBe('empty')
    expect(checkDesk('1e3', '0.001', 119.63, 'BUY').kind).toBe('malformed')
    expect(checkDesk('0.0001', '0.001', 119.63, 'BUY')).toMatchObject({ kind: 'belowStep', step: '0.001' })
    expect(checkDesk('0.0015', '0.001', 119.63, 'BUY').kind).toBe('offStep')
    expect(checkDesk('0.5', '0.001', null, 'BUY').kind).toBe('noPrice')
    expect(checkDesk('0.041', '0.001', 119.63, 'BUY').kind).toBe('belowMinimum') // $4.90
    expect(checkDesk('0,5', '0.001', 119.63, 'SELL')).toMatchObject({ kind: 'ready', amountE8: 50_000_000n })
    expect(coinToE8('83.59107247')).toBe(8_359_107_247n)
    expect(e8ToCoin(50_000_000n)).toBe('0.5')
    expect(coinToE8('0.123456789')).toBeNull()
  })
})

describe.skipIf(!has(SK))(`2 · Server ${SK}: the desk, the pairs and the book`, () => {
  it('the rule: fee 10 bps, minimum 500 P1X, rounding up on BUY and down on SELL, vectors in the server test', () => {
    const kasa = serverFile(SK, 'src/features/marketplace/coin-kasa.ts')
    expect(kasa).toContain(`export const KASA_UCRET_BPS = ${DESK_FEE_BPS};`)
    expect(serverFile(SK, 'src/features/marketplace/coin-emri.ts')).toMatch(new RegExp(`ASGARI_EMIR_P1X\\D+${DESK_MINIMUM_P1X}`))
    const fn = block(kasa, /export function kasaTutari\(/)
    expect(fn).toContain('const gross = exactP1x.toDecimalPlaces(0, Decimal.ROUND_UP);')
    expect(fn).toContain('const net = exactP1x.mul(UCRET_CARPANI.plus(1)).toDecimalPlaces(0, Decimal.ROUND_UP);')
    expect(fn).toContain('const net = exactP1x.mul(new Decimal(1).minus(UCRET_CARPANI)).toDecimalPlaces(0, Decimal.ROUND_DOWN);')
    const t = serverFile(SK, 'tests/marketplace/coin-kasa.test.ts')
    expect(t).toContain('const SOL_USD = 119.63;')
    for (const line of ['expect(t.grossP1x).toBe(5982n);', 'expect(t.netP1x).toBe(5988n);', 'expect(t.grossP1x).toBe(5981n);', 'expect(t.netP1x).toBe(5975n);']) expect(t, line).toContain(line)
  })

  it('the desk view, the request body and every refusal the web words', () => {
    const kasa = serverFile(SK, 'src/features/marketplace/coin-kasa.ts')
    for (const f of ['id: string', 'side: KasaYonu', 'coinSymbol: string', 'quantity: string', 'priceP1x: string', 'tickAt: string', 'exactP1x: string', 'grossP1x: string', 'feeP1x: string', 'netP1x: string', 'counterparty: typeof KASA_ADI', 'createdAt: string'])
      expect(block(kasa, /export interface KasaIslemiView /), f).toContain(f)
    expect(block(kasa, /export interface KasaTarihcesi /)).toContain('next: string | null;')
    const route = serverFile(SK, 'src/features/marketplace/coin-kasa.route.ts')
    for (const f of ['coinSymbol:', "side: z.enum(['BUY', 'SELL'])", 'quantity: z.string()', 'clientKey: z.string().trim().min(8).max(64)', '.strict()']) expect(route, f).toContain(f)
    expect(route).toContain('res.status(sonuc.replayed ? 200 : 201).json({ data: sonuc });')
    expect(route).toContain("router.post('/trade', kasaTakasHandler);")
    expect(route).toContain("router.get('/history', kasaTarihceHandler);")
    expect(serverFile(SK, 'src/features/marketplace/marketplace.route.ts')).toContain("router.use('/coins/vault', skModulKapisi(SK_COIN_KASA_BAYRAGI), kasaRoutes);")
    // INSUFFICIENT_USD comes from the economy gate the desk debits through (memoryCore).
    const codes = [kasa, serverFile(SK, 'src/features/market/coin-birimi.ts'), serverFile(SK, 'src/features/marketplace/coin-emri.ts'), serverFile(SK, 'src/features/memoryCore/memoryCore.service.ts')].join('\n')
    for (const c of DESK_CODES) expect(codes, c).toContain(`'${c}'`)
  })

  it('pairs and book: the fields read, the envelope', () => {
    const types = serverFile(SK, 'src/features/marketplace/deployment/market.deployment.types.ts')
    const pair = block(types, /export type TradePairView = /)
    for (const f of ['id: string', 'status: string', 'minQuantityCoin: string | null', 'coinSymbol: string | null']) expect(pair, f).toContain(f)
    const snap = block(types, /export type MarketSnapshotView = /)
    for (const f of ['bestBid: string | null', 'bestAsk: string | null', 'bids: OrderBookEntry[]', 'asks: OrderBookEntry[]']) expect(snap, f).toContain(f)
    expect(block(types, /export type OrderBookEntry = /)).toContain('quantity: number | string;')
    expect(serverFile(SK, 'src/features/marketplace/marketplace.route.ts')).toContain("router.use('/pairs', pairRoutes);")
  })
})

describe('3 · the desk’s parsers and actions', () => {
  const view = { id: 't1', side: 'BUY', coinSymbol: 'SOL', quantity: '0.5', priceP1x: '11963', tickAt: '2026-10-02T10:00:00.000Z', exactP1x: '5981.5', grossP1x: '5982', feeP1x: '6', netP1x: '5988', counterparty: 'Vault', createdAt: '2026-10-02T10:00:00.000Z' }
  it('a trade, the record; P1X money is whole-number text read exactly', () => {
    expect(parseDeskTrade({ ...view, replayed: true })).toMatchObject({ netP1x: 5988n, feeP1x: 6n, replayed: true })
    expect(parseDeskTrade({ ...view, netP1x: 5988 })).toBeNull()
    expect(parseDeskTrade({ ...view, counterparty: 'Alice' })).toBeNull()
    expect(parseDeskHistory({ data: { items: [view], next: null } })?.items).toHaveLength(1)
  })

  it('pairs: only active coin networks, in the server’s order; book levels; a general network is not a coin', () => {
    const pairs = parseCoinPairs({ data: [{ id: 'g', status: 'ACTIVE', coinSymbol: null, minQuantityCoin: null }, { id: 'p2', status: 'ACTIVE', coinSymbol: 'SOL', minQuantityCoin: '0.001' }, { id: 'p1', status: 'ACTIVE', coinSymbol: 'BTC', minQuantityCoin: '0.00001' }, { id: 'p3', status: 'PAUSED', coinSymbol: 'ETH', minQuantityCoin: '0.0001' }] })
    expect(pairs?.map((p) => p.coinSymbol)).toEqual(['BTC', 'SOL'])
    expect(parseCoinBook({ data: { bestBid: '11950', bestAsk: null, bids: [{ price: '11950', quantity: '0.2', orderCount: 2 }], asks: [] } })).toMatchObject({ orders: 2, bestAsk: null })
  })

  it('holdings: only rows that carry the coin amount; an older server’s list has none (never a made-up zero)', () => {
    expect(parseCoinHoldings({ data: [{ id: 'r', coinSymbol: 'SOL', quantity: 0, quantityE8: '50000000', availableQuantityE8: '30000000' }] })).toEqual([{ coinSymbol: 'SOL', quantityE8: 50_000_000n, availableE8: 30_000_000n }])
    expect(parseCoinHoldings({ data: [{ id: 'r', itemCode: 'GOLD', quantity: 0 }] })).toEqual([])
    // A coin row from a server that does not count coins (no quantityE8): not a holding, not a zero.
    expect(parseCoinHoldings({ data: [{ id: 'r', coinSymbol: 'SOL', quantity: 0 }] })).toEqual([])
    expect(parseCoinHoldings({ data: [{ id: 'r', coinSymbol: 'SOL', quantityE8: 5 }] })).toBeNull()
    expect(decodeURIComponent(holdingsPath('u1'))).toBe('/users/u1/items?query=item.coinSymbol!=null&limit=100')
  })

  it('a trade: no session → nothing; a lost answer is sent again with the same key; the record gets the fill', async () => {
    const spy = vi.fn()
    vi.stubGlobal('fetch', spy)
    expect(await deskTrade({ coinSymbol: 'SOL', side: 'BUY', quantity: '0.5', clientKey: 'k-123456789' })).toEqual({ ok: false, reason: 'signed-out' })
    expect(spy).not.toHaveBeenCalled()
    setSession({ uid: 'u1', token: async () => 'token' })
    const bodies: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)))
      throw new TypeError('network')
    }))
    expect(await deskTrade({ coinSymbol: 'SOL', side: 'BUY', quantity: '0.5', clientKey: 'k-123456789' })).toEqual({ ok: false, reason: 'offline' })
    expect(bodies).toEqual([{ coinSymbol: 'SOL', side: 'BUY', quantity: '0.5', clientKey: 'k-123456789' }, { coinSymbol: 'SOL', side: 'BUY', quantity: '0.5', clientKey: 'k-123456789' }])
    useCoins.setState({ history: { data: { items: [], next: null }, failure: null } })
    vi.stubGlobal('fetch', vi.fn(async (u: string) => (String(u).includes('/vault/trade') ? new Response(JSON.stringify({ data: { ...view, replayed: false } }), { status: 201 }) : new Response('{}', { status: 503 }))))
    const r = await deskTrade({ coinSymbol: 'SOL', side: 'BUY', quantity: '0.5', clientKey: 'k-123456789' })
    expect(r.ok).toBe(true)
    expect(useCoins.getState().history?.data?.items.map((x) => x.id)).toEqual(['t1'])
  })

  it('the screen: one trade call, only from the confirm step; a new amount or side is a new key; no price, no key', () => {
    const src = webFile('src/screens/Coins.tsx')
    expect(src.match(/deskTrade\(/g)).toHaveLength(1)
    const confirm = src.slice(src.indexOf('data-desk-confirm') - 200, src.indexOf('data-desk-confirm'))
    expect(confirm).toContain('onPointerDown={() => void trade()}')
    expect(src).toMatch(/useEffect\(\(\) => \{\s*setKey\(newKey\(\)\)\s*setConfirming\(false\)\s*\}, \[input, side\]\)/)
    expect(src).toContain("disabled={!ready || !live || busy}")
    expect(src).toContain("const live = status === 'live' && quote != null")
  })
})

describe.skipIf(!has(COIN))(`4 · Server sk-coin ${COIN}: holdings rows`, () => {
  it('coin rows carry coinSymbol · quantityE8 · availableQuantityE8 (E8 integer text); quantity stays 0', () => {
    const d = serverFile(COIN, 'DURUM.md')
    for (const l of ['coinSymbol          "SOL" | "BTC" | "ETH" | "JUP" | "PAXG"', 'quantityE8          "50000000"', 'availableQuantityE8 "30000000"', 'quantity            0']) expect(d, l).toContain(l)
    const svc = serverFile(COIN, 'src/features/user/item/user.item.service.ts')
    expect(svc).toMatch(/quantityE8/)
    expect(svc).toMatch(/availableQuantityE8/)
  })
})

describe('5 · the arena/MF boards’ tier and the royale seat keyboard', () => {
  const seat = { userId: 'u1', handle: 'neo', you: true, equityUsd: 1000, pnlPct: 0, out: false, place: null, gold: null, points: null, hasPosition: false }
  const royale = (seats: unknown[], you: unknown) => ({
    id: 'r1', status: 'LIVE', market: 'BTC', slotAt: '2026-10-02T10:00:00.000Z', startsInMs: 0, eliminationMs: 60000, bankrollUsd: 1000, live: true, seatCount: 2, seatsMax: 20, standing: 1, nextOutAt: null, nextOutInMs: null, seats, you,
  })
  it('a seat’s keyboard reads when sent (tier +plus · leverage · battery); the default slot has no tier; older server null', () => {
    const kb = { tier: 'paragon', plus: 3, leverage: 2.3, batteryGold: 2 }
    const you = { place: null, out: false, gold: null, points: null, cashUsd: 1000, position: null, keyboard: kb }
    const parsed = parseRoyaleView(royale([{ ...seat, keyboard: kb }, { ...seat, userId: 'u2', you: false, keyboard: { tier: null, plus: null, leverage: 1, batteryGold: 1 } }], you))
    if (parsed) {
      expect(parsed.seats.map((s) => s.keyboard?.tier ?? null)).toEqual(['paragon', null])
      expect(parsed.you?.keyboard).toEqual(kb)
    }
    const older = parseRoyaleView(royale([seat], { ...you, keyboard: undefined }))
    if (older) expect(older.seats[0]!.keyboard).toBeNull()
    expect(parseRoyaleView(royale([{ ...seat, keyboard: { tier: 'paragon', plus: null, leverage: 2, batteryGold: 1 } }], you))).toBeNull()
    // The fixture must actually parse (otherwise the checks above would not run).
    expect(parsed).not.toBeNull()
  })

  it('the arena and Merge Fall board cards draw the server’s tier; the royale list draws the seat keyboard', () => {
    expect(webFile('src/screens/arena/ArenaShared.tsx')).toContain('{board?.you?.tier && <span')
    expect(webFile('src/screens/MergeFall.tsx')).toContain('{board?.you?.tier && <span')
    expect(webFile('src/screens/MergeFall.tsx')).toContain('{board?.rows[0]?.tier && <span')
    expect(webFile('src/screens/arena/ServerArena.tsx')).toContain('{s.keyboard && <span')
  })
})

describe.skipIf(!has(UCLAR))(`5b · Server sk-lfk-uclar ${UCLAR}: seat keyboards`, () => {
  it('seats[].keyboard and you.keyboard: { tier|null, plus|null, leverage, batteryGold } (royale.ts koltukKlavyesi)', () => {
    const r = serverFile(UCLAR, 'src/features/sk-arena/royale.ts')
    const fn = block(r, /const koltukKlavyesi = /)
    for (const f of ['tier: (k.tier as', 'plus: k.plus ?? null', 'leverage: dec(k.leverage) ?? FUN_KALDIRACI', 'batteryGold: k.batteryGold ?? MAC_BATARYASI_GOLD']) expect(fn, f).toContain(f)
    expect(r).toContain('keyboard: koltukKlavyesi(k),')
    expect(r).toContain('keyboard: ben.keyboard,')
  })
})

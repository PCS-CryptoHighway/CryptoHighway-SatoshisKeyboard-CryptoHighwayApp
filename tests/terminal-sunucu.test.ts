import { execFileSync } from 'node:child_process'
import { generateKeyPairSync, createHash, sign, type KeyObject } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { markPosition } from '@ch/sk-core/rules/perps'
import { parseBoardCopy, parsePosition, parsePositions, parsePrivacy, parseQuote, parseSigningKey, parseTrade, parseTradePage, parseClosedDetail, terminalCode, TERMINAL_CODES, type ServerTrade, type SigningKey } from '../src/api/terminal'
import { parseFunBoard } from '../src/api/sk'
import { canonicalOf, signedRecord, verifyServerTrade } from '../src/core/imza'
import { positionFromServer } from '../src/store/sunucu/terminal'

// W4-yazma · the web terminal against the game server's own code, at the commit the contract was taken from.
// No server answer here is written by hand:
//   1. the server's pure terminal rules (adapter, rules, perps, trade-log; no prisma, no express — `sk_saf_kural_guard`)
//      are taken out of git at CONTRACT_SHA and run as they are; its DTO builders (`pozisyonDto`, `ch13Dto`,
//      `kapanisDto`) run as their own source text. The record is signed the way `terminal.imza.ts` signs it (Node
//      `crypto.sign(null, …)`, Ed25519) and the browser path checks it with WebCrypto.
//   2. the server's source text: every field a parser reads, every field the web sends, every code it explains.

export const CONTRACT_SHA = 'f7b4404f'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))

function serverFile(path: string): string {
  return execFileSync('git', ['-C', SERVER, 'show', `${CONTRACT_SHA}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
}

// The text of one function (or type) in a server file, from its declaration to the next top-level declaration.
function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z]+ = \(|\/\/ ── )/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}

function expectFields(text: string, fields: readonly string[], where: string) {
  for (const f of fields) {
    if (/^\w+$/.test(f)) expect(text, `${where} · ${f}`).toMatch(new RegExp(`\\b${f}\\b`))
    else expect(text, `${where} · ${f}`).toContain(f)
  }
}

// ── 1. the server's own pure code ───────────────────────────────────────────────────────────────────────────────

const PURE = [
  'src/features/sk-terminal/terminal.adapter.ts',
  'src/features/sk-terminal/terminal.rules.ts',
  'src/features/sk-terminal/p1x.ts',
  'src/features/sk-piyasa/perps.rules.ts',
  'src/features/sk-piyasa/trade-log.rules.ts',
  'src/features/sk-cekirdek/sk.config.ts',
  'src/features/sk-cekirdek/para.rules.ts',
  'src/features/sk-cekirdek/sha256.rules.ts',
  'src/features/sk-klavye/keyboard.rules.ts',
  'src/features/market/coin-kapsami.ts',
]

/* eslint-disable @typescript-eslint/no-explicit-any */
type ServerCode = {
  adapter: any
  rules: any
  p1x: any
  perps: any
  tradeLog: any
  config: any
  dto: { pozisyonDto: (r: any, now: number) => any; kapanisDto: (r: any) => any; strikeKapanisDto: (s: any) => any; strikeKaydiSatirdan: (s: any) => { t: any; d: any }; modAdi: (m: string | null) => string }
}

// The server's DTO section (`// ── DTO'lar` … `// ── GET /markets`) as its own module: the same text, with the
// pure imports it uses. A changed DTO builder changes this module. Since S2-b' the section names the keyboard a row
// was opened on (`satirKlavyesi` → `terminalKlavyesi` → `kusanilmisGorunum`, with `ENUM_TIER`): those few lines are
// taken from their own files too (the files themselves reach the database, so only the pure lines are lifted).
function dtoModule(service: string): string {
  const from = service.indexOf("// ── DTO'lar")
  const to = service.indexOf('// ── GET /markets')
  expect(from).toBeGreaterThan(0)
  expect(to).toBeGreaterThan(from)
  const klavye = serverFile('src/features/sk-klavye/klavye.service.ts')
  const kusanma = serverFile('src/features/sk-klavye/kusanma.service.ts')
  return [
    "import { markPosition } from '../sk-piyasa/perps.rules'",
    "import { istemciDolari, sayi } from './p1x'",
    "import { dbdenYon, satirdanKapanis, satirdanPozisyon, type KapanmisSatir } from './terminal.adapter'",
    "import { imzaliKayit, karne, klavyeOzeti, strikeKaydi, VARSAYILAN_KLAVYE, type KlavyeOzeti, type TerminalKlavyesi, type TerminalModu } from './terminal.rules'",
    "import type { Tier } from '../sk-klavye/keyboard.rules'",
    'type Satir = any',
    'type KlavyeliSatir = any',
    'type SkKeyboard = any',
    'type SkStrike = any',
    'type SkTier = string',
    'type Position = any',
    'type CloseReason = any',
    'type CostBreakdown = any',
    'type KusanilmisKlavye = TerminalKlavyesi',
    block(klavye, /export const TIER_ENUM: /),
    block(klavye, /export const ENUM_TIER = /),
    block(kusanma, /export const kusanilmisGorunum = /),
    block(service, /const terminalKlavyesi = /),
    block(service, /function satirKlavyesi\(/),
    service.slice(from, to),
    'export { modAdi }',
  ].join('\n')
}

async function loadServerCode(): Promise<ServerCode> {
  const dir = join(import.meta.dirname, '..', 'node_modules', '.cache', 'terminal-sunucu', CONTRACT_SHA)
  for (const path of PURE) {
    mkdirSync(join(dir, path, '..'), { recursive: true })
    writeFileSync(join(dir, path), serverFile(path))
  }
  writeFileSync(join(dir, 'src/features/sk-terminal/dto.shim.ts'), dtoModule(serverFile('src/features/sk-terminal/terminal.service.ts')))
  const at = (p: string) => import(/* @vite-ignore */ join(dir, p))
  return {
    adapter: await at('src/features/sk-terminal/terminal.adapter.ts'),
    rules: await at('src/features/sk-terminal/terminal.rules.ts'),
    p1x: await at('src/features/sk-terminal/p1x.ts'),
    perps: await at('src/features/sk-piyasa/perps.rules.ts'),
    tradeLog: await at('src/features/sk-piyasa/trade-log.rules.ts'),
    config: await at('src/features/sk-cekirdek/sk.config.ts'),
    dto: await at('src/features/sk-terminal/dto.shim.ts'),
  }
}

// A server key pair, made here the way the server's key is shaped (Ed25519; raw 32-byte public key, base64; keyId =
// sha256(raw) first 16 hex — terminal.imza.ts anahtarKur). Not the server's key: that one never leaves `secrets/`.
const SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')
function serverKeyPair(): { priv: KeyObject; key: SigningKey } {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const der = publicKey.export({ type: 'spki', format: 'der' })
  expect(der.subarray(0, 12).equals(SPKI_PREFIX)).toBe(true)
  const raw = Buffer.from(der.subarray(12))
  return { priv: privateKey, key: { keyId: createHash('sha256').update(raw).digest('hex').slice(0, 16), publicKey: raw.toString('base64'), alg: 'ed25519' } }
}

const NOW = Date.UTC(2026, 9, 1, 12, 0, 0)

// An SK_1 row as the server writes it on open (terminal.service.ts pozisyonAc → pozisyondanSatir).
function openRow(sc: ServerCode, a: { id: string; marketId: string; side: 'long' | 'short'; margin: number; price: number; mode: 'play' | 'craft'; tp?: number | null; sl?: number | null; trailPct?: number | null }) {
  const market = sc.config.MARKET_BY_ID[a.marketId]
  const pos = sc.perps.openPosition({
    id: a.id, market, side: a.side, margin: a.margin, leverage: sc.rules.FUN_KALDIRACI, markPrice: a.price, now: NOW,
    keyboardId: sc.rules.VARSAYILAN_KLAVYE, mode: a.mode, tp: a.tp ?? null, sl: a.sl ?? null, trailPct: a.trailPct ?? null,
  })
  const row = { id: a.id, status: 'OPEN', ...sc.adapter.pozisyondanSatir(pos, market, `open-${a.id}`) }
  if (a.mode === 'craft') row.skMode = 'RANKED'
  return row
}

// The same row after the server closed it (terminal.service.ts kapanisTransaction) and signed it (kaydiImzala).
function closeRow(sc: ServerCode, row: any, price: number, closedAt: number, reason: string, priv: KeyObject | null, key: SigningKey | null) {
  const pos = sc.adapter.satirdanPozisyon(row)
  const t = sc.perps.closePosition(pos, price, closedAt, reason)
  const closed = {
    ...row,
    status: 'CLOSED',
    closedAt: new Date(closedAt),
    closePrice: price.toFixed(6),
    closeReason: sc.adapter.sebeptenDb(reason),
    costBorrowP1x: sc.p1x.pozisyonP1x(t.costs.borrow),
    costCloseP1x: sc.p1x.pozisyonP1x(t.costs.close),
    costSlipExitP1x: sc.p1x.pozisyonP1x(pos.qty * Math.abs(price - t.exitPrice)),
    payoutP1x: String(sc.p1x.usdToP1x(t.payout)),
    signature: null as string | null,
    signatureKeyId: null as string | null,
    signatureVersion: null as string | null,
  }
  if (priv && key) {
    const record = sc.rules.imzaliKayit(sc.adapter.satirdanKapanis(closed).d)
    closed.signature = sign(null, Buffer.from(sc.tradeLog.canonicalTrade(record), 'utf8'), priv).toString('base64')
    closed.signatureKeyId = key.keyId
    closed.signatureVersion = 'v2-ed25519'
  }
  return closed
}

// Exactly what travels: JSON out of the server, JSON into the browser.
const wire = <T>(x: T): unknown => JSON.parse(JSON.stringify(x))

const subtle = globalThis.crypto.subtle

describe.skipIf(!serverAvailable)(`the server's own terminal code at ${CONTRACT_SHA}, checked by the browser path`, () => {
  let sc: ServerCode
  let pair: { priv: KeyObject; key: SigningKey }
  beforeAll(async () => {
    sc = await loadServerCode()
    pair = serverKeyPair()
  })

  it('the canonical text is the same source on both sides (trade-log V2)', () => {
    const tail = (s: string) => s.slice(s.indexOf('const SIGNED_FIELDS_V1'))
    const server = tail(serverFile('src/features/sk-piyasa/trade-log.rules.ts'))
    const web = tail(readFileSync(join(import.meta.dirname, '..', 'packages', 'sk-core', 'src', 'rules', 'trade-log.ts'), 'utf8'))
    expect(server.length).toBeGreaterThan(200)
    expect(web).toBe(server)
  })

  it('a Fun close the server signed is valid in the browser, and its canonical text is the server’s', async () => {
    const row = openRow(sc, { id: '11111111-1111-4111-8111-111111111111', marketId: 'BTC', side: 'long', margin: 250, price: 64_000.5, mode: 'play', tp: 66_000, sl: 62_000 })
    const closed = closeRow(sc, row, 64_812.25, NOW + 3 * 3_600_000 + 1234, 'manual', pair.priv, pair.key)
    const dto = sc.dto.kapanisDto(closed)
    const trade = parseTrade(wire(dto))
    expect(trade).not.toBeNull()
    const record = sc.rules.imzaliKayit(sc.adapter.satirdanKapanis(closed).d)
    expect(canonicalOf(trade!)).toBe(sc.tradeLog.canonicalTrade(record))
    expect(canonicalOf(trade!)).toContain('|mode=play|waived=false|')
    expect(await verifyServerTrade(trade!, pair.key, subtle)).toBe('valid')
  })

  it('a Ranked short liquidated is valid too (mode craft, payout 0)', async () => {
    const row = openRow(sc, { id: '22222222-2222-4222-8222-222222222222', marketId: 'SOL', side: 'short', margin: 80, price: 151.3, mode: 'craft' })
    const pos = sc.adapter.satirdanPozisyon(row)
    const liq = sc.perps.markPosition(pos, pos.entryPrice, NOW).liqPrice
    const closed = closeRow(sc, row, liq * 1.001, NOW + 600_000, 'liquidation', pair.priv, pair.key)
    const trade = parseTrade(wire(sc.dto.kapanisDto(closed)))!
    expect(trade.mode).toBe('ranked')
    expect(trade.reason).toBe('liquidation')
    expect(canonicalOf(trade)).toContain('|mode=craft|')
    expect(await verifyServerTrade(trade, pair.key, subtle)).toBe('valid')
  })

  // X408 (iOS X406 twin): a Classic SK_1 close (skMode null, Marketplace) is signed with the play rules' word
  // (terminal.adapter skdenMod), while its card says `classic` (terminal.service modAdi). Before X408 the parser
  // refused `classic`, and that one card took the whole record page down with it.
  it('a Classic close the server signed: the card says classic, the canonical text says play, valid in the browser; its page is read', async () => {
    const row = openRow(sc, { id: '2a2a2a2a-2a2a-4a2a-8a2a-2a2a2a2a2a2a', marketId: 'BTC', side: 'long', margin: 5, price: 64_388.928249, mode: 'play' })
    row.skMode = null
    const closed = closeRow(sc, row, 64_364.602896, NOW + 33_888, 'manual', pair.priv, pair.key)
    const dto = sc.dto.kapanisDto(closed)
    expect(dto.mode).toBe('classic')
    const trade = parseTrade(wire(dto))
    expect(trade?.mode).toBe('classic')
    const record = sc.rules.imzaliKayit(sc.adapter.satirdanKapanis(closed).d)
    expect(canonicalOf(trade!)).toBe(sc.tradeLog.canonicalTrade(record))
    expect(canonicalOf(trade!)).toContain('|mode=play|waived=false|')
    expect(await verifyServerTrade(trade!, pair.key, subtle)).toBe('valid')
    expect(await verifyServerTrade({ ...trade!, pnlNetUsd: trade!.pnlNetUsd + 0.01 }, pair.key, subtle)).toBe('invalid')
    // Fun and Classic share the play word (KARAR 2 A: the signature does not tell them apart); Ranked does not.
    expect(await verifyServerTrade({ ...trade!, mode: 'ranked' }, pair.key, subtle)).toBe('invalid')
    const fun = sc.dto.kapanisDto(closeRow(sc, openRow(sc, { id: '2b2b2b2b-2b2b-4b2b-8b2b-2b2b2b2b2b2b', marketId: 'ETH', side: 'short', margin: 10, price: 2_480.4, mode: 'play' }), 2_470.1, NOW + 60_000, 'manual', pair.priv, pair.key))
    const page = parseTradePage(wire({ items: [dto, fun], next: null, monthCostsUsd: 0.03 }))
    expect(page?.items.map((t) => t.mode)).toEqual(['classic', 'fun'])
    expect(page?.rows.map((r) => ('unreadable' in r ? 'unreadable' : r.mode))).toEqual(['classic', 'fun'])
  })

  it('every signed field, changed, breaks the signature: the record is checked, not the claim', async () => {
    const row = openRow(sc, { id: '33333333-3333-4333-8333-333333333333', marketId: 'ETH', side: 'short', margin: 120, price: 2_480.4, mode: 'play', trailPct: 1.5 })
    const trade = parseTrade(wire(sc.dto.kapanisDto(closeRow(sc, row, 2_455.1, NOW + 7_200_000, 'trailing-stop', pair.priv, pair.key))))!
    expect(await verifyServerTrade(trade, pair.key, subtle)).toBe('valid')
    const tampered: Array<[string, ServerTrade]> = [
      ['id', { ...trade, id: '33333333-3333-4333-8333-333333333334' }],
      ['marketId', { ...trade, marketId: 'BTC' }],
      ['side', { ...trade, side: 'long' }],
      ['leverage', { ...trade, leverage: trade.leverage + 1 }],
      ['marginUsd', { ...trade, marginUsd: trade.marginUsd + 0.01 }],
      ['sizeUsd', { ...trade, sizeUsd: trade.sizeUsd + 0.01 }],
      ['entryPrice', { ...trade, entryPrice: trade.entryPrice + 0.01 }],
      ['exitPrice', { ...trade, exitPrice: trade.exitPrice - 0.01 }],
      ['openedAt', { ...trade, openedAt: new Date(Date.parse(trade.openedAt) + 1).toISOString() }],
      ['closedAt', { ...trade, closedAt: new Date(Date.parse(trade.closedAt) - 1).toISOString() }],
      ['reason', { ...trade, reason: 'manual' }],
      ['payoutUsd', { ...trade, payoutUsd: trade.payoutUsd + 0.01 }],
      ['pnlNetUsd', { ...trade, pnlNetUsd: trade.pnlNetUsd + 0.01 }],
      ['mode', { ...trade, mode: 'ranked' }],
      ['pnlPct', { ...trade, pnlPct: trade.pnlPct + 0.001 }],
      ['costs.total', { ...trade, costs: { ...trade.costs, total: trade.costs.total - 0.01 } }],
    ]
    for (const [field, t] of tampered) expect(await verifyServerTrade(t, pair.key, subtle), field).toBe('invalid')
    const sig = Buffer.from(trade.signature!, 'base64')
    sig[10] = (sig[10]! + 1) % 256
    expect(await verifyServerTrade({ ...trade, signature: sig.toString('base64') }, pair.key, subtle)).toBe('invalid')
  })

  it('another key, a key not named by its id, an unknown version, no WebCrypto: never "valid"', async () => {
    const row = openRow(sc, { id: '44444444-4444-4444-8444-444444444444', marketId: 'JUP', side: 'long', margin: 50, price: 0.4123, mode: 'play' })
    const trade = parseTrade(wire(sc.dto.kapanisDto(closeRow(sc, row, 0.4211, NOW + 60_000, 'take-profit', pair.priv, pair.key))))!
    const other = serverKeyPair()
    expect(await verifyServerTrade(trade, other.key, subtle)).toBe('unknown-key')
    // A key that claims the record's id but is another key: its own id does not match it.
    expect(await verifyServerTrade(trade, { ...other.key, keyId: pair.key.keyId }, subtle)).toBe('unknown-key')
    expect(await verifyServerTrade(trade, null, subtle)).toBe('unknown-key')
    expect(await verifyServerTrade({ ...trade, signatureVersion: 'v3-ed25519' }, pair.key, subtle)).toBe('unsupported')
    expect(await verifyServerTrade(trade, pair.key, null)).toBe('unsupported')
    // Signed by the other key while claiming this one: invalid, not valid.
    const forged = sign(null, Buffer.from(canonicalOf(trade), 'utf8'), other.priv).toString('base64')
    expect(await verifyServerTrade({ ...trade, signature: forged }, pair.key, subtle)).toBe('invalid')
  })

  it('a close without a server key (K4) is unsigned: three nulls, never "valid"', async () => {
    const row = openRow(sc, { id: '55555555-5555-4555-8555-555555555555', marketId: 'BTC', side: 'short', margin: 10, price: 64_000, mode: 'play' })
    const dto = sc.dto.kapanisDto(closeRow(sc, row, 63_900, NOW + 1_000, 'manual', null, null))
    expect([dto.signature, dto.signatureKeyId, dto.signatureVersion]).toEqual([null, null, null])
    const trade = parseTrade(wire(dto))!
    expect(await verifyServerTrade(trade, pair.key, subtle)).toBe('unsigned')
    // Half a signature is not the contract.
    expect(parseTrade({ ...(wire(dto) as object), signature: 'x' })).toBeNull()
  })

  it('the open position card marks with the server’s numbers (§4.6: display only, same rules)', () => {
    const row = openRow(sc, { id: '66666666-6666-4666-8666-666666666666', marketId: 'ETH', side: 'long', margin: 333.33, price: 2_501.07, mode: 'play', tp: 2_700, sl: 2_300, trailPct: 2 })
    const dto = sc.dto.pozisyonDto(row, NOW)
    const p = parsePosition(wire(dto))
    expect(p?.rulesVersion).toBe('SK_1')
    const web = positionFromServer(p!)!
    const server = sc.adapter.satirdanPozisyon(row)
    for (const [price, at] of [[2_550.5, NOW + 3_600_000], [2_420.25, NOW + 9 * 3_600_000], [2_501.07, NOW]] as const) {
      const w = markPosition(web, price, at)
      const s = sc.perps.markPosition(server, price, at)
      // The DTO rounds dollar amounts to cents (p1x.ts istemciDolari): the card may differ by cents, never more.
      // The liquidation price is compared in dollars (Δprice × qty): at 1× it sits near zero, where a cent of
      // collateral is a large share of the price but still a cent.
      expect(Math.abs(w.pnlNet - s.pnlNet), `pnl ${price}`).toBeLessThan(0.02)
      expect(Math.abs(w.liqPrice - s.liqPrice) * server.qty, `liq ${price}`).toBeLessThan(0.02)
      expect(w.exitPrice).toBeCloseTo(s.exitPrice, 6)
    }
    expect(Math.abs(markPosition(web, web.entryPrice, NOW).liqPrice - p!.liqPrice!) * server.qty).toBeLessThan(0.02)
  })

  it('a 1.3 row (CH_13) comes in the same list with nulls and no SK rules; the list reads both', () => {
    const ch13 = { id: 'c1', symbol: 'PAXG', side: 'REINFORCE', rulesVersion: 'CH_13', powerMultiplier: 3, energyP1x: '150000', baseEnergy: '50000', deploymentIndex: '2650.5', openedAt: new Date(NOW), takeProfit: null, stopLoss: '2600', status: 'OPEN', skMode: null }
    const sk1 = sc.dto.pozisyonDto(openRow(sc, { id: '77777777-7777-4777-8777-777777777777', marketId: 'SOL', side: 'long', margin: 25, price: 150, mode: 'play' }), NOW)
    const list = parsePositions(wire({ open: [sc.dto.pozisyonDto(ch13, NOW), sk1] }))
    expect(list?.map((p) => [p.rulesVersion, p.mode, p.marketId])).toEqual([['CH_13', 'classic', 'PAXG'], ['SK_1', 'fun', 'SOL']])
    expect(positionFromServer(list![0]!)).toBeNull()
    expect(list![0]!.sl).toBe(2600)
  })

  it('the quote is the rules’ quote at the server’s tick, with the leverage and battery it will take', () => {
    const market = sc.config.MARKET_BY_ID.BTC
    const q = sc.perps.quote(market, 'long', 250, sc.rules.FUN_KALDIRACI, 64_000)
    const body = { ...q, leverage: sc.rules.FUN_KALDIRACI, battery: sc.rules.funBataryasi(sc.rules.FUN_KALDIRACI), markPrice: 64_000, priceAt: new Date(NOW).toISOString(), keyboard: sc.rules.klavyeOzeti(null) }
    const parsed = parseQuote(wire(body))
    expect(parsed?.openFee).toBe(q.openFee)
    expect(parsed?.battery).toEqual({ gold: 1, h2o: 0, networkFeeH2o: 0 })
    expect(parsed?.keyboard).toMatchObject({ id: null, tier: 'standard', plus: 0 })
    expect(parseQuote({ ...body, battery: undefined })).toBeNull()
    // The quote's keyboard is never null on this server; a broken one is malformed. An older server (no field) → null.
    expect(parseQuote({ ...body, keyboard: null })).toBeNull()
    expect(parseQuote({ ...body, keyboard: undefined })?.keyboard).toBeNull()
  })

  it('the socket’s close report carries the same signed card', async () => {
    const row = openRow(sc, { id: '88888888-8888-4888-8888-888888888888', marketId: 'BTC', side: 'long', margin: 40, price: 64_000, mode: 'play', sl: 63_000 })
    const sk = sc.dto.kapanisDto(closeRow(sc, row, 62_990, NOW + 5_000, 'stop-loss', pair.priv, pair.key))
    const payload = { positionId: row.id, closeReason: 'STOP_LOSS', pnl: '-1', baseEnergy: '4000', symbol: 'BTC', side: 'REINFORCE', rulesVersion: 'SK_1', reason: sk.reason, costs: sk.costs, pnlNetUsd: sk.pnlNetUsd, payoutUsd: sk.payoutUsd, signature: sk.signature, signatureKeyId: sk.signatureKeyId, signatureVersion: sk.signatureVersion, trade: sk }
    const t = parseClosedDetail(wire(payload))
    expect(t?.reason).toBe('stop-loss')
    expect(await verifyServerTrade(t!, pair.key, subtle)).toBe('valid')
    // A 1.3 close (no SK card) is not an SK record.
    expect(parseClosedDetail({ ...payload, rulesVersion: undefined, trade: undefined })).toBeNull()
  })

  // S2-b' · the First Strike record: the same canonical record and signature as the terminal's; its costs are real
  // (no fee forgiveness, KARAR 3 + 10) and only marked as the wake-up's gift.
  it('a First Strike the server signed is valid in the browser, marked first-strike and gifted, with its real costs', async () => {
    const market = sc.config.MARKET_BY_ID.ETH
    const position = sc.perps.openPosition({ id: 'fs-1', market, side: 'long', margin: 100, leverage: 5, markPrice: 2_480.4, now: NOW, keyboardId: '', mode: 'play', tp: null, sl: null, trailPct: null })
    const closedAt = NOW + 90_000
    const t = sc.perps.closePosition(position, 2_511.9, closedAt, 'strike-timer')
    const k = sc.rules.karne(t, position.markAtOpen, 2_511.9)
    const row: any = {
      id: '99999999-9999-4999-8999-999999999999',
      position: wire(position),
      result: { exitPrice: t.exitPrice, gross: k.gross, costs: t.costs, pnlNet: t.pnlNet, pnlPct: t.pnlPct, movePct: k.movePct, breakEvenMovePct: k.breakEvenMovePct },
      closedAt: new Date(closedAt),
      closeReason: 'strike-timer',
      signature: null, signatureKeyId: null, signatureVersion: null,
    }
    // strike.service.ts: `kaydiImzalaVarsa(strikeKaydiSatirdan(yazilan).t)` — the record the row itself yields.
    const record = sc.dto.strikeKaydiSatirdan(row).t
    row.signature = sign(null, Buffer.from(sc.tradeLog.canonicalTrade(record), 'utf8'), pair.priv).toString('base64')
    row.signatureKeyId = pair.key.keyId
    row.signatureVersion = 'v2-ed25519'
    const trade = parseTrade(wire(sc.dto.strikeKapanisDto(row)))!
    expect(trade).not.toBeNull()
    expect([trade.source, trade.costsGifted, trade.reason, trade.mode]).toEqual(['first-strike', true, 'strike-timer', 'fun'])
    expect(trade.costs.total).toBeGreaterThan(0)
    expect(canonicalOf(trade)).toBe(sc.tradeLog.canonicalTrade(record))
    expect(canonicalOf(trade)).toContain('|mode=play|waived=false|')
    expect(await verifyServerTrade(trade, pair.key, subtle)).toBe('valid')
    // A terminal close says where it comes from too, and that the wallet paid.
    const term = parseTrade(wire(sc.dto.kapanisDto(closeRow(sc, openRow(sc, { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', marketId: 'BTC', side: 'short', margin: 50, price: 64_000, mode: 'play' }), 63_500, NOW + 1_000, 'manual', pair.priv, pair.key))))!
    expect([term.source, term.costsGifted]).toEqual(['terminal', false])
    // Anything else in those two fields is not the contract.
    expect(parseTrade({ ...(wire(sc.dto.strikeKapanisDto(row)) as object), source: 'gift' })).toBeNull()
    expect(parseTrade({ ...(wire(sc.dto.strikeKapanisDto(row)) as object), costsGifted: 'yes' })).toBeNull()
  })

  // S2-b' · the live board: each row's live part is the server's pure rule (`tahtaCanli`), the copy answer and the
  // privacy body are what `kopyala` / `gizlilikOku` return.
  it('the live board: live, flat and hidden rows read as the server writes them; hidden carries nothing live', () => {
    const row = openRow(sc, { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', marketId: 'SOL', side: 'short', margin: 60, price: 151.2, mode: 'play' })
    const pos = sc.adapter.satirdanPozisyon(row)
    const kb = { tier: 'ancient', plus: 4, legend: false }
    const live = sc.rules.tahtaCanli({ hideLive: false, blockCopy: false }, pos, kb, 149.9, NOW + 120_000)
    const blocked = sc.rules.tahtaCanli({ hideLive: false, blockCopy: true }, pos, kb, null, NOW + 120_000)
    const flat = sc.rules.tahtaCanli({ hideLive: false, blockCopy: false }, null, null, null, NOW)
    const hidden = sc.rules.tahtaCanli({ hideLive: true, blockCopy: false }, pos, kb, 149.9, NOW)
    const equipped = sc.rules.klavyeOzeti({ id: 'kb-1', tier: 'ancient', plus: 4, serial: 1, legend: false, trialEndsAt: null })
    // terminal.service.ts tahta › satir: { ...x, marketId, side, state, position, copyable, keyboard }
    const line = (rank: number, c: any, keyboard: any) => ({ id: `u${rank}`, handle: `p${rank}`, pnlPct: 3.5 - rank, rank, marketId: c.marketId, side: c.side, state: c.state, position: c.position, copyable: c.copyable, keyboard })
    const board = parseFunBoard(wire({ players: 4, rows: [line(1, live, equipped), line(2, blocked, null), line(3, flat, null), line(4, hidden, equipped)], me: line(3, flat, null) }))!
    expect(board).not.toBeNull()
    const [a, b, c, d] = board.rows
    expect([a.state, a.marketId, a.side, a.copyable]).toEqual(['live', 'SOL', 'short', true])
    expect(a.position).toMatchObject({ marketId: 'SOL', side: 'short', leverage: pos.leverage, keyboard: { tier: 'ancient', plus: 4 }, ageMs: 120_000 })
    expect(a.position!.pnlPct).toBeCloseTo(sc.perps.markPosition(pos, 149.9, NOW + 120_000).pnlPct, 10)
    expect([b.state, b.copyable, b.position!.pnlPct]).toEqual(['live', false, null])
    expect([c.state, c.marketId, c.side, c.position]).toEqual(['flat', null, null, null])
    expect([d.state, d.marketId, d.side, d.position, d.copyable]).toEqual(['hidden', null, null, null, false])
    expect(a.keyboard).toMatchObject({ id: 'kb-1', tier: 'ancient', plus: 4 })
    // The copy rule: hidden or blocked → COPY_BLOCKED, flat → NOTHING_TO_COPY, live → copy.
    expect([live, blocked, flat, hidden].map((x) => sc.rules.kopyaSorunu(x))).toEqual([null, 'COPY_BLOCKED', 'NOTHING_TO_COPY', 'COPY_BLOCKED'])
    // A hidden row that leaks a market, or a live row without its position, is not the contract.
    expect(parseFunBoard(wire({ players: 1, rows: [{ ...line(1, hidden, null), marketId: 'SOL' }], me: null }))).toBeNull()
    expect(parseFunBoard(wire({ players: 1, rows: [{ ...line(1, live, null), position: null }], me: null }))).toBeNull()
    // An older server's row (no live part) reads with no live claim at all.
    expect(parseFunBoard({ players: 1, rows: [{ id: 'u1', handle: 'p1', pnlPct: 1, marketId: 'BTC', rank: 1 }], me: null })!.rows[0]).toMatchObject({ state: null, marketId: null, position: null })
    // kopyala → { marketId, side, from, keyboard } · gizlilikOku → { hideLive, blockCopy }
    expect(parseBoardCopy(wire({ marketId: live.marketId, side: live.side, from: { id: 'u1', handle: 'p1' }, keyboard: sc.rules.klavyeOzeti(null) }))).toMatchObject({ marketId: 'SOL', side: 'short', from: { handle: 'p1' }, keyboard: { id: null } })
    expect(parsePrivacy(wire(sc.rules.GIZLILIK_YOK))).toEqual({ hideLive: false, blockCopy: false })
    expect(parsePrivacy({ hideLive: true })).toBeNull()
  })

  it('a position names the keyboard it was opened on: the default slot, or the player’s own keyboard', () => {
    const row = openRow(sc, { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', marketId: 'BTC', side: 'long', margin: 100, price: 64_000, mode: 'play' })
    const slot = parsePosition(wire(sc.dto.pozisyonDto(row, NOW)))!
    expect(slot.keyboard).toMatchObject({ id: null, tier: 'standard', plus: 0, leverage: sc.rules.FUN_KALDIRACI, serial: null, legend: false, trialEndsAt: null })
    const own = { ...row, keyboardRef: 'kb-7', skKeyboard: { id: 'kb-7', tier: 'PARAGON', plus: 30, serial: 7, legend: false, trialEndsAt: null } }
    const p = parsePosition(wire(sc.dto.pozisyonDto(own, NOW)))!
    expect(p.keyboard).toMatchObject({ id: 'kb-7', tier: 'paragon', plus: 30, serial: 7, legend: false })
    expect(p.keyboard!.leverage).toBe(sc.rules.klavyeKaldiraci({ tier: 'paragon', plus: 30, legend: false }))
    expect(p.keyboard!.name.length).toBeGreaterThan(0)
    // A 1.3 row carries none; a keyboard that is not the contract makes the row malformed.
    expect(parsePosition({ ...(wire(sc.dto.pozisyonDto(own, NOW)) as object), keyboard: { id: 'kb-7' } })).toBeNull()
  })
})

// ── 2. the server's source text ─────────────────────────────────────────────────────────────────────────────────

describe.skipIf(!serverAvailable)(`the server's source at ${CONTRACT_SHA} still takes and gives what the web sends and reads`, () => {
  const dir = 'src/features/sk-terminal'

  it('routes: /sk (after the authenticator) → /terminal → the seven endpoints the web calls, with their methods', () => {
    expect(serverFile('src/app.ts')).toContain("app.use('/sk', skKimlikliRouter);")
    expect(serverFile('src/features/sk/sk.kimlikli.route.ts')).toContain("router.use('/terminal', skModulKapisi(SK_TERMINAL_BAYRAGI), terminalRouter);")
    const route = serverFile(`${dir}/terminal.route.ts`)
    for (const line of [
      "router.get('/signing-key', imzaAnahtariHandler);",
      "router.post('/quote', validator(kotasyonSchema), kotasyonHandler);",
      "router.post('/positions', validator(acilisSchema), acilisHandler);",
      "router.get('/positions', pozisyonlarHandler);",
      "router.patch('/positions/:id/triggers', validator(tetikSchema), tetikHandler);",
      "router.post('/positions/:id/close', validator(kapanisSchema), kapanisHandler);",
      "router.get('/trades', validator(islemlerSchema), islemlerHandler);",
      "router.get('/board', tahtaHandler);",
      "router.post('/board/:userId/copy', validator(kopyaSchema), kopyaHandler);",
      "router.get('/privacy', gizlilikOkuHandler);",
      "router.put('/privacy', validator(gizlilikSchema), gizlilikYazHandler);",
    ])
      expect(route, line).toContain(line)
  })

  it('request bodies: every field the web sends is in the server schema, with the server’s words', () => {
    const schema = serverFile(`${dir}/terminal.schema.ts`)
    expectFields(block(schema, /export const kotasyonSchema/), ['marketId', 'side', 'margin', 'mode'], 'quote')
    expectFields(block(schema, /export const acilisSchema/), ['marketId', 'side', 'margin', 'mode', 'tp', 'sl', 'trailPct', 'clientKey'], 'open')
    expectFields(block(schema, /export const tetikSchema/), ['tp', 'sl', 'trailPct', 'nullable()'], 'triggers')
    expectFields(block(schema, /export const kapanisSchema/), ['clientKey'], 'close')
    expectFields(block(schema, /export const islemlerSchema/), ['cursor', 'limit', 'max(50)'], 'trades')
    expect(schema).toContain('const anahtar = z.string().trim().min(8).max(100);')
    expectFields(block(schema, /export const gizlilikSchema/), ['hideLive', 'blockCopy'], 'privacy')
    const service = serverFile(`${dir}/terminal.service.ts`)
    expectFields(block(service, /export async function tahta\(/), ['marketId: c.marketId', 'side: c.side', 'state: c.state', 'position: c.position', 'copyable: c.copyable', 'keyboard: klavye.get(x.id) ?? null', 'players: sirali.length', 'rows: ust.map(satir)', 'me: ben ? satir(ben) : null'], 'tahta')
    expect(block(service, /export async function kopyala\(/)).toContain('return { marketId: c.marketId!, side: c.side!, from: { id: hedef.id, handle: hedef.username }, keyboard: klavyeOzeti(kb) };')
    expect(block(service, /export async function gizlilikYaz\(/)).toContain('return { hideLive: g.hideLive, blockCopy: g.blockCopy };')
    const rules = serverFile(`${dir}/terminal.rules.ts`)
    expect(rules).toContain("export const TERMINAL_PAZARLARI: readonly MarketId[] = ['BTC', 'ETH', 'SOL', 'JUP']")
    expect(rules).toContain("export const TERMINAL_TARAFLARI = ['long', 'short'] as const")
    expect(rules).toContain("export const TERMINAL_MODLARI = ['fun', 'ranked'] as const")
  })

  it('answers: every field a parser reads is in the return statement that produces it', () => {
    const service = serverFile(`${dir}/terminal.service.ts`)
    const position = ['id', 'marketId', 'side', 'mode', 'rulesVersion', 'leverage', 'marginUsd', 'collateralUsd', 'sizeUsd', 'qty', 'entryPrice', 'markAtOpen', 'openedAt', 'tp', 'sl', 'trailPct', 'trailAnchor', 'feeSnapshot', 'costsSoFar', 'open', 'impact', 'slipEntry', 'liqPrice', 'status']
    expectFields(block(service, /export function pozisyonDto\(/), position, 'pozisyonDto')
    expectFields(block(service, /function ch13Dto\(/), position.filter((f) => !['open', 'impact', 'slipEntry'].includes(f)), 'ch13Dto')
    expectFields(
      block(service, /export function kapanisDto\(/),
      ['id', 'marketId', 'side', 'mode', 'leverage', 'marginUsd', 'sizeUsd', 'entryPrice', 'exitPrice', 'openedAt', 'closedAt', 'reason', 'payoutUsd', 'pnlNetUsd', 'pnlPct', 'gross', 'costs', 'breakEvenMovePct', 'movePct', 'atr15m', 'signature', 'signatureKeyId', 'signatureVersion', "source: 'terminal' as const", 'costsGifted: false'],
      'kapanisDto',
    )
    expectFields(block(service, /export function strikeKapanisDto\(/), ["source: 'first-strike' as const", 'costsGifted: true', "mode: 'fun' as const", 'costs: t.costs,'], 'strikeKapanisDto')
    expect(block(service, /export function pozisyonDto\(/)).toContain('keyboard: satirKlavyesi(r),')
    expect(block(service, /function ch13Dto\(/)).toContain('keyboard: null,')
    expect(block(service, /export async function pozisyonlar\(/)).toContain('return { open: satirlar.map((r) => pozisyonDto(r, now.getTime())) };')
    // One list: terminal closes and settled First Strikes, newest first (S2-b').
    expectFields(block(service, /export async function islemler\(/), ['dto: () => kapanisDto(t)', 'dto: () => strikeKapanisDto(s)', 'items: sayfa.map((x) => x.dto())', 'next:', 'monthCostsUsd:'], 'islemler')
    expect(block(service, /export async function kotasyon\(/)).toContain('return { ...q, leverage, battery, markPrice: f.price, priceAt: new Date(f.at).toISOString(), keyboard: klavyeOzeti(kb) };')
    expectFields(block(serverFile(`${dir}/terminal.rules.ts`), /export type KlavyeOzeti = /), ['id', 'name', 'tier', 'plus', 'leverage', 'serial', 'legend', 'trialEndsAt'], 'KlavyeOzeti')
    expectFields(block(serverFile('src/features/sk-piyasa/perps.rules.ts'), /export type Quote = /), ['size', 'qty', 'entryPrice', 'openFee', 'impactFee', 'slippageUsd', 'closeFee', 'borrowPerHour', 'collateral', 'liqPrice', 'openCosts'], 'Quote')
    expectFields(block(serverFile(`${dir}/terminal.rules.ts`), /export type Batarya = /), ['gold', 'h2o', 'networkFeeH2o'], 'Batarya')
    expectFields(block(serverFile(`${dir}/terminal.imza.ts`), /export function acikAnahtarGovdesi\(/), ['keyId', "publicKey: k.acikHam.toString('base64')", "alg: 'ed25519'"], 'signing-key')
  })

  it('the signed record: the numbers the card carries are the record’s, the mode words, the signing call', () => {
    const service = serverFile(`${dir}/terminal.service.ts`)
    const card = block(service, /export function kapanisDto\(/)
    for (const line of ['marginUsd: t.margin,', 'sizeUsd: t.size,', 'payoutUsd: t.payout,', 'pnlNetUsd: t.pnlNet,', 'pnlPct: t.pnlPct,', 'costs: t.costs,', 'openedAt: new Date(t.openedAt).toISOString(),', 'closedAt: new Date(t.closedAt).toISOString(),', 'mode: modAdi(r.skMode),'])
      expect(card, line).toContain(line)
    expect(service).toContain("const modAdi = (m: string | null): TerminalModu | 'classic' => (m === 'RANKED' ? 'ranked' : m === 'FUN' ? 'fun' : 'classic');")
    expect(serverFile(`${dir}/terminal.adapter.ts`)).toContain("export const skdenMod = (m: SkMod | null): Mode => (m === 'RANKED' ? 'craft' : 'play')")
    expect(block(serverFile(`${dir}/terminal.rules.ts`), /export function imzaliKayit\(/)).toContain('waived: false,')
    const imza = serverFile(`${dir}/terminal.imza.ts`)
    expect(imza).toContain("export const IMZA_SURUMU = 'v2-ed25519';")
    expect(imza).toContain("const imza = sign(null, Buffer.from(canonicalTrade(t), 'utf8'), k.ozel);")
    expect(imza).toContain("createHash('sha256').update(acikHam).digest('hex').slice(0, 16)")
  })

  it('refusals: every code the web explains is one the server sends, and the field detail reaches the web', () => {
    const sources = [serverFile(`${dir}/terminal.service.ts`), serverFile(`${dir}/terminal.imza.ts`), serverFile(`${dir}/terminal.rules.ts`)].join('\n')
    for (const code of TERMINAL_CODES) expect(sources, code).toContain(`'${code}'`)
    expect(serverFile(`${dir}/terminal.controller.ts`)).toContain("const ACIK_AYRINTILI = new Set(['TRIGGER_INVALID', 'MARGIN_TOO_SMALL', 'POSITION_OPEN', 'POSITION_STATE_CHANGED', 'NO_BATTERY', 'PRICE_OFFLINE']);")
    expect(sources).toContain("{ field }, 'TRIGGER_INVALID')")
    expect(terminalCode('PRICE_OFFLINE')).toBe('PRICE_OFFLINE')
    expect(terminalCode('SOMETHING_ELSE')).toBeNull()
  })

  it('the socket: SK closes carry the signed card at once, and every change says positionsDirty', () => {
    const ws = serverFile('src/sockets/wssOnline.ts')
    for (const needle of ["type: 'positionClosedDetail'", "rulesVersion: 'SK_1'", 'trade: sk,', "type: 'positionsDirty'", "ws.subscriptions = new Set(['pcs', 'activeMissions', 'presence']);"])
      expect(ws, needle).toContain(needle)
  })
})

// ── 3. without a session nothing leaves; with one, the server's answer is the only result ─────────────────────────

describe('the server terminal store', () => {
  const originalFetch = globalThis.fetch
  let sockets = 0
  class FakeSocket {
    static last: FakeSocket | null = null
    readyState = 1
    onopen: (() => void) | null = null
    onmessage: ((e: { data: string }) => void) | null = null
    onerror: (() => void) | null = null
    onclose: ((e: { code: number }) => void) | null = null
    constructor() {
      sockets += 1
      FakeSocket.last = this
    }
    send() {}
    close() {}
  }

  async function freshStore(source: 'server' | 'local') {
    vi.stubEnv('VITE_SK_TERMINAL', source)
    vi.resetModules()
    return {
      store: await import('../src/store/sunucu/terminal'),
      session: await import('../src/api/session'),
    }
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    globalThis.fetch = originalFetch
    sockets = 0
  })
  afterAll(() => vi.resetModules())

  it('is born closed: the build without the switch is the browser engine and asks the server nothing', async () => {
    vi.unstubAllEnvs()
    vi.resetModules()
    const { TERMINAL_SOURCE, startServerTerminal } = await import('../src/store/sunucu/terminal')
    expect(TERMINAL_SOURCE).toBe('local')
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    vi.stubGlobal('WebSocket', FakeSocket)
    const stop = startServerTerminal()
    await new Promise((r) => setTimeout(r, 20))
    stop()
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(sockets).toBe(0)
  })

  it('switched on but signed out: not one request, not one socket, every action says signed-out', async () => {
    const { store } = await freshStore('server')
    expect(store.TERMINAL_SOURCE).toBe('server')
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    vi.stubGlobal('WebSocket', FakeSocket)
    const stop = store.startServerTerminal()
    const results = await Promise.all([
      store.openServerPosition({ marketId: 'BTC', side: 'long', margin: 100, mode: 'fun', tp: null, sl: null, trailPct: null }),
      store.closeServerPosition('p1'),
      store.updateServerTriggers('p1', { tp: null }),
    ])
    await store.refreshPositions()
    await store.refreshTrades()
    const verdict = await store.verifyServerRecord({ signature: 'AAAA', signatureKeyId: 'k', signatureVersion: 'v2-ed25519' } as ServerTrade)
    stop()
    for (const r of results) expect(r).toEqual({ ok: false, reason: 'signed-out' })
    expect(verdict).toBe('unknown-key')
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(sockets).toBe(0)
    const s = store.useServerTerminal.getState()
    expect(s.positions?.data).toBeNull()
    expect(s.positions?.failure?.reason).toBe('signed-out')
  })

  it('signed in: open, move a trigger, close — each result is the server’s answer; a retried close keeps its key', async () => {
    const { store, session } = await freshStore('server')
    vi.stubGlobal('WebSocket', undefined)
    const calls: Array<{ url: string; method: string; body: unknown; auth?: string }> = []
    const answers: Array<{ status: number; body: unknown } | 'network'> = []
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, method: init.method ?? 'GET', body: init.body ? JSON.parse(String(init.body)) : undefined, auth: (init.headers as Record<string, string>).Authorization })
      const a = answers.shift()
      if (!a || a === 'network') throw new TypeError('network')
      return new Response(JSON.stringify(a.body), { status: a.status, headers: { 'Content-Type': 'application/json' } })
    }) as typeof fetch
    session.setSession({ uid: 'u1', token: async () => 'tok' })

    const position = {
      id: 'p1', marketId: 'BTC', side: 'long', mode: 'fun', rulesVersion: 'SK_1', leverage: 1, marginUsd: 100, collateralUsd: 99.9, sizeUsd: 100, qty: 0.0015, entryPrice: 64_006.4,
      markAtOpen: 64_000, openedAt: new Date(NOW).toISOString(), tp: null, sl: null, trailPct: null, trailAnchor: null,
      feeSnapshot: { openFeeBps: 10, closeFeeBps: 10, borrowPctPerHour: 0.0012, slippageBps: 1, impactUsdPerBps: 2_500_000 }, costsSoFar: { open: 0.1, impact: 0, slipEntry: 0.01 }, liqPrice: 640.5, status: 'OPEN',
    }
    answers.push({ status: 201, body: position })
    const opened = await store.openServerPosition({ marketId: 'BTC', side: 'long', margin: 100, mode: 'fun', tp: null, sl: null, trailPct: null })
    expect(opened.ok).toBe(true)
    expect(calls[0]).toMatchObject({ url: '/sk-api/sk/terminal/positions', method: 'POST' })
    expect(Object.keys(calls[0]!.body as object).sort()).toEqual(['clientKey', 'margin', 'marketId', 'mode', 'side', 'sl', 'tp', 'trailPct'])
    expect(store.useServerTerminal.getState().positions?.data?.map((p) => p.id)).toEqual(['p1'])

    answers.push({ status: 422, body: { status: 'error', message: 'Trigger tp is not valid', code: 'TRIGGER_INVALID', details: { field: 'tp' } } })
    const moved = await store.updateServerTriggers('p1', { tp: 60_000 })
    expect(moved).toMatchObject({ ok: false, reason: 'refused', status: 422, code: 'TRIGGER_INVALID', details: { field: 'tp' } })
    expect(calls[1]).toMatchObject({ url: '/sk-api/sk/terminal/positions/p1/triggers', method: 'PATCH', body: { tp: 60_000 } })

    // No live price on the server: the position stays open, nothing is recorded.
    answers.push({ status: 409, body: { status: 'error', message: 'Live BTC price is not available', code: 'PRICE_OFFLINE', details: { marketId: 'BTC' } } })
    const offline = await store.closeServerPosition('p1')
    expect(offline).toMatchObject({ ok: false, code: 'PRICE_OFFLINE' })
    expect(store.useServerTerminal.getState().positions?.data?.map((p) => p.id)).toEqual(['p1'])

    // A network loss mid-close, then the retry: the same key both times, so the server closes once.
    answers.push('network')
    const lost = await store.closeServerPosition('p1')
    expect(lost).toEqual({ ok: false, reason: 'offline' })
    const trade = {
      id: 'p1', marketId: 'BTC', side: 'long', mode: 'fun', leverage: 1, marginUsd: 100, sizeUsd: 100, entryPrice: 64_006.4, exitPrice: 64_500, openedAt: new Date(NOW).toISOString(), closedAt: new Date(NOW + 60_000).toISOString(),
      reason: 'manual', payoutUsd: 100.65, pnlNetUsd: 0.65, pnlPct: 0.65, gross: 0.86, costs: { open: 0.1, impact: 0, slippage: 0.02, borrow: 0, close: 0.09, total: 0.21 }, breakEvenMovePct: 0.21, movePct: 0.78, atr15m: null,
      signature: null, signatureKeyId: null, signatureVersion: null,
    }
    answers.push({ status: 200, body: trade })
    const closed = await store.closeServerPosition('p1')
    expect(closed.ok).toBe(true)
    const closeCalls = calls.filter((c) => c.url.endsWith('/close'))
    expect(closeCalls).toHaveLength(3)
    // The refused close's key is dropped; the lost one is kept for its retry.
    expect((closeCalls[1]!.body as { clientKey: string }).clientKey).toBe((closeCalls[2]!.body as { clientKey: string }).clientKey)
    expect((closeCalls[0]!.body as { clientKey: string }).clientKey).not.toBe((closeCalls[1]!.body as { clientKey: string }).clientKey)
    const s = store.useServerTerminal.getState()
    expect(s.positions?.data).toEqual([])
    expect(s.trades).toBeUndefined()
    // Every call carried the player's token.
    expect(new Set(calls.map((c) => c.auth))).toEqual(new Set(['Bearer tok']))
    session.setSession(null)
    expect(store.useServerTerminal.getState().positions).toBeUndefined()
  })

  it('a close the server made on its own arrives on the socket once, as the server’s card', async () => {
    const { store, session } = await freshStore('server')
    const card8 = {
      id: 'p8', marketId: 'BTC', side: 'long', mode: 'fun', leverage: 1, marginUsd: 20, sizeUsd: 20, entryPrice: 64_000, exitPrice: 64_100, openedAt: new Date(NOW).toISOString(), closedAt: new Date(NOW + 2_000).toISOString(),
      reason: 'manual', payoutUsd: 20.01, pnlNetUsd: 0.01, pnlPct: 0.05, gross: 0.05, costs: { open: 0.02, impact: 0, slippage: 0, borrow: 0, close: 0.02, total: 0.04 }, breakEvenMovePct: 0.2, movePct: 0.16, atr15m: null,
      signature: null, signatureKeyId: null, signatureVersion: null,
    }
    globalThis.fetch = (async (url: string) =>
      new Response(JSON.stringify(String(url).endsWith('/close') ? card8 : { open: [] }), { status: 200 })) as unknown as typeof fetch
    vi.stubGlobal('WebSocket', FakeSocket)
    session.setSession({ uid: 'u2', token: async () => 'tok' })
    const heard: string[] = []
    const stopHeard = store.onServerClose((t) => heard.push(`${t.id}:${t.reason}`))
    const stop = store.startServerTerminal()
    for (let i = 0; i < 20 && !FakeSocket.last; i++) await new Promise((r) => setTimeout(r, 5))
    expect(sockets).toBe(1)
    const card = {
      id: 'p9', marketId: 'ETH', side: 'short', mode: 'fun', leverage: 1, marginUsd: 50, sizeUsd: 50, entryPrice: 2_500, exitPrice: 2_520, openedAt: new Date(NOW).toISOString(), closedAt: new Date(NOW + 1_000).toISOString(),
      reason: 'stop-loss', payoutUsd: 49.5, pnlNetUsd: -0.5, pnlPct: -1, gross: -0.4, costs: { open: 0.05, impact: 0, slippage: 0, borrow: 0, close: 0.05, total: 0.1 }, breakEvenMovePct: 0.2, movePct: 0.8, atr15m: null,
      signature: null, signatureKeyId: null, signatureVersion: null,
    }
    // This screen closed p8 and told the player itself; the socket's report of the same close is not told again.
    expect((await store.closeServerPosition('p8')).ok).toBe(true)
    FakeSocket.last!.onmessage!({ data: JSON.stringify({ type: 'positionClosedDetail', payload: { rulesVersion: 'SK_1', trade: card8 } }) })
    FakeSocket.last!.onmessage!({ data: JSON.stringify({ type: 'positionClosedDetail', payload: { rulesVersion: 'SK_1', trade: card } }) })
    // A 1.3 close carries no SK card: nothing to add.
    FakeSocket.last!.onmessage!({ data: JSON.stringify({ type: 'positionClosedDetail', payload: { closeReason: 'MANUAL' } }) })
    expect(heard).toEqual(['p9:stop-loss'])
    stop()
    stopHeard()
    session.setSession(null)
    FakeSocket.last = null
  })
})

// ── 4. parsers refuse what is not the contract ──────────────────────────────────────────────────────────────────

describe('terminal parsers', () => {
  it('a signing key is ed25519 or nothing', () => {
    expect(parseSigningKey({ keyId: 'a', publicKey: 'b', alg: 'ed25519' })).toEqual({ keyId: 'a', publicKey: 'b', alg: 'ed25519' })
    expect(parseSigningKey({ keyId: 'a', publicKey: 'b', alg: 'rsa' })).toBeNull()
  })

  // X408: one card the web cannot read no longer takes the page down; it keeps its place as an unreadable row
  // (nothing filled in, «—» on screen). A page whose own shape is not the contract is still malformed as a whole.
  it('a trade page with one unreadable card keeps the page: that card stays in its place as an unreadable row', () => {
    const good = { id: 'g', marketId: 'BTC', side: 'long', mode: 'fun', leverage: 1, marginUsd: 1, sizeUsd: 1, entryPrice: 1, exitPrice: 1, openedAt: new Date(0).toISOString(), closedAt: new Date(1).toISOString(), reason: 'manual', payoutUsd: 1, pnlNetUsd: 0, pnlPct: 0, gross: 0, costs: { open: 0, impact: 0, slippage: 0, borrow: 0, close: 0, total: 0 }, breakEvenMovePct: 0, movePct: 0, atr15m: null, signature: null, signatureKeyId: null, signatureVersion: null }
    expect(parseTradePage({ items: [], next: null, monthCostsUsd: 0 })).toEqual({ items: [], rows: [], next: null, monthCostsUsd: 0 })
    const page = parseTradePage({ items: [{ ...good, id: 'a' }, { id: 'x' }, { ...good, id: 'p', mode: 'pro' }, 7, { ...good, id: 'b', mode: 'classic' }], next: 'c', monthCostsUsd: 0 })
    expect(page?.items.map((t) => t.id)).toEqual(['a', 'b'])
    expect(page?.rows.map((r) => ('unreadable' in r ? `? ${r.id}` : r.id))).toEqual(['a', '? x', '? p', '? null', 'b'])
    expect(parseTradePage({ items: [], monthCostsUsd: 0 })).toBeNull()
    expect(parseTradePage({ items: {}, next: null, monthCostsUsd: 0 })).toBeNull()
  })

  it('the signed record rebuilt for checking says play/craft (Classic: play) and waived=false, as the server signs', () => {
    const t = { id: 'i', marketId: 'BTC', side: 'long', mode: 'ranked', leverage: 1, marginUsd: 1, sizeUsd: 1, entryPrice: 1, exitPrice: 1, openedAt: new Date(0).toISOString(), closedAt: new Date(1).toISOString(), reason: 'manual', payoutUsd: 1, pnlNetUsd: 0, pnlPct: 0, gross: 0, costs: { open: 0, impact: 0, slippage: 0, borrow: 0, close: 0, total: 0 }, breakEvenMovePct: 0, movePct: 0, atr15m: null, signature: null, signatureKeyId: null, signatureVersion: null } as ServerTrade
    expect(String(signedRecord(t).mode)).toBe('craft')
    expect(String(signedRecord({ ...t, mode: 'fun' }).mode)).toBe('play')
    expect(String(signedRecord({ ...t, mode: 'classic' }).mode)).toBe('play')
    expect(canonicalOf(t)).toBe('id=i|marketId=BTC|side=long|leverage=1.00000000|margin=1.00000000|size=1.00000000|entryPrice=1.00000000|exitPrice=1.00000000|openedAt=0.00000000|closedAt=1.00000000|reason=manual|payout=1.00000000|pnlNet=0.00000000|mode=craft|waived=false|pnlPct=0.00000000|costs=0.00000000')
  })
})

// ── 5. what the player sees: nothing the browser makes is called signed, no lane is computed here ───────────────

describe('terminal screens: the product surface', () => {
  const src = (p: string) => readFileSync(join(import.meta.dirname, '..', p), 'utf8')
  const section = (text: string, from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)))

  it('the browser engine’s records are this browser’s, never "signed": no HMAC check, no signed title, no Verify', () => {
    const history = src('src/screens/terminal/TradeHistory.tsx')
    for (const word of ['verifyTrade', 'sessionSecret', 'sessionKeyId', 'signTrade']) expect(history, word).not.toMatch(new RegExp(`\\b${word}\\b`))
    const local = section(history, 'function LocalTradeHistory()', 'const VERDICT_KEY')
    expect(local).toContain("t('history.title.local')")
    expect(local).toContain("t('history.empty.local')")
    expect(local).toContain("t('history.local')")
    for (const key of ["'history.title'", "'history.verify'", "'history.valid'", "'history.col.signature'", "'history.empty'"]) expect(local, key).not.toContain(key)
    const live = src('src/content/info/live/terminal.ts')
    expect(live).not.toContain("'Signed records'")
    expect(live).not.toContain("'Session key'")
  })

  it('only the server’s Ed25519 check can say valid', () => {
    const history = src('src/screens/terminal/TradeHistory.tsx')
    expect(history).toContain('verifyServerRecord(trade)')
    expect(src('src/store/sunucu/terminal.ts')).toContain('await verifyServerTrade(t, key)')
  })

  it('Ranked lanes are read from the server: no lane is computed in the browser', () => {
    const craft = src('src/screens/terminal/CraftPanel.tsx')
    expect(craft).not.toMatch(/\bcallSim\b/)
    expect(craft).not.toMatch(/\bcraftBoards\b/)
    for (const lane of ["'tradeAvg'", "'account'", "'team'"]) expect(craft).toContain(`useServerLaneBoard(asked ? ${lane} : null)`)
  })

  it('the server switch is born closed and the panels choose by it', () => {
    expect(src('src/store/sunucu/terminal.ts')).toContain("import.meta.env?.VITE_SK_TERMINAL === 'server' ? 'server' : 'local'")
    expect(src('vite.config.ts')).not.toContain('VITE_SK_TERMINAL')
    for (const [file, name] of [['OrderPanel', 'OrderPanel'], ['PositionPanel', 'PositionPanel'], ['TradeHistory', 'TradeHistory']] as const)
      expect(src(`src/screens/terminal/${file}.tsx`)).toContain(`return TERMINAL_SOURCE === 'server' ? <Server${name} /> : <Local${name} />`)
  })
})

// ── 6. the local server's real answers (scripts/sk-api-kaydet.mjs, GET only, no token) ─────────────────────────────

describe('recorded: the terminal’s read endpoints refuse a request without a player', () => {
  const FIXTURES = join(import.meta.dirname, 'fixtures', 'sk-api')
  const NAMES = ['sk-terminal-markets', 'sk-terminal-signing-key', 'sk-terminal-positions', 'sk-terminal-trades']
  type Recorded = { meta: { path: string; serverCheckout: string }; status: number; body: unknown }

  afterEach(() => vi.unstubAllGlobals())

  it('each was recorded from a server (path, checkout) and answered 401 INVALID_CREDENTIAL', () => {
    for (const name of NAMES) {
      const r = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as Recorded
      expect(r.meta.path, name).toMatch(/^\/sk\/terminal\//)
      expect(r.meta.serverCheckout, name).toMatch(/^[0-9a-f]{8}$/)
      expect(r.status, name).toBe(401)
      expect(r.body, name).toMatchObject({ status: 'error', code: 'INVALID_CREDENTIAL' })
    }
  })

  it('replayed through the real client they are signed-out, never data', async () => {
    const { apiGet } = await import('../src/api/client')
    const { setSession } = await import('../src/api/session')
    setSession({ uid: 'u', token: async () => 'refused' })
    const parsers: Array<(body: unknown) => unknown> = [parseSigningKey, parsePositions, parseTradePage, parseSigningKey]
    for (const [i, name] of NAMES.entries()) {
      const r = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as Recorded
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(r.body), { status: r.status })))
      expect(await apiGet(r.meta.path, parsers[i]!, { auth: true }), name).toMatchObject({ ok: false, reason: 'signed-out', status: 401, code: 'INVALID_CREDENTIAL' })
    }
    setSession(null)
  })
})

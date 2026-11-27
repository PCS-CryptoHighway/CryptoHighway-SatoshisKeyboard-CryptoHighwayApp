import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiGet, inData } from '../src/api/client'
import {
  parseBootstrap,
  parseChatHistory,
  parseEvents,
  parseFlow,
  parseFunBoard,
  parseKlines,
  parseLaneBoard,
  parseNoticePage,
  parseServerTime,
  parseSourceTrail,
} from '../src/api/sk'

// H · the api layer against the game server's real answers. No body here is written by hand:
//   1. answers recorded from the local server (scripts/sk-api-kaydet.mjs → tests/fixtures/sk-api/*.json),
//   2. the server's own source at the commit the contract was taken from: every field a parser needs must be in the
//      return statement that produces it. A renamed field fails here before it reaches a player as 'malformed'.

const FIXTURES = join(import.meta.dirname, 'fixtures', 'sk-api')
type Recorded = { meta: { path: string; serverCheckout: string }; status: number; body: unknown }
const recorded = (name: string): Recorded => JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as Recorded

// Replays one recorded answer through the real client: status and body exactly as the server sent them.
function serve(name: string) {
  const r = recorded(name)
  const fetchSpy = vi.fn(async () => new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } }))
  vi.stubGlobal('fetch', fetchSpy)
  return fetchSpy
}

afterEach(() => vi.unstubAllGlobals())

describe('recorded answers of the local server (public, no session)', () => {
  it('every fixture was recorded from a server, with its path and checkout', () => {
    const files = readdirSync(FIXTURES).filter((f) => f.endsWith('.json'))
    expect(files.length).toBeGreaterThanOrEqual(14)
    for (const f of files) {
      const r = JSON.parse(readFileSync(join(FIXTURES, f), 'utf8')) as Recorded
      expect(r.meta.path, f).toMatch(/^\//)
      expect(r.meta.serverCheckout, f).toMatch(/^[0-9a-f]{8}$/)
      expect(r.status, f).toBeGreaterThanOrEqual(200)
    }
  })

  it('reads the server clock, the flags and the source trail', () => {
    const time = parseServerTime(recorded('sk-time').body)
    expect(time?.epochMs).toBeGreaterThan(1_700_000_000_000)
    expect(Date.parse(time!.iso)).toBe(time!.epochMs)
    const boot = parseBootstrap(recorded('sk-bootstrap').body)
    expect(boot?.globalFlags.SK_BOOTSTRAP_ENABLED).toBe(true)
    expect(Object.keys(boot!.globalFlags).every((k) => k.startsWith('SK_'))).toBe(true)
    const trail = parseSourceTrail(recorded('sk-kaynak-izi').body)
    expect(trail?.kayitlar.length).toBeGreaterThan(0)
    for (const k of trail!.kayitlar) expect(k.kod).toMatch(/^[A-Z0-9]{8}$/)
  })

  it('reads real one-minute klines: one minute apart, high over low', () => {
    const k = parseKlines(recorded('market-klines-btc').body)
    expect(k?.symbol).toBe('BTC')
    expect(k!.candles).toHaveLength(5)
    k!.candles.forEach((c, i) => {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close))
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close))
      if (i > 0) expect(c.openTime - k!.candles[i - 1]!.openTime).toBe(60_000)
    })
  })

  it('maps every refusal to an honest state, never to data', async () => {
    serve('market-klines-bad-symbol')
    expect(await apiGet('/market/klines?symbol=XXX', parseKlines)).toEqual({ ok: false, reason: 'refused', status: 400, code: 'VALIDATION_ERROR' })
    serve('fun-web')
    expect(await apiGet('/fun', () => true)).toMatchObject({ ok: false, reason: 'closed', status: 404 })
    serve('market-prices')
    expect(await apiGet('/market/prices', inData(() => null))).toEqual({ ok: false, reason: 'malformed', status: 200 })
  })
})

describe('endpoints that need a player answer 401 today: signed out, no rows', () => {
  const NEED_PLAYER = ['sk-terminal-board', 'sk-boards', 'sk-flow', 'sk-events', 'chat-history', 'user-notifications']

  it('the server refused every one of them without a token', () => {
    for (const name of NEED_PLAYER) {
      const r = recorded(name)
      expect(r.status, name).toBe(401)
      expect(r.body, name).toMatchObject({ status: 'error', code: 'INVALID_CREDENTIAL' })
    }
  })

  it('without a session the client does not even ask', async () => {
    const parsers = [parseFunBoard, parseLaneBoard, parseFlow, parseEvents, parseChatHistory, parseNoticePage]
    const fetchSpy = serve('sk-terminal-board')
    for (const parse of parsers) expect(await apiGet('/x', parse as (b: unknown) => unknown, { auth: true })).toEqual({ ok: false, reason: 'signed-out' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('a refused token is signed out after one fresh token, not data', async () => {
    const { setSession } = await import('../src/api/session')
    const asked: boolean[] = []
    setSession({ uid: 'u', token: async (force) => (asked.push(force), force ? 'fresh' : 'stale') })
    const fetchSpy = serve('sk-terminal-board')
    expect(await apiGet('/sk/terminal/board', parseFunBoard, { auth: true })).toEqual({ ok: false, reason: 'signed-out', status: 401, code: 'INVALID_CREDENTIAL' })
    expect(asked).toEqual([false, true])
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    const sent = fetchSpy.mock.calls.map((c) => ((c as unknown[])[1] as RequestInit).headers as Record<string, string>)
    expect(sent.map((h) => h.Authorization)).toEqual(['Bearer stale', 'Bearer fresh'])
    expect(sent[0]!['Accept-Language']).toBe('en')
    setSession(null)
  })
})

// ── 2. the server's source at the contract commit ────────────────────────────────────────────────────────────────

export const CONTRACT_SHA = '07838f36'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))

// The Fun board's live part (S2-b': state, position, copyable, keyboard) came with Server-3; its parsers are held to
// that commit, the rest of this file to CONTRACT_SHA.
export const FUN_BOARD_SHA = 'f7b4404f'
// A lane board row's own `reward` (Server Blok 87, folded into Blok 95 `sk-birlesim-8`): its parsers are held there.
export const BOARD_REWARD_SHA = '881e7bd9'

function serverFile(path: string, sha: string = CONTRACT_SHA): string {
  return execFileSync('git', ['-C', SERVER, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
}

// The text of one function (or type) in a server file, from its declaration to the next top-level declaration.
function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z]+ = \()/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}

function expectFields(text: string, fields: readonly string[], where: string) {
  for (const f of fields) {
    if (/^\w+$/.test(f)) expect(text, `${where} · ${f}`).toMatch(new RegExp(`\\b${f}\\b`))
    else expect(text, `${where} · ${f}`).toContain(f)
  }
}

describe.skipIf(!serverAvailable)(`the server's source at ${CONTRACT_SHA} still produces what the parsers read`, () => {
  it('Fun board (terminal.service.ts tahta)', () => {
    const fn = block(serverFile('src/features/sk-terminal/terminal.service.ts'), /export async function tahta\(/)
    expectFields(fn, ['players', 'rows', 'me', 'id', 'handle', 'pnlPct', 'marketId', 'rank'], 'tahta')
  })

  it('lane boards (kesim.service.ts BoardDto, BoardSatiri) and the server lane ids', () => {
    const src = serverFile('src/features/sk-kesim/kesim.service.ts')
    expectFields(block(src, /export type BoardDto = /), ['lane', 'lanes', 'window', 'windowStart', 'cutoffAt', 'frozen', 'source', 'players', 'rows', 'me'], 'BoardDto')
    expectFields(block(src, /export type BoardSatiri = /), ['rank', 'userId', 'handle', 'score', 'you'], 'BoardSatiri')
    const rules = block(serverFile('src/features/sk-kesim/kesim.rules.ts'), /export type KulvarId =/)
    for (const lane of ['tradeAvg', 'account', 'team', 'play', 'arcade', 'manip', 'lfa', 'mergeFall', 'arena', 'weeklyTradeAvg', 'weeklyAccount', 'monthlyTradeAvg', 'monthlyAccount'])
      expect(rules).toContain(`'${lane}'`)
  })

  it('chat history, live messages and send results (chat.controller, chat.service, chat.socket)', () => {
    expect(serverFile('src/features/chat/chat.controller.ts')).toContain('res.status(200).json({ data: { channel: anahtar, messages } })')
    expectFields(block(serverFile('src/features/chat/chat.service.ts'), /export async function listMessages\(/), ['id', 'senderId', 'senderUsername', 'body', 'createdAt'], 'listMessages')
    const socket = serverFile('src/features/chat/chat.socket.ts')
    expectFields(block(socket, /export async function handleChatSend\(/), ["'chat:message'", 'channel', 'senderUsername', 'body', 'createdAt'], 'chat:message')
    expectFields(block(socket, /export type ChatGonderimSonucu/), ['ok', 'messageId', 'channel', 'kod', 'mesaj', 'bitis'], 'ChatGonderimSonucu')
  })

  it('the game socket: one per account, token in the address, presence, chat, auth refresh', () => {
    const ws = serverFile('src/sockets/wssOnline.ts')
    for (const needle of [
      'query.token as string',
      "ws.close(1008, 'Missing token')",
      "ws.close(1008, 'Auth failed')",
      "type: 'sessionReplaced'",
      "type: 'reauthRequired'",
      "case 'refreshAuth'",
      "message.payload?.token",
      "type: 'onlineCount', payload: { count: clients.size }",
      "t === 'presence'",
      "t === 'notifications'",
      "case 'chat:subscribe'",
      "case 'chat:send'",
      "type: 'market:price_update'",
      "type: 'notificationReceived'",
    ])
      expect(ws, needle).toContain(needle)
    // chat:subscribe reads { channels: [...] }.
    expect(ws).toMatch(/payload as \{ channels\?: unknown; dmPeers\?: unknown \}/)
  })

  it('flow (akis.service.ts akis, AkisSatiri, likidasyon10dk)', () => {
    const src = serverFile('src/features/sk-akis/akis.service.ts')
    expectFields(block(src, /export async function akis\(/), ['threshold', 'items', 'liq10m', 'windowMs', 'at'], 'akis')
    expectFields(block(src, /export type AkisSatiri = /), ['id', 'kind', 'marketId', 'side', 'mode', 'leverage', 'band', 'at'], 'AkisSatiri')
    expectFields(block(src, /export async function likidasyon10dk\(/), ['longs', 'shorts', 'count'], 'liq10m')
    expectFields(serverFile('src/features/sk-akis/akis.rules.ts'), ['minUsd', 'maxUsd'], 'BoyutBandi')
  })

  it('notifications (delivery.service.ts, cursor-helper, unread count)', () => {
    const src = serverFile('src/features/notification/delivery/delivery.service.ts')
    expectFields(block(src, /export const getNotificationsDeliveryList = /), ['id', 'title', 'body', 'deepLink', 'imageUrl', 'sentAt', 'openedAt', 'topic'], 'list')
    expect(serverFile('src/utils/cursor-helper.ts')).toContain('return { data, cursor: nextCursor, limit }')
    expect(serverFile('src/features/user/notification/user.notification.controller.ts')).toContain('res.status(200).json({data: result})')
    expect(block(src, /export const getUnreadNotificationCount = /)).toContain('return { count }')
  })

  it('parimutuel event markets (etkinlik.service.ts)', () => {
    const src = serverFile('src/features/sk-etkinlik/etkinlik.service.ts')
    expectFields(
      block(src, /export interface EtkinlikPiyasasi/),
      ['id', 'kind', 'symbol', 'pair', 'line', 'listPrice', 'listPriceAt', 'openAt', 'lockAt', 'resolvesAt', 'status', 'pools', 'entries', 'odds', 'live', 'price', 'resolvePrice', 'outcome', 'createdBy', 'sourceCodes'],
      'EtkinlikPiyasasi',
    )
    expectFields(block(src, /export interface EtkinlikPozisyonu/), ['id', 'marketId', 'side', 'stake', 'buys', 'multiple', 'outcome', 'payout', 'profit', 'settledAt'], 'EtkinlikPozisyonu')
    expectFields(block(src, /export async function piyasalariListele\(/), ['markets', 'stakes', 'defaultStake'], 'piyasalariListele')
    expectFields(block(src, /export async function pozisyonlarim\(/), ['positions', 'nextBefore'], 'pozisyonlarim')
    const route = serverFile('src/features/sk-etkinlik/etkinlik.route.ts')
    for (const code of ['ROUND_LOCKED', 'MARKET_RESOLVED', 'NO_FUNDS', 'PRICE_OFFLINE']) expect(route).toContain(code)
    expect(serverFile('prisma/schema.prisma')).toMatch(/enum SkEventDurumu \{\s+OPEN\s+LOCKED\s+RESOLVED\s+VOID\s+\}/)
  })

  it('public answers: time, bootstrap and klines need no player (mounted before the authenticator)', () => {
    const app = serverFile('src/app.ts')
    // The statement itself, not the comments that name it.
    const auth = app.indexOf('\napp.use(authenticator);')
    expect(auth).toBeGreaterThan(0)
    for (const mount of ["app.use('/market', marketKlinesRouter)", "app.use('/sk', skRouter)", "app.use('/logs', uiLogRouter)"]) {
      expect(app.indexOf(mount), mount).toBeGreaterThan(0)
      expect(app.indexOf(mount), mount).toBeLessThan(auth)
    }
    for (const mount of ["app.use('/sk', skKimlikliRouter)", "app.use('/chat', chatRouter)", "app.use('/users', userRouter)"])
      expect(app.indexOf(mount), mount).toBeGreaterThan(auth)
  })
})

// Every field a parser reads (src/api/sk.ts: `x?.field`, and key lists like ['id', 'kind', …]) must be in the server
// block that produces it: a parser cannot drift away from the server unnoticed, even for answers no one has recorded.
const SK_SOURCE = readFileSync(join(import.meta.dirname, '..', 'src', 'api', 'sk.ts'), 'utf8')

function readsOf(parser: string): string[] {
  const b = block(SK_SOURCE, new RegExp(`(export )?const ${parser}\\b`))
  const props = [...b.matchAll(/\?\.(\w+)/g)].map((m) => m[1]!)
  const listed = [...b.matchAll(/\[((?:\s*'\w+',?)+)\s*\]/g)].flatMap((m) => [...m[1]!.matchAll(/'(\w+)'/g)].map((k) => k[1]!))
  return [...new Set([...props, ...listed])]
}

describe.skipIf(!serverAvailable)(`what each parser reads is what the server at ${CONTRACT_SHA} writes`, () => {
  const terminal = () => block(serverFile('src/features/sk-terminal/terminal.service.ts', FUN_BOARD_SHA), /export async function tahta\(/)
  const terminalRules = () => serverFile('src/features/sk-terminal/terminal.rules.ts', FUN_BOARD_SHA)
  const kesim = () => serverFile('src/features/sk-kesim/kesim.service.ts')
  const kesimOdul = () => serverFile('src/features/sk-kesim/kesim.service.ts', BOARD_REWARD_SHA)
  const akis = () => serverFile('src/features/sk-akis/akis.service.ts') + serverFile('src/features/sk-akis/akis.rules.ts')
  const etkinlik = () => serverFile('src/features/sk-etkinlik/etkinlik.service.ts') + serverFile('src/features/sk-etkinlik/etkinlik.rules.ts')
  const cases: Array<[string, () => string]> = [
    ['parseFunRow', terminal],
    ['parseFunBoard', terminal],
    ['parseBoardPosition', () => block(terminalRules(), /export type TahtaPozisyonu = /)],
    ['parseBoardKeyboard', () => block(terminalRules(), /export type KlavyeOzeti = /)],
    ['parseLaneRow', () => block(kesimOdul(), /export type BoardSatiri = /)],
    ['parseBoardReward', () => block(kesimOdul(), /export type BoardSatiri = /)],
    ['parseLaneBoard', () => block(kesim(), /export type BoardDto = /)],
    ['parseChatMessage', () => block(serverFile('src/features/chat/chat.service.ts'), /export async function listMessages\(/)],
    ['parseChatSendResult', () => block(serverFile('src/features/chat/chat.socket.ts'), /export type ChatGonderimSonucu/)],
    ['parseOnlineCount', () => serverFile('src/sockets/wssOnline.ts')],
    ['parseFlowItem', akis],
    ['parseFlow', akis],
    ['parseFlowTotals', akis],
    ['parseFlowLiquidations', akis],
    ['parseNotice', () => block(serverFile('src/features/notification/delivery/delivery.service.ts'), /export const getNotificationsDeliveryList = /)],
    ['parseNoticePage', () => serverFile('src/utils/cursor-helper.ts')],
    ['parseUnreadCount', () => block(serverFile('src/features/notification/delivery/delivery.service.ts'), /export const getUnreadNotificationCount = /)],
    ['parseEventMarket', etkinlik],
    ['parseEvents', etkinlik],
    ['parseEventPosition', etkinlik],
    ['parseEventPositions', etkinlik],
    ['parseEventBuy', etkinlik],
  ]
  for (const [parser, server] of cases) {
    it(parser, () => {
      const reads = readsOf(parser)
      expect(reads.length, parser).toBeGreaterThan(0)
      expectFields(server(), reads, parser)
    })
  }
})

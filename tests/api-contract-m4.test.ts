import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchArenaBoard,
  fetchArenaMe,
  fetchArenaQueue,
  fetchLfkMe,
  fetchMfBoard,
  fetchMfGames,
  fetchRoyaleStatus,
  parseArenaQueue,
  parseBtcFallFinish,
  parseDrop,
  parseDuelView,
  parseLaserResult,
  parseLaserStart,
  parseMfResult,
  parseMfStart,
  parseSkMatchFrame,
  postArenaQueue,
  postBtcFallStart,
  postLaserStart,
  postMfStart,
  postRoyaleJoin,
} from '../src/api/m4'

// W8 · the M4 games' client against the game server.
//   1. real answers of the local server (scripts/sk-api-kaydet.mjs, SK_API_ONLY=m4-; GET only, no token): every M4
//      surface needs a player and answered 401 — signed out, no rows, and without a session nothing is asked;
//   2. the server's source at the contract commit: every field a parser reads is in the return statement that
//      produces it, and every envelope is the module's own ({ data } or bare);
//   3. the parsers keep the contract and nothing else (the shapes below follow the server's types field for field;
//      they are test inputs, never shown to a player).

const FIXTURES = join(import.meta.dirname, 'fixtures', 'sk-api')
type Recorded = { meta: { path: string; serverCheckout: string }; status: number; body: unknown }
const recorded = (name: string): Recorded => JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as Recorded

afterEach(() => vi.unstubAllGlobals())

describe('recorded M4 answers of the local server (no token)', () => {
  const M4 = readdirSync(FIXTURES).filter((f) => f.startsWith('m4-')).map((f) => f.replace(/\.json$/, ''))

  it('seven M4 surfaces were recorded, from the contract checkout, and all refused without a player', () => {
    expect(M4.sort()).toEqual(['m4-arena-board', 'm4-arena-me', 'm4-arena-queue', 'm4-arena-royale', 'm4-lfk-me', 'm4-merge-fall-board', 'm4-merge-fall-games'])
    for (const name of M4) {
      const r = recorded(name)
      expect(r.meta.serverCheckout, name).toBe('24b2d3c7')
      expect(r.status, name).toBe(401)
      expect(r.body, name).toMatchObject({ status: 'error', code: 'INVALID_CREDENTIAL' })
    }
  })

  it('without a session the client asks nothing, reads or writes', async () => {
    const fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchSpy)
    const calls = [fetchLfkMe(), fetchMfGames(), fetchMfBoard(), fetchArenaMe(), fetchArenaQueue(), fetchRoyaleStatus(), fetchArenaBoard(), postLaserStart(), postMfStart(), postArenaQueue(60), postRoyaleJoin(), postBtcFallStart()]
    for (const r of await Promise.all(calls)) expect(r).toEqual({ ok: false, reason: 'signed-out' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('a refused token is signed out after one fresh token, never data', async () => {
    const { setSession } = await import('../src/api/session')
    setSession({ uid: 'u', token: async (force) => (force ? 'fresh' : 'stale') })
    const r = recorded('m4-arena-me')
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify(r.body), { status: r.status }))
    vi.stubGlobal('fetch', fetchSpy)
    expect(await fetchArenaMe()).toEqual({ ok: false, reason: 'signed-out', status: 401, code: 'INVALID_CREDENTIAL' })
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    setSession(null)
  })
})

// ── 2. the server's source ─────────────────────────────────────────────────────────────────────────────────────

const SHA = '24b2d3c7'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))
const serverFile = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })

function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z]+ = \()/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}
function expectFields(text: string, fields: readonly string[], where: string) {
  for (const f of fields) expect(text, `${where} · ${f}`).toMatch(new RegExp(`\\b${f}\\b`))
}

describe.skipIf(!serverAvailable)(`the server's source at ${SHA} still produces what the M4 parsers read`, () => {
  it('LFK (lfk.service.ts, lfk.controller.ts): items, LASER start/finish, focus session, the page', () => {
    const src = serverFile('src/features/sk-lfk/lfk.service.ts')
    expectFields(block(src, /export function esyaDto\(/), ['id', 'baseId', 'name', 'mode', 'rarity', 'plus', 'roll', 'affix', 'affixRoll', 'passive', 'secondary', 'active', 'equipped'], 'esyaDto')
    expectFields(block(src, /function baslangicDto\(/), ['runId', 'seed', 'targetSeed', 'loadout', 'startedAt', 'expiresAt', 'resumed'], 'baslangicDto')
    expectFields(block(src, /async function sonucDto\(/), ['runId', 'status', 'points', 'quality', 'grade', 'gold', 'runGold', 'pouchGold', 'hits', 'misses', 'wrong', 'maxCombo', 'avgReactionRatio', 'drops', 'items', 'finishedAt'], 'LaserSonucu')
    expectFields(block(src, /async function odakDto\(/), ['sessionId', 'status', 'market', 'durationS', 'startedAt', 'endsAt', 'remainingMs', 'bankrollP1x', 'stakeP1x', 'battery', 'gold', 'loadout', 'powers', 'result', 'equityEndP1x', 'pnlPct', 'trades', 'wins', 'voidReason'], 'odakDto')
    expectFields(block(src, /export async function ben\(/), ['kind', 'at', 'items', 'loadout', 'slots', 'runs', 'openFocus', 'board', 'windowStart', 'rows', 'you', 'total', 'forge', 'requires', 'market', 'pnlPct'], 'ben')
    const ctl = serverFile('src/features/sk-lfk/lfk.controller.ts')
    for (const s of ['res.json({ data: await ben(', '.json({ data: r })', 'res.json({ data: await laserBitir(', '.json({ data: r.dto })', "'LASER_REPLAY_MISMATCH'", "'FORGE_NOT_OPEN'"]) expect(ctl, s).toContain(s)
    expect(serverFile('src/features/sk-lfk/laser-replay.rules.ts')).toContain('export const LASER_FIRST_SPAWN_MS = 250')
  })

  it('Merge Fall (merge-fall.service.ts, controller): bare start, finish, games, board', () => {
    const src = serverFile('src/features/sk-merge-fall/merge-fall.service.ts')
    expectFields(block(src, /export async function basla\(/), ['id', 'seed', 'startedAt', 'cols', 'rows', 'volSamples'], 'basla')
    expectFields(block(src, /export interface MfSonuc/), ['id', 'status', 'voidReason', 'score', 'merges', 'chainMax', 'tierMax', 'pals', 'keycaps', 'gold', 'drops', 'dropsGrant'], 'MfSonuc')
    expectFields(block(src, /export async function oyunlarim\(/), ['games', 'id', 'status', 'startedAt', 'score', 'tierMax', 'gold', 'dropTier', 'voidReason'], 'oyunlarim')
    expect(block(src, /export async function kurul\(/)).toContain('dayStart')
    const ctl = serverFile('src/features/sk-merge-fall/merge-fall.controller.ts')
    expect(ctl).toContain('res.status(201).json(await basla(')
    expect(ctl).toContain('res.json(await bitir(')
    expect(serverFile('src/features/sk-merge-fall/replay.rules.ts')).toContain('if (m.i !== k) return')
  })

  it('board rows (board.reader.ts): rank, userId, handle, you and the value of each game', () => {
    const src = serverFile('src/features/sk-arena/board.reader.ts')
    expectFields(block(src, /type Ortak = /), ['rank', 'userId', 'handle', 'you'], 'Ortak')
    for (const f of ['score: number; runs: number', 'score: number; games: number', 'points: number; matches: number']) expect(src).toContain(f)
  })

  it('arena (arena.controller.ts, queue.ts, duel.ts, royale.ts, rating.ts): bare bodies', () => {
    const ctl = serverFile('src/features/sk-arena/arena.controller.ts')
    expectFields(block(ctl, /export const meHandler = /), ['rating', 'queue', 'duelId', 'royaleId', 'durations', 'history', 'duels', 'royales', 'serverTime'], 'me')
    expect(block(ctl, /export const boardHandler = /)).toContain('windowStart')
    expectFields(block(serverFile('src/features/sk-arena/queue.ts'), /export async function kuyrukDurumu\(/), ['inQueue', 'market', 'durationS', 'elo', 'waitedSeconds', 'windowElo', 'expiresAt', 'queued'], 'kuyrukDurumu')
    expectFields(block(serverFile('src/features/sk-arena/rating.ts'), /export function dereceDto\(/), ['elo', 'league', 'id', 'name', 'from', 'wins', 'losses', 'draws'], 'dereceDto')
    const duel = serverFile('src/features/sk-arena/duel.ts')
    expectFields(block(duel, /async function duelloDto\(/), ['id', 'status', 'market', 'durationS', 'bankrollUsd', 'startedAt', 'endsAt', 'remainingMs', 'live', 'you', 'them', 'userId', 'handle', 'elo', 'equityUsd', 'pnlPct', 'cashUsd', 'position', 'hasPosition', 'result', 'voidReason'], 'duelloDto')
    expectFields(block(duel, /function sonucDto\(/), ['outcome', 'forfeit', 'forfeitedByYou', 'eloDelta', 'gold', 'points'], 'sonucDto')
    expectFields(block(duel, /export async function duelloGecmisi\(/), ['id', 'status', 'market', 'durationS', 'endsAt', 'youPct', 'themPct', 'result', 'voidReason'], 'duelloGecmisi')
    const royale = serverFile('src/features/sk-arena/royale.ts')
    expectFields(block(royale, /export async function royaleDurumu\(/), ['next', 'id', 'slotAt', 'lobbyOpenAt', 'startsInMs', 'market', 'live', 'seatCount', 'seatsMax', 'seated', 'current', 'bankrollUsd', 'eliminationMs'], 'royaleDurumu')
    expectFields(block(royale, /export async function royaleGorunum\(/), ['nextOutAt', 'nextOutInMs', 'standing', 'seats', 'out', 'outAt', 'place', 'gold', 'points', 'hasPosition', 'you', 'cashUsd', 'position'], 'royaleGorunum')
    expectFields(block(royale, /export async function royaleGecmisi\(/), ['id', 'status', 'market', 'slotAt', 'seatCount', 'place', 'gold', 'points', 'pnlPct'], 'royaleGecmisi')
  })

  it('match positions: the terminal takes matchId, answers pozisyonDto and kapanisDto bare', () => {
    expect(block(serverFile('src/features/sk-terminal/terminal.schema.ts'), /export const acilisSchema = /)).toMatch(/marketId[\s\S]*side[\s\S]*margin[\s\S]*mode[\s\S]*clientKey[\s\S]*matchId/)
    const svc = serverFile('src/features/sk-terminal/terminal.service.ts')
    expectFields(block(svc, /export function pozisyonDto\(/), ['id', 'marketId', 'side', 'leverage', 'marginUsd', 'sizeUsd', 'entryPrice', 'liqPrice', 'openedAt'], 'pozisyonDto')
    expectFields(block(svc, /export function kapanisDto\(/), ['id', 'payoutUsd', 'pnlNetUsd', 'pnlPct', 'exitPrice', 'reason'], 'kapanisDto')
    const ctl = serverFile('src/features/sk-terminal/terminal.controller.ts')
    expect(ctl).toContain('res.status(yeni ? 201 : 200).json(dto)')
  })

  it('BTC Fall v2 (v2.route.ts, v2.service.ts): { data } envelope, the start and finish bodies, the wire format', () => {
    const route = serverFile('src/features/photon/mergefall/v2.route.ts')
    expect(route).toContain("res.status(201).json({ data: await startBtcFall(")
    expect(route).toContain('res.status(200).json({ data })')
    const svc = serverFile('src/features/photon/mergefall/v2.service.ts')
    expectFields(block(svc, /export type BtcFallStartDto = /), ['id', 'seed', 'rulesVersion', 'startedAt', 'stock'], 'BtcFallStartDto')
    expectFields(block(svc, /export type BtcFallFinishDto = /), ['id', 'status', 'rulesVersion', 'valid', 'serverScore', 'voidReason', 'payoutP1x', 'summary', 'finishedAt'], 'BtcFallFinishDto')
    const schema = serverFile('src/features/photon/mergefall/v2.schema.ts')
    expect(schema).toContain("z.tuple([z.literal('d'), z.number().int().nonnegative(), kademe, z.number().min(0).max(1), t])")
  })

  it("the live channel (sk.yayin.ts, wssOnline.ts): 'sk' topic, sk:update frames, sk:match:<id> rooms", () => {
    const yayin = serverFile('src/features/sk/sk.yayin.ts')
    expect(yayin).toContain("export const SK_WS_KONUSU = 'sk'")
    expect(yayin).toContain("export const SK_WS_KARE_TURU = 'sk:update'")
    expect(yayin).toContain('const SK_ODA_DESENI = /^sk:match:[A-Za-z0-9_-]{1,64}$/')
    expect(yayin).toContain("payload: { ...alanlar, tur, at: now.toISOString() }")
    const ws = serverFile('src/sockets/wssOnline.ts')
    expect(ws).toContain('Array.isArray(message.payload?.skRooms)')
  })
})

// ── 3. the parsers ─────────────────────────────────────────────────────────────────────────────────────────────

describe('the M4 parsers keep the contract and nothing else', () => {
  const item = { id: 'i1', baseId: 'lens', name: 'Focus Lens', mode: 'reflex', rarity: 'rare', plus: 2, roll: 0.4, affix: 'gold', affixRoll: 0.2, passive: { label: 'target life', unit: '%', value: 12 }, secondary: { label: 'gold', unit: '%', value: 4 }, active: { id: 'slow-glow', name: 'Slow Glow', describe: '…', durationMs: 4000 }, equipped: true, nftItemId: null, acquiredAt: '2026-10-01T00:00:00.000Z' }

  it('LASER start and result read only { data }, and a missing field is malformed', () => {
    const start = { runId: 'r', seed: 's', targetSeed: 123, rules: {}, loadout: [item], startedAt: 'a', expiresAt: 'b', resumed: false }
    expect(parseLaserStart({ data: start })).toMatchObject({ runId: 'r', targetSeed: 123, loadout: [{ id: 'i1', active: { id: 'slow-glow' } }] })
    expect(parseLaserStart(start)).toBeNull()
    expect(parseLaserStart({ data: { ...start, targetSeed: undefined } })).toBeNull()
    const result = { runId: 'r', status: 'DONE', points: 900, quality: 0.6, grade: 'B', gold: 3.5, runGold: 3, pouchGold: 0.5, hits: 40, misses: 3, wrong: 1, maxCombo: 22, avgReactionRatio: 0.4, drops: [{ kind: 'none', chance: 0.1 }, { kind: 'gold', gold: 0.5, chance: 0.2 }], items: [], finishedAt: 'c' }
    expect(parseLaserResult({ data: result })?.points).toBe(900)
    expect(parseLaserResult({ data: { ...result, status: 'VOID' } })).toBeNull()
  })

  it('drops: none, gold, item; an unknown kind is not a drop', () => {
    expect(parseDrop({ kind: 'item', chance: 1, baseId: 'diode', rarity: 'relic', roll: 0.5, affix: 'drop', affixRoll: 0.1 })).toEqual({ kind: 'item', chance: 1, baseId: 'diode', rarity: 'relic' })
    expect(parseDrop({ kind: 'bonus', chance: 1 })).toBeNull()
  })

  it('Merge Fall start and a VOID finish (score null, gold 0) are bare bodies', () => {
    expect(parseMfStart({ id: 'g', seed: 4_000_000_000, startedAt: 'a', cols: 6, rows: 9, market: 'BTC', price: { price: 1, at: 'a' }, abandoned: [], volSamples: [{ t: 1, price: 2 }] })).toMatchObject({ id: 'g', seed: 4_000_000_000, volSamples: [{ t: 1, price: 2 }] })
    const v = parseMfResult({ id: 'g', status: 'VOID', seed: 1, startedAt: 'a', finishedAt: 'b', voidReason: 'TOO_SLOW', score: null, merges: null, chainMax: null, tierMax: null, pals: null, keycaps: 30, overflow: null, gold: 0, drops: [], dropsGrant: null, speed: {} })
    expect(v).toMatchObject({ status: 'VOID', voidReason: 'TOO_SLOW', score: null, gold: 0 })
  })

  it('the queue: out of it only the market; in it the real wait and count', () => {
    expect(parseArenaQueue({ inQueue: false, market: 'ETH' })).toEqual({ inQueue: false, market: 'ETH' })
    expect(parseArenaQueue({ inQueue: true, market: 'BTC', durationS: 60, elo: 1200, waitedSeconds: 12, windowElo: 100, expiresAt: 'x', queued: 1 })).toMatchObject({ queued: 1, windowElo: 100 })
    expect(parseArenaQueue({ inQueue: true, market: 'BTC' })).toBeNull()
  })

  it('a duel keeps a missing price as missing (equity and PnL null), never zero', () => {
    const side = { userId: 'a', handle: 'A', elo: 1200, equityUsd: null, pnlPct: null }
    const d = parseDuelView({ id: 'd', status: 'LIVE', market: 'BTC', durationS: 60, bankrollUsd: 1000, startedAt: 'a', endsAt: 'b', remainingMs: 5, live: false, you: { ...side, cashUsd: 1000, position: null }, them: { ...side, userId: 'b', hasPosition: true }, result: null, voidReason: null })
    expect(d?.you.pnlPct).toBeNull()
    expect(d?.them.hasPosition).toBe(true)
  })

  it('BTC Fall v2 finish: a void run has no score', () => {
    const r = parseBtcFallFinish({ data: { id: 'm', status: 'FINISHED', rulesVersion: 'SK_2', valid: false, serverScore: null, voidReason: 'SPAWN#0', payoutP1x: 0, powersUsed: {}, summary: { drops: 0, merges: 0, powers: 0, tierMax: 3 }, finishedAt: 'x' } })
    expect(r).toMatchObject({ valid: false, serverScore: null, voidReason: 'SPAWN#0' })
  })

  it('a live frame carries only what happened, never data', () => {
    expect(parseSkMatchFrame({ tur: 'sk:arena', matchId: 'd1', kind: 'tick', at: 'x' })).toEqual({ tur: 'sk:arena', matchId: 'd1', kind: 'tick' })
    expect(parseSkMatchFrame({ tur: 'sk:token', matchId: 'd1', kind: 'tick' })).toBeNull()
  })
})

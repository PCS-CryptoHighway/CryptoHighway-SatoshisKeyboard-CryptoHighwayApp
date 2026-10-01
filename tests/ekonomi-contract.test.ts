import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rollBps as webRollBps } from '@ch/sk-core/rules/dice'
import {
  CLIENT_SEED_PATTERN,
  PACK_CURRENCIES,
  fetchForgeItems,
  fetchForgeLog,
  fetchForgePreview,
  fetchForgeSeeds,
  fetchPackOpenings,
  fetchPacks,
  fetchWallet,
  parseBalances,
  postClientSeed,
  postForgeStrike,
  postPackOpen,
  postPackSellBack,
} from '../src/api/ekonomi'

// W5 economy · the api layer against the game server's real answers (the H pattern, tests/api-contract.test.ts):
//   1. answers recorded from the local server with scripts/sk-api-kaydet.mjs (GET only, no token): today every economy
//      endpoint needs a player, so each recording is the server's real 401;
//   2. the server's own source at the contract commit: every field a parser reads must be in the return statement
//      (or the DTO type) that produces it, and every request the web sends must pass the server's own validator rule.
// No server body is written by hand here.

const FIXTURES = join(import.meta.dirname, 'fixtures', 'sk-api')
type Recorded = { meta: { path: string; serverCheckout: string }; status: number; body: unknown }
const recorded = (name: string): Recorded => JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as Recorded

const ECONOMY = ['sk-wallet', 'sk-forge-items', 'sk-forge-log', 'sk-forge-seeds', 'sk-packs', 'sk-packs-openings'] as const

afterEach(() => vi.unstubAllGlobals())

describe('recorded economy answers (local server, no token)', () => {
  it('each economy endpoint was recorded from a server, at its path, as the real 401', () => {
    const paths: Record<(typeof ECONOMY)[number], string> = {
      'sk-wallet': '/sk/wallet',
      'sk-forge-items': '/sk/forge/items',
      'sk-forge-log': '/sk/forge/log?limit=20',
      'sk-forge-seeds': '/sk/forge/seeds',
      'sk-packs': '/sk/packs',
      'sk-packs-openings': '/sk/packs/openings',
    }
    for (const name of ECONOMY) {
      const r = recorded(name)
      expect(r.meta.path, name).toBe(paths[name])
      expect(r.meta.serverCheckout, name).toMatch(/^[0-9a-f]{8}$/)
      expect(r.status, name).toBe(401)
      expect(r.body, name).toMatchObject({ status: 'error', code: 'INVALID_CREDENTIAL' })
    }
  })

  it('without a session the web does not even ask: no request, signed out, no data', async () => {
    const fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchSpy)
    const calls = [
      fetchWallet(),
      fetchForgeItems(),
      fetchForgeLog(),
      fetchForgeSeeds(),
      fetchForgePreview('k', true),
      fetchPacks(),
      fetchPackOpenings(),
      postForgeStrike({ strikeId: 'abcdefgh', keyboardId: 'k', boost: true, copy: true }),
      postClientSeed('abcdef12'),
      postPackOpen({ openingId: 'abcdefgh', packId: 'scroll', currency: 'gold' }),
      postPackSellBack('abcdefgh'),
    ]
    for (const r of await Promise.all(calls)) expect(r).toEqual({ ok: false, reason: 'signed-out' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('a recorded 401 with a session becomes signed out after one fresh token, never data', async () => {
    const { setSession } = await import('../src/api/session')
    setSession({ uid: 'u', token: async (force) => (force ? 'fresh' : 'stale') })
    for (const name of ECONOMY) {
      const r = recorded(name)
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(r.body), { status: r.status })))
      const fetchers = { 'sk-wallet': fetchWallet, 'sk-forge-items': fetchForgeItems, 'sk-forge-log': () => fetchForgeLog(), 'sk-forge-seeds': fetchForgeSeeds, 'sk-packs': fetchPacks, 'sk-packs-openings': fetchPackOpenings }
      expect(await fetchers[name](), name).toEqual({ ok: false, reason: 'signed-out', status: 401, code: 'INVALID_CREDENTIAL' })
    }
    setSession(null)
  })
})

describe('balances: a missing field is not a zero', () => {
  // Shape rule only (S2-e' adds keyUnits add-only): before it lands there is no KEYS line, not "0 KEYS".
  it('keyUnits absent → null; present → the number; wrong type → malformed', () => {
    expect(parseBalances({ usdCents: 1, gold: 2, h2oCenti: 3 })?.keyUnits).toBeNull()
    expect(parseBalances({ usdCents: 1, gold: 2, h2oCenti: 3, keyUnits: 4 })?.keyUnits).toBe(4)
    expect(parseBalances({ usdCents: 1, gold: 2, h2oCenti: 3, keyUnits: '4' })).toBeNull()
    expect(parseBalances({ usdCents: 1, gold: 2 })).toBeNull()
  })

  it('packs offer gold and H2O only (KEYS packs are not in the game, M2 D8)', () => {
    expect([...PACK_CURRENCIES]).toEqual(['gold', 'h2o'])
  })
})

// ── 2. the server's source at the contract commit ────────────────────────────────────────────────────────────────

export const ECONOMY_SHA = '24b2d3c7'
// S2-e' (sk-cuzdan-paket): keyUnits in the balances, add-only. Read when the commit is in this clone.
export const S2E_SHA = 'ff264cff'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))
const hasCommit = (sha: string) => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${sha}^{commit}`])
    return true
  } catch {
    return false
  }
}

function serverFile(path: string, sha = ECONOMY_SHA): string {
  return execFileSync('git', ['-C', SERVER, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
}

// The text of one function (or type) in a server file, from its declaration to the next top-level declaration.
function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z]+ = \(|interface |type [A-Z])/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}

function expectFields(text: string, fields: readonly string[], where: string) {
  for (const f of fields) {
    if (/^\w+$/.test(f)) expect(text, `${where} · ${f}`).toMatch(new RegExp(`\\b${f}\\b`))
    else expect(text, `${where} · ${f}`).toContain(f)
  }
}

describe.skipIf(!serverAvailable)(`the server's source at ${ECONOMY_SHA} still produces what the economy parsers read`, () => {
  it('routes: every path the web calls is mounted behind its SK_* flag', () => {
    const route = serverFile('src/features/sk/sk.kimlikli.route.ts')
    for (const needle of [
      "router.use('/wallet', skModulKapisi(SK_CUZDAN_BAYRAGI))",
      "router.get('/wallet', cuzdanDurumuHandler)",
      "router.use('/forge', skModulKapisi(SK_FORGE_BAYRAGI))",
      "router.get('/forge/items', forgeEsyalarHandler)",
      "router.get('/forge/preview/:keyboardId'",
      "router.post('/forge/strike'",
      "router.get('/forge/log'",
      "router.get('/forge/seeds', forgeTohumlarHandler)",
      "router.post('/forge/client-seed'",
      "router.use('/packs', skModulKapisi(SK_PAKET_BAYRAGI))",
      "router.get('/packs', paketListesiHandler)",
      "router.post('/packs/open'",
      "router.get('/packs/openings', acilisDefteriHandler)",
      "router.post('/packs/:openingId/sell-back', paketGeriSatHandler)",
    ])
      expect(route, needle).toContain(needle)
  })

  it('wallet (cuzdan.service.ts CuzdanDurumu, CuzdanGovdesi, govde, skBakiyeleri) and its nudge', () => {
    const src = serverFile('src/features/sk-cuzdan/cuzdan.service.ts')
    expectFields(block(src, /export interface CuzdanDurumu /), ['connected', 'provider', 'account', 'guest', 'linked'], 'CuzdanDurumu')
    expectFields(block(src, /export interface CuzdanGovdesi /), ['balances', 'usdCents', 'gold', 'h2oCenti', 'keyboard', 'equipped', 'activity', 'kind', 'items', 'createdAt'], 'CuzdanGovdesi')
    expectFields(block(src, /async function govde\(/), ['balances', 'keyboard: { equipped', 'activity', 'usdCents', 'gold', 'items', 'createdAt'], 'govde')
    expectFields(block(src, /export async function skBakiyeleri\(/), ['usdCents', 'gold', 'h2oCenti'], 'skBakiyeleri')
    expect(block(src, /function durum\(/)).toMatch(/account: \{ guest: hesap\.isGuest, linked:/)
    expect(serverFile('src/sockets/wssOnline.ts')).toContain("sendToClient(evt.payload.userId, { type: 'sk:wallet', payload: { reason: evt.payload.reason } })")
  })

  it.skipIf(!hasCommit(S2E_SHA))(`S2-e' (${S2E_SHA}) adds keyUnits to the balances, add-only`, () => {
    const src = serverFile('src/features/sk-cuzdan/cuzdan.service.ts', S2E_SHA)
    expectFields(block(src, /export async function skBakiyeleri\(/), ['usdCents', 'gold', 'h2oCenti', 'keyUnits'], `skBakiyeleri@${S2E_SHA}`)
  })

  it('a keyboard (klavye.service.ts SkKeyboardDTO)', () => {
    const dto = block(serverFile('src/features/sk-klavye/klavye.service.ts'), /export interface SkKeyboardDTO /)
    expectFields(dto, ['id', 'kind', 'tier', 'plus', 'leverage', 'name', 'serial', 'season', 'equipped', 'trialEndsAt', 'status', 'legend', 'lost', 'lostToKeeperNo'], 'SkKeyboardDTO')
  })

  it('the Quantum Reforge (forge.service.ts DTOs, onizlemeDTO, defterDTO; zar atisDTO, seeds)', () => {
    const src = serverFile('src/features/sk-forge/forge.service.ts')
    expectFields(block(src, /export interface ForgeItemsDTO /), ['keyboards', 'masters', 'scrolls', 'copy', 'boost', 'seed', 'hash', 'nonceCount', 'rotateAt', 'clientSeed'], 'ForgeItemsDTO')
    expectFields(block(src, /export interface OnizlemeDTO /), ['step', 'type', 'from', 'to', 'index', 'cost', 'chanceBps', 'blocker', 'blockerText', 'en', 'tr', 'masterOk'], 'OnizlemeDTO')
    expectFields(block(src, /export type BedelDTO = /), ['gold', 'usd', 'keys'], 'BedelDTO')
    expectFields(block(src, /export interface DefterDTO /), ['id', 'keyboardId', 'kind', 'fromTier', 'fromPlus', 'toTier', 'toPlus', 'boost', 'cost', 'chanceBps', 'success', 'createdAt', 'roll'], 'DefterDTO')
    expectFields(block(src, /export interface VurusDTO /), ['success', 'roll', 'item', 'log', 'seed', 'hash', 'rotated'], 'VurusDTO')
    expectFields(block(src, /export async function tohumlar\(/), ['revealed', 'active'], 'tohumlar')
    // Cost units: usd in cents (100 P1X = $1), as the screens divide.
    expect(block(src, /function defterDTO\(/)).toContain('cost: { gold: l.costGold, usd: Number(l.costP1x), keys: Number(l.costKeys) }')
    expect(serverFile('src/features/sk-forge/engel.rules.ts')).toContain('const cost = { gold: c.gold, usd: c.usd * 100, keys: c.key }')
    const zar = serverFile('src/features/sk-zar/zar.service.ts')
    expectFields(block(zar, /export function atisDTO\(/), ['nonce', 'clientSeed', 'bps', 'seedHash', 'serverSeed'], 'atisDTO')
    expectFields(block(zar, /export interface AcilmisTohum /), ['id', 'serverSeed', 'hash', 'revealedAt', 'nonceCount'], 'AcilmisTohum')
    expectFields(block(zar, /export interface TohumDurumu /), ['clientSeed', 'seed', 'hash', 'nonceCount', 'rotateAt'], 'TohumDurumu')
  })

  it("the web's requests pass the server's validators (forge.controller.ts, paket.controller.ts, zar.service.ts)", () => {
    const forge = serverFile('src/features/sk-forge/forge.controller.ts')
    expectFields(block(forge, /export const forgeVurusSchema = /), ['strikeId', 'keyboardId', 'boost', 'copy'], 'forgeVurusSchema')
    // preview flags: the web sends 1/0
    expect(forge).toContain("z.enum(['1', '0', 'true', 'false'])")
    const strikeId = /^[A-Za-z0-9_-]{8,64}$/
    expect(serverFile('src/features/sk-forge/forge.service.ts')).toContain('export const STRIKE_ID_DESENI = /^[A-Za-z0-9_-]{8,64}$/;')
    for (let i = 0; i < 20; i++) expect(crypto.randomUUID()).toMatch(strikeId)
    expect(serverFile('src/features/sk-zar/zar.service.ts')).toContain(`export const ISTEMCI_TOHUMU_DESENI = /${CLIENT_SEED_PATTERN.source}/;`)
    const paket = serverFile('src/features/sk-paket/paket.controller.ts')
    expectFields(block(paket, /export const paketAcSchema = /), ['openingId', 'packId', 'currency'], 'paketAcSchema')
    expect(paket).toContain('const ACILIS_KIMLIGI = /^[A-Za-z0-9_-]{8,64}$/;')
    expect(paket).toContain('res.status(created ? 201 : 200).json({ opening, balances });')
  })

  it('packs (paket.rules.ts PaketDTO, PaketOranDTO, PaketOdulu; paket.service.ts PaketAcilisiDTO, sell-back)', () => {
    const rules = serverFile('src/features/sk-paket/paket.rules.ts')
    expectFields(block(rules, /export interface PaketDTO /), ['id', 'name', 'blurb', 'price', 'chainFee', 'buyback', 'odds'], 'PaketDTO')
    expectFields(block(rules, /export interface PaketOranDTO /), ['id', 'label', 'weightBps', 'rarity'], 'PaketOranDTO')
    expectFields(block(rules, /export type PaketOdulu =/), ["type: 'scrolls'", 'copy', 'boost', "type: 'cosmetic'", 'cosmeticId', 'name', 'kind', 'rarity', 'serial', 'season'], 'PaketOdulu')
    expect(rules).toMatch(/PAKET_PARALARI = \['gold', 'h2o'\]/)
    const svc = serverFile('src/features/sk-paket/paket.service.ts')
    expectFields(block(svc, /export interface PaketAcilisiDTO /), ['id', 'packId', 'currency', 'price', 'chainFee', 'rarity', 'reward', 'roll', 'cosmeticRoll', 'buybackUntil', 'buybackAmount', 'soldBackAt', 'createdAt'], 'PaketAcilisiDTO')
    expect(block(svc, /export async function paketGeriSat\(/)).toContain('return { ...sonuc, balances: await skBakiyeleri(uid) };')
    expect(block(svc, /export async function paketGeriSat\(/)).toContain('return { refund: iade, currency: para };')
  })

  it("the server's dice are the web's dice: a roll recomputed here is the roll the server made", () => {
    const server = serverFile('src/features/sk-klavye/dice.rules.ts')
    const web = readFileSync(join(import.meta.dirname, '..', 'packages', 'sk-core', 'src', 'rules', 'dice.ts'), 'utf8')
    for (const fn of [/export function rollBps\(/, /export function verifyRoll\(/]) expect(block(server, fn).trim()).toBe(block(web, fn).trim())
    expect(webRollBps('00', 'ab', 0)).toBeGreaterThanOrEqual(0)
  })
})

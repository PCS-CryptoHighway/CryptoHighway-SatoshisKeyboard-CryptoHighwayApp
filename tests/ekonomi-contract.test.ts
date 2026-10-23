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
  fetchCosmeticShelf,
  cosmeticShelfPath,
  forgePreviewPath,
  parseBalances,
  postWalletLink,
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
      postPackOpen({ openingId: 'abcdefgh', packId: 'cosmetic', gift: true }),
      postForgeStrike({ strikeId: 'abcdefgh', keyboardId: 'k', boost: false, copy: false, materialId: 'k2' }),
      fetchForgePreview('k', false, 'k2'),
      postWalletLink('APPLE'),
      fetchCosmeticShelf('u'),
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

  it('the web opens packs with gold and H2O only (KEYS-priced opening is not drawn here, M2 D8)', () => {
    expect([...PACK_CURRENCIES]).toEqual(['gold', 'h2o'])
  })
})

// ── 2. the server's source at the contract commit ────────────────────────────────────────────────────────────────

// Server-3 (S2-k forge keys + material, gift pack, CH items `sk` view; KARAR 36 wallet). Was 24b2d3c7 (W5-ekonomi).
export const ECONOMY_SHA = 'f7b4404f'
// S2-e' (sk-cuzdan-paket): keyUnits in the balances, add-only. Read when the commit is in this clone.
export const S2E_SHA = 'ff264cff'
// Server 436-S (KARAR 131): KAYIP_BEYANI says the two verbs. Read when the commit is in this clone.
export const SOZ_436_SHA = '1fc47b3d'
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
      "router.post('/wallet/link', validator(cuzdanBaglaSchema), cuzdanBaglaHandler);",
    ])
      expect(route, needle).toContain(needle)
    // The cosmetics shelf: the player's own CH items list, after the authenticator.
    expect(serverFile('src/features/user/user.route.ts')).toContain("router.use('/:id/items', requirePermission('user/READ', ['USER']), requireSelfOrAdmin, itemRouter);")
    expect(serverFile('src/features/user/item/user.item.route.ts')).toContain("router.get('/', validator(listItemRequestSchema), getUserItemsHandler);")
  })

  it('KARAR 36: one meaning of connected, one sentence, and a link call with no e-mail provider', () => {
    const hesap = serverFile('src/features/sk-ilerleme/hesap.ts')
    expect(hesap).toContain("export const HESAP_GEREKLI_METNI = 'Connect your account with Apple or Google first';")
    expect(hesap).toContain("return new HttpError(409, HESAP_GEREKLI_METNI, undefined, 'ACCOUNT_REQUIRED');")
    const en = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'src', 'i18n', 'en', 'account.json'), 'utf8')) as Record<string, string>
    expect(en['server.accountRequired']).toBe('Connect your account with Apple or Google first.')
    // The forge and the packs answer it through that one function.
    expect(serverFile('src/features/sk-forge/forge.service.ts')).toContain('if (!(await bagliMi(uid))) throw hesapGerekli();')
    expect(serverFile('src/features/sk-paket/paket.service.ts')).toContain('if (!(await bagliMi(uid))) throw hesapGerekli();')
    // The wallet sheet's 409 is the other meaning: no game account yet.
    expect(serverFile('src/features/sk-cuzdan/cuzdan.service.ts')).toContain("throw new HttpError(409, 'Create the account before the wallet sheet', undefined, 'ACCOUNT_REQUIRED');")
    // POST /sk/wallet/link takes APPLE | GOOGLE (+ a birth date for a web guest) and answers the wallet + created.
    const ctl = serverFile('src/features/sk-cuzdan/cuzdan.controller.ts')
    expectFields(block(ctl, /export const cuzdanBaglaSchema = /), ['provider', 'nativeEnum(SkWalletProvider', 'birthDate'], 'cuzdanBaglaSchema')
    expect(ctl).toContain('res.status(sonuc.created ? 201 : 200).json(sonuc);')
    expect(serverFile('prisma/schema.prisma')).toMatch(/enum SkWalletProvider \{\s*APPLE\s*GOOGLE\s*\}/)
    // A connection nudges the wallet (`starterPack`), which the web reads again.
    expect(serverFile('src/features/sk-cuzdan/cuzdan.service.ts')).toContain("if (yazilan || paketIndi) skCuzdanDurt(uid, 'starterPack');")
  })

  it('wallet (cuzdan.service.ts CuzdanDurumu, CuzdanGovdesi, govde, skBakiyeleri) and its nudge', () => {
    const src = serverFile('src/features/sk-cuzdan/cuzdan.service.ts')
    expectFields(block(src, /export interface CuzdanDurumu /), ['connected', 'provider', 'account', 'guest', 'linked', 'connectPrompt: { canAsk: boolean; asksLeft: number }'], 'CuzdanDurumu')
    expectFields(block(src, /export interface CuzdanGovdesi /), ['balances', 'usdCents', 'gold', 'h2oCenti', 'keyboard', 'equipped', 'activity', 'kind', 'items', 'createdAt'], 'CuzdanGovdesi')
    expectFields(block(src, /async function govde\(/), ['balances', 'keyboard: { equipped', 'activity', 'usdCents', 'gold', 'items', 'createdAt'], 'govde')
    expectFields(block(src, /export async function skBakiyeleri\(/), ['usdCents', 'gold', 'h2oCenti', 'keyUnits'], 'skBakiyeleri')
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
    expectFields(block(src, /export interface OnizlemeDTO /), ['step', 'type', 'from', 'to', 'index', 'cost', 'chanceBps', 'blocker', 'blockerText', 'en', 'tr', 'masterOk', 'balances: BedelDTO', "material: { type: 'copy' } | { type: 'item'; keyboardId: string | null }", 'copies: KopyaDTO[]', 'failNote: { en: string; tr: string }'], 'OnizlemeDTO')
    expectFields(block(src, /export interface KopyaDTO /), ['id', 'tier', 'plus', 'serial', 'equipped', 'openPosition'], 'KopyaDTO')
    expectFields(block(src, /function onizlemeDTO\(/), ["material: copy ? { type: 'copy' } : { type: 'item', keyboardId: materialId }", 'copies: o.copies', 'failNote: { ...KAYIP_BEYANI }', 'balances: { gold: o.balances.gold, usd: o.balances.usdCents, keys: Number(o.balances.keyUnits) }'], 'onizlemeDTO')
    // Identical = same tier and +, active, not a trial, not the legend (the server's own query).
    expectFields(block(src, /async function kopyalar\(/), ["kind: 'KEYBOARD'", 'tier: k.tier', 'plus: k.plus', "status: 'ACTIVE'", 'trialEndsAt: null', 'legend: false'], 'kopyalar')
    expect(block(src, /export interface DefterDTO /)).toMatch(/\bmaterialKeyboardId: string \| null/)
    // KARAR 131 (Server 436 1fc47b3d, TR read 100): the material is used up, the cost is spent; the web failNote is this byte.
    if (hasCommit(SOZ_436_SHA)) expect(serverFile('src/features/sk-forge/engel.rules.ts', SOZ_436_SHA)).toContain("en: 'On failure the item never burns. Materials are used up, costs are spent.',")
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
    expectFields(block(forge, /export const forgeVurusSchema = /), ['strikeId', 'keyboardId', 'boost', 'copy', 'materialId: z.string().min(1).max(64).nullable().optional()'], 'forgeVurusSchema')
    // The preview's material query: copy=0 + material=<keyboardId>, as forgePreviewPath writes it.
    expect(forge).toContain("material: z.string().min(1).max(64).optional()")
    expect(forge).toContain("const material = typeof req.query.material === 'string' && req.query.material ? req.query.material : null;")
    expect(forgePreviewPath('kb 1', false, 'kb2')).toBe('/sk/forge/preview/kb%201?boost=0&copy=0&material=kb2')
    expect(forgePreviewPath('kb1', true, 'copy')).toBe('/sk/forge/preview/kb1?boost=1&copy=1')
    // preview flags: the web sends 1/0
    expect(forge).toContain("z.enum(['1', '0', 'true', 'false'])")
    const strikeId = /^[A-Za-z0-9_-]{8,64}$/
    expect(serverFile('src/features/sk-forge/forge.service.ts')).toContain('export const STRIKE_ID_DESENI = /^[A-Za-z0-9_-]{8,64}$/;')
    for (let i = 0; i < 20; i++) expect(crypto.randomUUID()).toMatch(strikeId)
    expect(serverFile('src/features/sk-zar/zar.service.ts')).toContain(`export const ISTEMCI_TOHUMU_DESENI = /${CLIENT_SEED_PATTERN.source}/;`)
    const paket = serverFile('src/features/sk-paket/paket.controller.ts')
    expectFields(block(paket, /export const paketAcSchema = /), ['openingId', 'packId', 'currency', 'gift: z.boolean(', "if (!b.gift && b.currency === undefined)"], 'paketAcSchema')
    expect(paket).toContain('const ACILIS_KIMLIGI = /^[A-Za-z0-9_-]{8,64}$/;')
    expect(paket).toContain('res.status(created ? 201 : 200).json({ opening, balances });')
  })

  it('packs (paket.rules.ts PaketDTO, PaketOranDTO, PaketOdulu; paket.service.ts PaketAcilisiDTO, sell-back)', () => {
    const rules = serverFile('src/features/sk-paket/paket.rules.ts')
    expectFields(block(rules, /export interface PaketDTO /), ['id', 'name', 'blurb', 'price', 'chainFee', 'buyback', 'odds', 'gift: { available: boolean; valueGold: number; buyback: number } | null'], 'PaketDTO')
    expect(rules).toContain('gift: pack.id === HEDIYE_PAKETI ? { available: hediyeAcilabilir, ...hediyeBedeli() } : null,')
    expectFields(block(rules, /export interface PaketOranDTO /), ['id', 'label', 'weightBps', 'rarity'], 'PaketOranDTO')
    expectFields(block(rules, /export type PaketOdulu =/), ["type: 'scrolls'", 'copy', 'boost', "type: 'cosmetic'", 'cosmeticId', 'name', 'kind', 'rarity', 'serial', 'season'], 'PaketOdulu')
    // The server takes gold, H2O and (S2-k) KEYS; the web offers the first two.
    expect(rules).toMatch(/PAKET_PARALARI = \['gold', 'h2o', 'keys'\]/)
    for (const c of PACK_CURRENCIES) expect(rules).toContain(`'${c}'`)
    const svc = serverFile('src/features/sk-paket/paket.service.ts')
    expectFields(block(svc, /export interface PaketAcilisiDTO /), ['id', 'packId', 'currency', 'gift: boolean', 'price', 'chainFee', 'rarity', 'reward', 'roll', 'cosmeticRoll', 'buybackUntil', 'buybackAmount', 'soldBackAt', 'createdAt'], 'PaketAcilisiDTO')
    // The catalogue tells this player whether the gift is still there (connected + not yet opened).
    expect(svc).toContain('return paketKatalogu(w?.connectedAt != null && w.giftPackOpenedAt == null);')
    for (const code of ['GIFT_PACK_USED', 'GIFT_PACK_COSMETIC_ONLY', 'INSUFFICIENT_KEYS']) expect(svc, code).toContain(`'${code}'`)
    // S2-k: the balances now carry KEYS too (`bakiyeler` = skBakiyeleri + keyUnits).
    expect(block(svc, /export async function paketGeriSat\(/)).toContain('return { ...sonuc, balances: await bakiyeler(uid) };')
    expect(block(svc, /async function bakiyeler\(/)).toContain('return { ...b, keyUnits: Number(w?.keyUnits ?? 0n) };')
    expect(block(svc, /export async function paketGeriSat\(/)).toContain('return { refund: iade, currency: para };')
  })

  it('the cosmetics shelf (CH user items, S2-k `sk` view): the fields, the filter syntax, the page', () => {
    const types = serverFile('src/features/user/item/user.item.types.ts')
    expectFields(block(types, /export type SkEsyaGorunumu =/), ["kind: 'COSMETIC'", 'cosmeticId: string | null', 'name: string', 'rarity: string | null', 'cosmeticKind: string | null', 'serial: number'], 'SkEsyaGorunumu')
    const svc = serverFile('src/features/user/item/user.item.service.ts')
    expect(svc).toContain('await skAlanlariniGiydir(prisma, page.data);')
    expect(svc).toContain("} else if (r.itemCode === 'SK_COSMETIC') {")
    expectFields(block(svc, /export async function getUserItems\(/), ['itemCode: userItem.item.itemCode', 'quantity: userItem.quantity', 'id: userItem.id'], 'getUserItems')
    // `query=item.itemCode==SK_COSMETIC` is the server's own filter grammar (field==value, dot path into the relation).
    const filter = serverFile('src/utils/filter-parser.ts')
    expect(filter).toContain("{ op: '==', prisma: 'equals' as const },")
    expect(serverFile('src/core/types/schema.ts')).toContain("/^[a-zA-Z0-9_.]+(>=|<=|==|!=|=cont=|>|<).+$/")
    expect(decodeURIComponent(cosmeticShelfPath('u 1'))).toBe('/users/u 1/items?query=item.itemCode==SK_COSMETIC&limit=100')
    expect(serverFile('src/utils/cursor-helper.ts')).toContain('return { data, cursor: nextCursor, limit };')
    // The server's cosmetic catalogue speaks the same rarity and kind words as the web.
    const cat = serverFile('src/features/sk-klavye/cosmetics.rules.ts')
    expect(cat).toContain("export type Rarity = 'common' | 'rare' | 'epic' | 'relic'")
    expect(cat).toContain("export type CosmeticKind = 'keycaps' | 'animation' | 'badge' | 'frame' | 'pfp'")
  })

  it("the server's dice are the web's dice: a roll recomputed here is the roll the server made", () => {
    const server = serverFile('src/features/sk-klavye/dice.rules.ts')
    const web = readFileSync(join(import.meta.dirname, '..', 'packages', 'sk-core', 'src', 'rules', 'dice.ts'), 'utf8')
    for (const fn of [/export function rollBps\(/, /export function verifyRoll\(/]) expect(block(server, fn).trim()).toBe(block(web, fn).trim())
    expect(webRollBps('00', 'ab', 0)).toBeGreaterThanOrEqual(0)
  })
})

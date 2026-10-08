import { TIERS, type Tier } from '@ch/sk-core/rules/keyboard'
import type { CosmeticKind, Rarity } from '@ch/sk-core/rules/cosmetics'
import { apiGet, apiPost, type ApiResult, type Parse } from './client'

// The game economy as the server keeps it: wallet balances, the Quantum Reforge, packs and the player's keyboards.
// Types follow the server's own return statements (Server `origin/sk` 3eab805d — Server-3 with S2-k; file and function
// beside each type).
// Every endpoint here needs a signed-in player; without a session nothing is asked (api/client.ts).
// Units are the server's: virtual $ in cents (100 P1X = $1), H2O in centi-H2O, KEYS in key units (1 KEYS = 1e8).
// A parser keeps only what the screens read and answers null for anything else: a changed server shows up as
// 'malformed', never as a made-up value.

// ── shape helpers (the same rules as api/sk.ts) ─────────────────────────────

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
const strOrNull = (v: unknown): string | null | undefined => (v === null ? null : typeof v === 'string' ? v : undefined)
const numOrNull = (v: unknown): number | null | undefined => (v === null ? null : (num(v) ?? undefined))
function list<T>(v: unknown, item: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null
  const out: T[] = []
  for (const x of v) {
    const parsed = item(x)
    if (parsed == null) return null
    out.push(parsed)
  }
  return out
}
function oneOf<T extends string>(v: unknown, values: readonly T[]): T | null {
  return values.find((x) => x === v) ?? null
}

const TIER_IDS: readonly Tier[] = TIERS.map((t) => t.id)
const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'relic']
const COSMETIC_KINDS: readonly CosmeticKind[] = ['keycaps', 'animation', 'badge', 'frame', 'pfp']

// ── balances · features/sk-cuzdan/cuzdan.service.ts skBakiyeleri ───────────
// `keyUnits` arrives with S2-e' (sk-cuzdan-paket ff264cff, add-only; always there at 3eab805d). From an older server
// the field is absent: null, and no KEYS line is drawn. Never 0 in its place: "no field" and "zero KEYS" differ.
export type SkBalances = { usdCents: number; gold: number; h2oCenti: number; keyUnits: number | null }
export const parseBalances = (v: unknown): SkBalances | null => {
  const b = obj(v)
  const usdCents = num(b?.usdCents)
  const gold = num(b?.gold)
  const h2oCenti = num(b?.h2oCenti)
  const keyUnits = b?.keyUnits === undefined ? null : num(b.keyUnits)
  if (usdCents == null || gold == null || h2oCenti == null || (b?.keyUnits !== undefined && keyUnits == null)) return null
  return { usdCents, gold, h2oCenti, keyUnits }
}

// ── a keyboard or a Master · features/sk-klavye/klavye.service.ts SkKeyboardDTO ──
export type SkKeyboard = {
  id: string
  kind: 'KEYBOARD' | 'MASTER'
  tier: Tier
  plus: number
  // The server's own leverage for this tier and level (a Master carries its band's value; it is never equipped).
  leverage: number
  name: string
  serial: number
  season: number
  equipped: boolean
  trialEndsAt: string | null
  status: 'ACTIVE' | 'EMBER'
  // Satoshi's Keyboard (a burned PAL); `lost` = lost to a Keeper (DERSLER KARAR 28 b), with that Keeper's number.
  legend: boolean
  lost: boolean
  lostToKeeperNo: number | null
}
export const parseKeyboard = (v: unknown): SkKeyboard | null => {
  const k = obj(v)
  const id = str(k?.id)
  const kind = oneOf(k?.kind, ['KEYBOARD', 'MASTER'] as const)
  const tier = oneOf(k?.tier, TIER_IDS)
  const numbers = [k?.plus, k?.leverage, k?.serial, k?.season].map(num)
  const name = str(k?.name)
  const equipped = bool(k?.equipped)
  const trialEndsAt = strOrNull(k?.trialEndsAt)
  const status = oneOf(k?.status, ['ACTIVE', 'EMBER'] as const)
  const legend = bool(k?.legend)
  const lost = bool(k?.lost)
  const lostToKeeperNo = numOrNull(k?.lostToKeeperNo)
  if (!id || !kind || !tier || numbers.some((x) => x == null) || name == null || equipped == null || trialEndsAt === undefined) return null
  if (!status || legend == null || lost == null || lostToKeeperNo === undefined) return null
  const [plus, leverage, serial, season] = numbers as number[]
  return { id, kind, tier, plus, leverage, name, serial, season, equipped, trialEndsAt, status, legend, lost, lostToKeeperNo }
}

// ── GET /sk/wallet · features/sk-cuzdan/cuzdan.service.ts cuzdanDurumu (CuzdanGovdesi) ──
// Behind SK_WALLET_ENABLED (404 while off); 409 ACCOUNT_REQUIRED before the guest account exists.
// "Connected" has one meaning (DERSLER KARAR 36, Server `sk-ilerleme/hesap.ts`): Apple or Google proven by the token.
// An e-mail account plays, but every gate that pays out (starter pack, kit, trial, forge, packs, streak gold, quests,
// invite gold) answers 409 ACCOUNT_REQUIRED until Apple or Google is linked. There is no e-mail way to connect.
export type SkActivityItem = { itemCode: string; quantity: number }
export type SkActivity = { kind: string; usdCents: number; gold: number; items: SkActivityItem[]; createdAt: string }
export type SkWallet = {
  connected: boolean
  provider: 'APPLE' | 'GOOGLE' | null
  account: { guest: boolean; linked: boolean }
  balances: SkBalances
  equipped: SkKeyboard | null
  // The last 30 SK_* economy records, newest first.
  activity: SkActivity[]
  // How many more times the game may ask to connect (plan §0.3: end of First Strike, end of the trial); 0 once
  // connected. null = an older server that does not say.
  connectPrompt: { canAsk: boolean; asksLeft: number } | null
}
const parseActivityItem = (v: unknown): SkActivityItem | null => {
  const i = obj(v)
  const itemCode = str(i?.itemCode)
  const quantity = num(i?.quantity)
  return itemCode && quantity != null ? { itemCode, quantity } : null
}
const parseActivity = (v: unknown): SkActivity | null => {
  const a = obj(v)
  const kind = str(a?.kind)
  const usdCents = num(a?.usdCents)
  const gold = num(a?.gold)
  const items = list(a?.items, parseActivityItem)
  const createdAt = str(a?.createdAt)
  return kind && usdCents != null && gold != null && items && createdAt ? { kind, usdCents, gold, items, createdAt } : null
}
export const parseWallet: Parse<SkWallet> = (body) => {
  const b = obj(body)
  const connected = bool(b?.connected)
  const provider = b?.provider === null ? null : oneOf(b?.provider, ['APPLE', 'GOOGLE'] as const)
  const account = obj(b?.account)
  const guest = bool(account?.guest)
  const linked = bool(account?.linked)
  const balances = parseBalances(b?.balances)
  const keyboard = obj(b?.keyboard)
  const equipped = keyboard?.equipped === null ? null : parseKeyboard(keyboard?.equipped)
  const activity = list(b?.activity, parseActivity)
  const cp = obj(b?.connectPrompt)
  const connectPrompt = b?.connectPrompt === undefined ? null : bool(cp?.canAsk) != null && num(cp?.asksLeft) != null ? { canAsk: cp!.canAsk as boolean, asksLeft: cp!.asksLeft as number } : undefined
  if (connectPrompt === undefined) return null
  if (connected == null || provider === undefined || (b?.provider !== null && provider == null)) return null
  if (guest == null || linked == null || !balances || !keyboard || (keyboard.equipped !== null && !equipped) || !activity) return null
  return { connected, provider, account: { guest, linked }, balances, equipped, activity, connectPrompt }
}
export const fetchWallet = (signal?: AbortSignal) => apiGet('/sk/wallet', parseWallet, { auth: true, signal })

// POST /sk/wallet/link { provider: APPLE|GOOGLE, birthDate? } → 201 written · 200 already connected (the same body +
// `created`) · cuzdan.service.ts cuzdanBagla. The token must already PROVE that provider (Firebase linked it first):
// 403 PROVIDER_PROOF_REQUIRED otherwise. A web guest without a birth date sends it here (400 BIRTH_DATE_REQUIRED,
// under 17 → 403). Also 403 EMAIL_PROOF_REQUIRED · 409 EMAIL_TAKEN (CH's own link rules) · 403 ACCOUNT_LINK_REQUIRED.
// No e-mail provider exists in this call (KARAR 36).
export type WalletProvider = 'APPLE' | 'GOOGLE'
export const WALLET_PROVIDERS: readonly WalletProvider[] = ['APPLE', 'GOOGLE']
export type WalletLink = SkWallet & { created: boolean }
export const parseWalletLink: Parse<WalletLink> = (body) => {
  const w = parseWallet(body)
  const created = bool(obj(body)?.created)
  return w && created != null ? { ...w, created } : null
}
export const postWalletLink = (provider: WalletProvider, birthDate?: string) =>
  apiPost('/sk/wallet/link', birthDate === undefined ? { provider } : { provider, birthDate }, parseWalletLink, { auth: true })

// ── the dice: commit-reveal on the server · features/sk-zar/zar.service.ts atisDTO ──
// `serverSeed` is null until the seed is revealed (rotation every 20 rolls, or a new player seed). The screen checks
// a revealed roll itself with @ch/sk-core verifyRoll: the server saying "valid" is not taken on trust (M2 §9 D5).
export type DiceRoll = { nonce: number; clientSeed: string; bps: number; seedHash: string; serverSeed: string | null }
export const parseRoll = (v: unknown): DiceRoll | null => {
  const r = obj(v)
  const nonce = num(r?.nonce)
  const clientSeed = str(r?.clientSeed)
  const bps = num(r?.bps)
  const seedHash = str(r?.seedHash)
  const serverSeed = strOrNull(r?.serverSeed)
  return nonce != null && clientSeed != null && bps != null && seedHash && serverSeed !== undefined ? { nonce, clientSeed, bps, seedHash, serverSeed } : null
}
export type SeedCommitment = { hash: string; nonceCount: number; rotateAt: number }
const parseCommitment = (v: unknown): SeedCommitment | null => {
  const s = obj(v)
  const hash = str(s?.hash)
  const nonceCount = num(s?.nonceCount)
  const rotateAt = num(s?.rotateAt)
  return hash && nonceCount != null && rotateAt != null ? { hash, nonceCount, rotateAt } : null
}
export type RevealedSeed = { id: string; serverSeed: string; hash: string; revealedAt: string; nonceCount: number }
const parseRevealed = (v: unknown): RevealedSeed | null => {
  const s = obj(v)
  const id = str(s?.id)
  const serverSeed = str(s?.serverSeed)
  const hash = str(s?.hash)
  const revealedAt = str(s?.revealedAt)
  const nonceCount = num(s?.nonceCount)
  return id && serverSeed && hash && revealedAt && nonceCount != null ? { id, serverSeed, hash, revealedAt, nonceCount } : null
}

// ── the Quantum Reforge · features/sk-forge/forge.service.ts (S2-b) ────────
// Behind SK_FORGE_ENABLED (404 while off); a guest who has not linked Apple or Google gets 409 ACCOUNT_REQUIRED.

// GET /sk/forge/items → ForgeItemsDTO (equipped first, then by serial; trial and EMBER keyboards included)
export type ForgeItems = { keyboards: SkKeyboard[]; masters: SkKeyboard[]; scrolls: { copy: number; boost: number }; seed: SeedCommitment; clientSeed: string }
export const parseForgeItems: Parse<ForgeItems> = (body) => {
  const b = obj(body)
  const keyboards = list(b?.keyboards, parseKeyboard)
  const masters = list(b?.masters, parseKeyboard)
  const s = obj(b?.scrolls)
  const copy = num(s?.copy)
  const boost = num(s?.boost)
  const seed = parseCommitment(b?.seed)
  const clientSeed = str(b?.clientSeed)
  return keyboards && masters && copy != null && boost != null && seed && clientSeed != null ? { keyboards, masters, scrolls: { copy, boost }, seed, clientSeed } : null
}
export const fetchForgeItems = (signal?: AbortSignal) => apiGet('/sk/forge/items', parseForgeItems, { auth: true, signal })

// Server cost units: gold whole · usd in CENTS · keys in key units.
export type ForgeCost = { gold: number; usd: number; keys: number }
const parseCost = (v: unknown): ForgeCost | null => {
  const c = obj(v)
  const gold = num(c?.gold)
  const usd = num(c?.usd)
  const keys = num(c?.keys)
  return gold != null && usd != null && keys != null ? { gold, usd, keys } : null
}
export type ForgeLevel = { tier: Tier; plus: number }
const parseLevel = (v: unknown): ForgeLevel | null | undefined => {
  if (v === null) return null
  const l = obj(v)
  const tier = oneOf(l?.tier, TIER_IDS)
  const plus = num(l?.plus)
  return tier && plus != null ? { tier, plus } : undefined
}

// GET /sk/forge/preview/:keyboardId?boost=0|1&copy=0|1&material=<keyboardId> → OnizlemeDTO (a pure rule, nothing
// written). `blocker` is the server's code (engel.rules EngelKodu, first one that holds), `blockerText` its own EN/TR
// line. S2-k: the material is a Copy Scroll (copy=1) or an IDENTICAL keyboard (copy=0 + material: same tier and +,
// not a trial, not the legend, no open position); `copies` lists the player's identical keyboards for this item
// (a Master has none), `balances` the gold / $ cents / KEYS key units the rule read, `failNote` the server's line.
export type ForgeCopy = { id: string; tier: Tier; plus: number; serial: number; equipped: boolean; openPosition: boolean }
export type ForgeMaterial = { type: 'copy' } | { type: 'item'; keyboardId: string | null }
export type ForgePreview = {
  step: { type: 'level' | 'transform' | 'max'; from: ForgeLevel | null; to: ForgeLevel | null; index: number | null }
  cost: ForgeCost
  chanceBps: number
  blocker: string | null
  blockerText: { en: string; tr: string } | null
  masterOk: boolean
  // null = an older server (before S2-k): Copy Scroll only, no identical copies, the web's own fail line.
  material: ForgeMaterial | null
  copies: ForgeCopy[] | null
  balances: { gold: number; usd: number; keys: number } | null
  failNote: { en: string; tr: string } | null
}
const parseCopy = (v: unknown): ForgeCopy | null => {
  const c = obj(v)
  const id = str(c?.id)
  const tier = oneOf(c?.tier, TIER_IDS)
  const plus = num(c?.plus)
  const serial = num(c?.serial)
  const equipped = bool(c?.equipped)
  const openPosition = bool(c?.openPosition)
  return id && tier && plus != null && serial != null && equipped != null && openPosition != null ? { id, tier, plus, serial, equipped, openPosition } : null
}
const parseMaterial = (v: unknown): ForgeMaterial | null => {
  const m = obj(v)
  if (m?.type === 'copy') return { type: 'copy' }
  if (m?.type === 'item') {
    const keyboardId = strOrNull(m.keyboardId)
    return keyboardId === undefined ? null : { type: 'item', keyboardId }
  }
  return null
}
const bilingual = (v: unknown): { en: string; tr: string } | null => {
  const o = obj(v)
  return o && str(o.en) != null && str(o.tr) != null ? { en: o.en as string, tr: o.tr as string } : null
}
// An S2-k field: absent (older server) → null; present → the contract, or undefined (= malformed).
function added<T>(v: unknown, parse: (x: unknown) => T | null): T | null | undefined {
  if (v === undefined) return null
  return parse(v) ?? undefined
}
export const parseForgePreview: Parse<ForgePreview> = (body) => {
  const b = obj(body)
  const s = obj(b?.step)
  const type = oneOf(s?.type, ['level', 'transform', 'max'] as const)
  const from = parseLevel(s?.from)
  const to = parseLevel(s?.to)
  const index = numOrNull(s?.index)
  const cost = parseCost(b?.cost)
  const chanceBps = num(b?.chanceBps)
  const blocker = strOrNull(b?.blocker)
  const bt = obj(b?.blockerText)
  const blockerText = b?.blockerText === null ? null : bt && str(bt.en) != null && str(bt.tr) != null ? { en: bt.en as string, tr: bt.tr as string } : undefined
  const masterOk = bool(b?.masterOk)
  const material = added(b?.material, parseMaterial)
  const copies = added(b?.copies, (x) => list(x, parseCopy))
  const balances = added(b?.balances, parseCost)
  const failNote = added(b?.failNote, bilingual)
  if (!type || from === undefined || to === undefined || index === undefined || !cost || chanceBps == null) return null
  if (blocker === undefined || blockerText === undefined || masterOk == null) return null
  if (material === undefined || copies === undefined || balances === undefined || failNote === undefined) return null
  return { step: { type, from, to, index }, cost, chanceBps, blocker, blockerText, masterOk, material, copies, balances, failNote }
}
// `material`: 'copy' = a Copy Scroll; otherwise the id of the identical keyboard to spend (S2-k).
export function forgePreviewPath(keyboardId: string, boost: boolean, material: 'copy' | string): string {
  const q = material === 'copy' ? 'copy=1' : `copy=0&material=${encodeURIComponent(material)}`
  return `/sk/forge/preview/${encodeURIComponent(keyboardId)}?boost=${boost ? 1 : 0}&${q}`
}
export function fetchForgePreview(keyboardId: string, boost: boolean, material: 'copy' | string = 'copy', signal?: AbortSignal): Promise<ApiResult<ForgePreview>> {
  return apiGet(forgePreviewPath(keyboardId, boost, material), parseForgePreview, { auth: true, signal })
}

// GET /sk/forge/log?limit → [DefterDTO] newest first (more behind the X-Next-Cursor header; the screen shows the first page)
export type ForgeLogEntry = {
  id: string
  keyboardId: string
  kind: 'KEYBOARD' | 'MASTER'
  fromTier: Tier
  fromPlus: number
  toTier: Tier
  toPlus: number
  boost: boolean
  cost: ForgeCost
  chanceBps: number
  success: boolean
  createdAt: string
  roll: DiceRoll
  // S2-k: the identical keyboard spent as material (null = a Copy Scroll, or an older server).
  materialKeyboardId: string | null
}
export const parseForgeLogEntry = (v: unknown): ForgeLogEntry | null => {
  const e = obj(v)
  const id = str(e?.id)
  const keyboardId = str(e?.keyboardId)
  const kind = oneOf(e?.kind, ['KEYBOARD', 'MASTER'] as const)
  const fromTier = oneOf(e?.fromTier, TIER_IDS)
  const toTier = oneOf(e?.toTier, TIER_IDS)
  const fromPlus = num(e?.fromPlus)
  const toPlus = num(e?.toPlus)
  const boost = bool(e?.boost)
  const cost = parseCost(e?.cost)
  const chanceBps = num(e?.chanceBps)
  const success = bool(e?.success)
  const createdAt = str(e?.createdAt)
  const roll = parseRoll(e?.roll)
  const materialKeyboardId = e?.materialKeyboardId === undefined ? null : strOrNull(e.materialKeyboardId)
  if (materialKeyboardId === undefined) return null
  if (!id || !keyboardId || !kind || !fromTier || !toTier || fromPlus == null || toPlus == null || boost == null) return null
  if (!cost || chanceBps == null || success == null || !createdAt || !roll) return null
  return { id, keyboardId, kind, fromTier, fromPlus, toTier, toPlus, boost, cost, chanceBps, success, createdAt, roll, materialKeyboardId }
}
export const parseForgeLog: Parse<ForgeLogEntry[]> = (body) => list(body, parseForgeLogEntry)
export const fetchForgeLog = (limit = 20, signal?: AbortSignal) => apiGet(`/sk/forge/log?limit=${limit}`, parseForgeLog, { auth: true, signal })

// POST /sk/forge/strike { strikeId, keyboardId, boost, copy, materialId? } → 201 new · 200 the same strikeId's first
// answer (VurusDTO). 402 NO_GOLD / NO_FUNDS · 409 a blocker code (S2-k: NO_KEYS · MATERIAL_REQUIRED ·
// MATERIAL_NOT_IDENTICAL · MATERIAL_IN_USE), STRIKE_ID_REUSED (same id, another body), ACCOUNT_REQUIRED.
// On failure the item never burns; the material and the costs are spent (the server's failNote).
export type ForgeStrike = { success: boolean; roll: DiceRoll; item: SkKeyboard; log: ForgeLogEntry; seed: { hash: string; rotated: boolean } }
export const parseForgeStrike: Parse<ForgeStrike> = (body) => {
  const b = obj(body)
  const success = bool(b?.success)
  const roll = parseRoll(b?.roll)
  const item = parseKeyboard(b?.item)
  const log = parseForgeLogEntry(b?.log)
  const s = obj(b?.seed)
  const hash = str(s?.hash)
  const rotated = bool(s?.rotated)
  return success != null && roll && item && log && hash && rotated != null ? { success, roll, item, log, seed: { hash, rotated } } : null
}
export type ForgeStrikeInput = { strikeId: string; keyboardId: string; boost: boolean; copy: boolean; materialId?: string | null }
export const postForgeStrike = (input: ForgeStrikeInput) => apiPost('/sk/forge/strike', input, parseForgeStrike, { auth: true })

// GET /sk/forge/seeds → { revealed[], active } (revealed seeds carry their secret; `active` is always there)
export type ForgeSeeds = { revealed: RevealedSeed[]; active: SeedCommitment }
export const parseForgeSeeds: Parse<ForgeSeeds> = (body) => {
  const b = obj(body)
  const revealed = list(b?.revealed, parseRevealed)
  const active = parseCommitment(b?.active)
  return revealed && active ? { revealed, active } : null
}
export const fetchForgeSeeds = (signal?: AbortSignal) => apiGet('/sk/forge/seeds', parseForgeSeeds, { auth: true, signal })

// POST /sk/forge/client-seed { clientSeed: 8–64 hex } → { clientSeed, seed, revealed|null } (the open seed is revealed)
export const CLIENT_SEED_PATTERN = /^[0-9a-f]{8,64}$/
export type ClientSeedChange = { clientSeed: string; seed: SeedCommitment; revealed: RevealedSeed | null }
export const parseClientSeedChange: Parse<ClientSeedChange> = (body) => {
  const b = obj(body)
  const clientSeed = str(b?.clientSeed)
  const seed = parseCommitment(b?.seed)
  const revealed = b?.revealed === null ? null : parseRevealed(b?.revealed)
  return clientSeed != null && seed && (b?.revealed === null || revealed) ? { clientSeed, seed, revealed } : null
}
export const postClientSeed = (clientSeed: string) => apiPost('/sk/forge/client-seed', { clientSeed }, parseClientSeedChange, { auth: true })

// ── packs · features/sk-paket (S2-c) ───────────────────────────────────────
// Behind SK_PACKS_ENABLED (404 while off). Opening needs a linked account (409 ACCOUNT_REQUIRED).
// Prices are in the server's units: gold whole, H2O in centi. The web opens with gold or H2O; KEYS-priced opening is
// not drawn here (M2 D8; the price objects' `keys` is left unread). An opening made in KEYS on another device still
// reads (`OpeningCurrency`): the record is the player's, whatever paid for it.
export type PackCurrency = 'gold' | 'h2o'
export const PACK_CURRENCIES: readonly PackCurrency[] = ['gold', 'h2o']
export type OpeningCurrency = PackCurrency | 'keys'
const OPENING_CURRENCIES: readonly OpeningCurrency[] = ['gold', 'h2o', 'keys']
export const isPackCurrency = (c: OpeningCurrency): c is PackCurrency => c !== 'keys'
type ByCurrency = Record<PackCurrency, number>
const parseByCurrency = (v: unknown): ByCurrency | null => {
  const c = obj(v)
  const gold = num(c?.gold)
  const h2o = num(c?.h2o)
  return gold != null && h2o != null ? { gold, h2o } : null
}

// GET /sk/packs → [PaketDTO] · paket.rules.ts paketKatalogu
export type PackOdds = { id: string; label: string; weightBps: number; rarity: Rarity }
// S2-k `gift`: the one free Cosmetic Pack per connected wallet (prototype `openPack({gift})`): `available` while
// unopened and connected; worth `valueGold`, sold back for `buyback` gold. null on the Scroll Pack (and from an
// older server).
export type PackGift = { available: boolean; valueGold: number; buyback: number }
// The line under a pack's name is the Server catalog key `paket:blurb.<id>` (EN = PACKS, TR approved; Server Blok 101):
// the DTO's English `blurb` is read only to check the answer is a pack, never kept, so no screen can draw it in TR.
export type PackCatalogEntry = { id: 'scroll' | 'cosmetic'; name: string; price: ByCurrency; chainFee: ByCurrency; buyback: ByCurrency; odds: PackOdds[]; gift: PackGift | null }
const parseGift = (v: unknown): PackGift | null => {
  const g = obj(v)
  const available = bool(g?.available)
  const valueGold = num(g?.valueGold)
  const buyback = num(g?.buyback)
  return available != null && valueGold != null && buyback != null ? { available, valueGold, buyback } : null
}
const parseOdds = (v: unknown): PackOdds | null => {
  const o = obj(v)
  const id = str(o?.id)
  const label = str(o?.label)
  const weightBps = num(o?.weightBps)
  const rarity = oneOf(o?.rarity, RARITIES)
  return id && label != null && weightBps != null && rarity ? { id, label, weightBps, rarity } : null
}
const parsePack = (v: unknown): PackCatalogEntry | null => {
  const p = obj(v)
  const id = oneOf(p?.id, ['scroll', 'cosmetic'] as const)
  const name = str(p?.name)
  const blurb = str(p?.blurb)
  const price = parseByCurrency(p?.price)
  const chainFee = parseByCurrency(p?.chainFee)
  const buyback = parseByCurrency(p?.buyback)
  const odds = list(p?.odds, parseOdds)
  const gift = p?.gift === undefined || p?.gift === null ? null : (parseGift(p.gift) ?? undefined)
  if (gift === undefined) return null
  return id && name != null && blurb != null && price && chainFee && buyback && odds ? { id, name, price, chainFee, buyback, odds, gift } : null
}
export const parsePacks: Parse<PackCatalogEntry[]> = (body) => list(body, parsePack)
export const fetchPacks = (signal?: AbortSignal) => apiGet('/sk/packs', parsePacks, { auth: true, signal })

// An opening · paket.service.ts PaketAcilisiDTO (reward: paket.rules.ts PaketOdulu)
export type PackReward =
  | { type: 'scrolls'; copy: number; boost: number }
  | { type: 'cosmetic'; cosmeticId: string; name: string; kind: CosmeticKind; rarity: Rarity; serial: number; season: number }
export type PackOpening = {
  id: string
  packId: 'scroll' | 'cosmetic'
  // A gift opening says `gold` (prototype `currency: gift ? 'gold' : currency`); KEYS amounts are key units.
  currency: OpeningCurrency
  gift: boolean
  price: number
  chainFee: number
  rarity: Rarity
  reward: PackReward
  roll: DiceRoll
  cosmeticRoll: DiceRoll | null
  // The real end of the sell-back window: 60 s after opening, or the next opening, whichever comes first.
  buybackUntil: string
  buybackAmount: number
  soldBackAt: string | null
  createdAt: string
}
const parseReward = (v: unknown): PackReward | null => {
  const r = obj(v)
  if (r?.type === 'scrolls') {
    const copy = num(r.copy)
    const boost = num(r.boost)
    return copy != null && boost != null ? { type: 'scrolls', copy, boost } : null
  }
  if (r?.type === 'cosmetic') {
    const cosmeticId = str(r.cosmeticId)
    const name = str(r.name)
    const kind = oneOf(r.kind, COSMETIC_KINDS)
    const rarity = oneOf(r.rarity, RARITIES)
    const serial = num(r.serial)
    const season = num(r.season)
    return cosmeticId && name != null && kind && rarity && serial != null && season != null ? { type: 'cosmetic', cosmeticId, name, kind, rarity, serial, season } : null
  }
  return null
}
export const parsePackOpening = (v: unknown): PackOpening | null => {
  const o = obj(v)
  const id = str(o?.id)
  const packId = oneOf(o?.packId, ['scroll', 'cosmetic'] as const)
  const currency = oneOf(o?.currency, OPENING_CURRENCIES)
  const gift = o?.gift === undefined ? false : bool(o.gift)
  const price = num(o?.price)
  const chainFee = num(o?.chainFee)
  const rarity = oneOf(o?.rarity, RARITIES)
  const reward = parseReward(o?.reward)
  const roll = parseRoll(o?.roll)
  const cosmeticRoll = o?.cosmeticRoll === null ? null : parseRoll(o?.cosmeticRoll)
  const buybackUntil = str(o?.buybackUntil)
  const buybackAmount = num(o?.buybackAmount)
  const soldBackAt = strOrNull(o?.soldBackAt)
  const createdAt = str(o?.createdAt)
  if (!id || !packId || !currency || gift == null || price == null || chainFee == null || !rarity || !reward || !roll) return null
  if ((o?.cosmeticRoll !== null && !cosmeticRoll) || !buybackUntil || buybackAmount == null || soldBackAt === undefined || !createdAt) return null
  return { id, packId, currency, gift, price, chainFee, rarity, reward, roll, cosmeticRoll, buybackUntil, buybackAmount, soldBackAt, createdAt }
}

// GET /sk/packs/openings → [opening] newest first, 20 a page
export const parsePackOpenings: Parse<PackOpening[]> = (body) => list(body, parsePackOpening)
export const fetchPackOpenings = (signal?: AbortSignal) => apiGet('/sk/packs/openings', parsePackOpenings, { auth: true, signal })

// POST /sk/packs/open { openingId, packId, currency } | { openingId, packId: 'cosmetic', gift: true } → 201 new · 200 the
// same openingId's answer: { opening, balances }. 409 INSUFFICIENT_GOLD / INSUFFICIENT_H2O / INSUFFICIENT_KEYS /
// GIFT_PACK_USED (the one gift is already open) / ACCOUNT_REQUIRED · 400 GIFT_PACK_COSMETIC_ONLY.
export type PackOpen = { opening: PackOpening; balances: SkBalances }
export const parsePackOpen: Parse<PackOpen> = (body) => {
  const b = obj(body)
  const opening = parsePackOpening(b?.opening)
  const balances = parseBalances(b?.balances)
  return opening && balances ? { opening, balances } : null
}
export type PackOpenInput = { openingId: string; packId: 'scroll' | 'cosmetic'; currency: PackCurrency } | { openingId: string; packId: 'cosmetic'; gift: true }
export const postPackOpen = (input: PackOpenInput) => apiPost('/sk/packs/open', input, parsePackOpen, { auth: true })

// POST /sk/packs/:openingId/sell-back → { refund, currency, balances } · 409 BUYBACK_CLOSED · 404 OPENING_NOT_FOUND
export type PackSellBack = { refund: number; currency: OpeningCurrency; balances: SkBalances }
export const parsePackSellBack: Parse<PackSellBack> = (body) => {
  const b = obj(body)
  const refund = num(b?.refund)
  const currency = oneOf(b?.currency, OPENING_CURRENCIES)
  const balances = parseBalances(b?.balances)
  return refund != null && currency && balances ? { refund, currency, balances } : null
}
export const postPackSellBack = (openingId: string) =>
  apiPost(`/sk/packs/${encodeURIComponent(openingId)}/sell-back`, {}, parsePackSellBack, { auth: true })

// ── the cosmetics shelf · CH GET /users/:uid/items (S2-k `sk` view on SK rows) ─────────────────────────────────
// The player's own items list (requireSelfOrAdmin), filtered to SK_COSMETIC by the server's own query syntax
// (`item.itemCode==SK_COSMETIC`). Since S2-k every SK row carries `sk`: for a cosmetic its catalogue id, real name,
// rarity, kind and serial (`level` is the serial, never a tier). A row without `sk`, or whose variant is not in the
// catalogue (cosmeticId null), is drawn by name only — no made-up rarity or kind. `{ data, cursor, limit }`.
export type SkCosmetic = { userItemId: string; cosmeticId: string | null; name: string; rarity: Rarity | null; kind: CosmeticKind | null; serial: number; quantity: number }
export const parseCosmeticRow = (v: unknown): SkCosmetic | null => {
  const r = obj(v)
  const userItemId = str(r?.id)
  const quantity = num(r?.quantity)
  if (!userItemId || quantity == null || r?.itemCode !== 'SK_COSMETIC') return null
  const sk = obj(r.sk)
  if (!sk || sk.kind !== 'COSMETIC') return null
  const cosmeticId = strOrNull(sk.cosmeticId)
  const name = str(sk.name)
  const rarity = sk.rarity === null ? null : oneOf(sk.rarity, RARITIES)
  const kind = sk.cosmeticKind === null ? null : oneOf(sk.cosmeticKind, COSMETIC_KINDS)
  const serial = num(sk.serial)
  if (cosmeticId === undefined || name == null || serial == null || (sk.rarity !== null && !rarity) || (sk.cosmeticKind !== null && !kind)) return null
  return { userItemId, cosmeticId, name, rarity, kind, serial, quantity }
}
export type CosmeticShelf = { items: SkCosmetic[]; more: boolean }
export const parseCosmeticShelf: Parse<CosmeticShelf> = (body) => {
  const b = obj(body)
  const items = list(b?.data, parseCosmeticRow)
  const cursor = b?.cursor === undefined ? null : str(b.cursor)
  if (!items || (b?.cursor !== undefined && cursor == null)) return null
  return { items, more: cursor != null && items.length >= COSMETIC_PAGE }
}
export const COSMETIC_PAGE = 100
export const cosmeticShelfPath = (uid: string) => `/users/${encodeURIComponent(uid)}/items?query=${encodeURIComponent('item.itemCode==SK_COSMETIC')}&limit=${COSMETIC_PAGE}`
export const fetchCosmeticShelf = (uid: string, signal?: AbortSignal) => apiGet(cosmeticShelfPath(uid), parseCosmeticShelf, { auth: true, signal })

// ── server units → screen numbers ───────────────────────────────────────────
export const H2O_UNIT_SCALE = 100
export const centsToUsd = (cents: number) => cents / 100
export const centiToH2o = (centi: number) => centi / H2O_UNIT_SCALE
export const packAmount = (amount: number, currency: PackCurrency) => (currency === 'h2o' ? centiToH2o(amount) : amount)

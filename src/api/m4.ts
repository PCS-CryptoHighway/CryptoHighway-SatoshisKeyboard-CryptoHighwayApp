import { apiRequest, inData, type Parse } from './client'
import { parseRoll, type DiceRoll } from './ekonomi'
import { TIERS, type Tier } from '@ch/sk-core/rules/keyboard'

// The M4 games on the game server (Server `origin/sk` 24b2d3c7): LFK (LASER runs, LSA focus sessions, LFK items),
// SK Merge Fall, the arena (duel queue, duels, royales) and BTC Fall v2. Types follow the server's own return
// statements (file and function beside each); a parser keeps only what the contract promises and answers null for
// anything else, so a changed server shows up as 'malformed', never as a made-up value. Every call needs a player.
// Envelopes differ by module and are the server's: `/sk/lfk/*` and `/photon/mergefall/v2/*` answer `{ data }`,
// `/sk/merge-fall/*`, `/sk/arena/*` and `/sk/terminal/*` answer bare.

// ── shape helpers ───────────────────────────────────────────────────────────

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
// A field the server may leave null: undefined = not the contract.
const orNull = <T>(v: unknown, read: (x: unknown) => T | null): T | null | undefined => (v === null ? null : (read(v) ?? undefined))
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
const nums = (v: unknown): number[] | null => list(v, num)

const auth = { auth: true } as const
const post = <T>(path: string, body: unknown, parse: Parse<T>) => apiRequest(path, parse, { ...auth, method: 'POST', body })
const get = <T>(path: string, parse: Parse<T>, signal?: AbortSignal) => apiRequest(path, parse, { ...auth, method: 'GET', signal })
const id = (s: string) => encodeURIComponent(s)

// One client key per press: a network retry of the same press never opens a second session or position.
export function clientKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `web-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

// ── shared rows ─────────────────────────────────────────────────────────────

export type M4Rarity = 'common' | 'rare' | 'epic' | 'relic'
const RARITIES: readonly string[] = ['common', 'rare', 'epic', 'relic']
const rarity = (v: unknown): M4Rarity | null => (typeof v === 'string' && RARITIES.includes(v) ? (v as M4Rarity) : null)

// sk-arena/lfa.rules.ts LfaDrop: one drop roll, 'none' included.
export type M4Drop =
  | { kind: 'none'; chance: number }
  | { kind: 'gold'; gold: number; chance: number }
  | { kind: 'item'; chance: number; baseId: string; rarity: M4Rarity }
export const parseDrop = (v: unknown): M4Drop | null => {
  const d = obj(v)
  const chance = num(d?.chance)
  if (!d || chance == null) return null
  if (d.kind === 'none') return { kind: 'none', chance }
  if (d.kind === 'gold') {
    const gold = num(d.gold)
    return gold == null ? null : { kind: 'gold', gold, chance }
  }
  if (d.kind === 'item') {
    const baseId = str(d.baseId)
    const r = rarity(d.rarity)
    return baseId && r ? { kind: 'item', chance, baseId, rarity: r } : null
  }
  return null
}

// sk-arena/board.reader.ts: real finished runs only, no bots; nobody played = rows [], total 0. tier/plus: the player's
// equipped keyboard (Server-3 `kurulaKademe`; `/sk/lfk/me` shows a keyboardless player as Standard +0); null = the
// server does not say (no keyboard, an ended trial, or an older server) — not drawn, never guessed.
const TIER_IDS: readonly Tier[] = TIERS.map((t) => t.id)
export type M4BoardRow = { rank: number; userId: string; handle: string; you: boolean; value: number; count: number; tier: Tier | null; plus: number | null }
export type M4Board = { rows: M4BoardRow[]; you: M4BoardRow | null; total: number }
const boardRow =
  (valueKey: string, countKey: string) =>
  (v: unknown): M4BoardRow | null => {
    const r = obj(v)
    const rank = num(r?.rank)
    const userId = str(r?.userId)
    const handle = str(r?.handle)
    const you = bool(r?.you)
    const value = num(r?.[valueKey])
    const count = num(r?.[countKey])
    const tier = r?.tier == null ? null : (TIER_IDS.find((x) => x === r.tier) ?? undefined)
    const plus = r?.plus == null ? null : (num(r.plus) ?? undefined)
    if (tier === undefined || plus === undefined || (tier == null) !== (plus == null)) return null
    return rank != null && userId != null && handle != null && you != null && value != null && count != null ? { rank, userId, handle, you, value, count, tier, plus } : null
  }
function parseBoard(b: Obj | null, valueKey: string, countKey: string): M4Board | null {
  const row = boardRow(valueKey, countKey)
  const rows = list(b?.rows, row)
  const you = b ? orNull(b.you, row) : undefined
  const total = num(b?.total)
  return rows && you !== undefined && total != null ? { rows, you, total } : null
}

// ── LFK (/sk/lfk/*, { data }) · sk-lfk/lfk.service.ts ─────────────────────────

// esyaDto → LfkEsya
export type LfkItem = {
  id: string
  baseId: string
  name: string
  mode: 'reflex' | 'focus' | 'both'
  rarity: M4Rarity
  plus: number
  roll: number
  affix: string
  affixRoll: number
  passive: { label: string; unit: string; value: number }
  secondary: { label: string; unit: string; value: number }
  active: { id: string; name: string; durationMs: number }
  equipped: boolean
  // S5-a′ (Server-3): "No. 1001…" (null on an item born before it), the season it dropped in, reforges made.
  // An older server sends none of the three: null.
  serial: number | null
  season: number | null
  reforges: number | null
}
const stat = (v: unknown) => {
  const s = obj(v)
  const label = str(s?.label)
  const unit = str(s?.unit)
  const value = num(s?.value)
  return label != null && unit != null && value != null ? { label, unit, value } : null
}
export const parseLfkItem = (v: unknown): LfkItem | null => {
  const e = obj(v)
  if (!e) return null
  const a = obj(e.active)
  const active = a && str(a.id) && str(a.name) && num(a.durationMs) != null ? { id: a.id as string, name: a.name as string, durationMs: a.durationMs as number } : null
  const mode = e.mode === 'reflex' || e.mode === 'focus' || e.mode === 'both' ? e.mode : null
  const item = {
    id: str(e.id),
    baseId: str(e.baseId),
    name: str(e.name),
    mode,
    rarity: rarity(e.rarity),
    plus: num(e.plus),
    roll: num(e.roll),
    affix: str(e.affix),
    affixRoll: num(e.affixRoll),
    passive: stat(e.passive),
    secondary: stat(e.secondary),
    active,
    equipped: bool(e.equipped),
  }
  if (!Object.values(item).every((x) => x != null)) return null
  const serial = e.serial === undefined ? null : orNull(e.serial, num)
  const season = e.season === undefined ? null : num(e.season)
  const reforges = e.reforges === undefined ? null : num(e.reforges)
  if (serial === undefined || (e.season !== undefined && season == null) || (e.reforges !== undefined && reforges == null)) return null
  return { ...(item as Omit<LfkItem, 'serial' | 'season' | 'reforges'>), serial, season, reforges }
}

// laserBasla → LaserBaslangic. `targetSeed` = seedHash(`${seed}:${runId}`); the client draws targetCode(targetSeed, i, lit).
export type LaserStart = { runId: string; seed: string; targetSeed: number; loadout: LfkItem[]; startedAt: string; expiresAt: string; resumed: boolean }
export const parseLaserStart: Parse<LaserStart> = inData((data) => {
  const d = obj(data)
  const s = {
    runId: str(d?.runId),
    seed: str(d?.seed),
    targetSeed: num(d?.targetSeed),
    loadout: list(d?.loadout, parseLfkItem),
    startedAt: str(d?.startedAt),
    expiresAt: str(d?.expiresAt),
    resumed: bool(d?.resumed),
  }
  return Object.values(s).every((x) => x != null) ? (s as LaserStart) : null
})

// The hit ledger (laser-replay.rules.ts LaserLedger): times are ms from the run's start.
export type LaserLedger = { hits: { i: number; tMs: number }[]; misses: number[]; powers: { itemId: string; tMs: number }[]; endedMs: number }

// laserBitir → LaserSonucu: every number is the server's replay.
export type LaserResult = {
  runId: string
  points: number
  quality: number
  grade: string
  gold: number
  runGold: number
  pouchGold: number
  hits: number
  misses: number
  wrong: number
  maxCombo: number
  avgReactionRatio: number
  drops: M4Drop[]
  items: LfkItem[]
  finishedAt: string
}
export const parseLaserResult: Parse<LaserResult> = inData((data) => {
  const d = obj(data)
  if (!d || d.status !== 'DONE') return null
  const r = {
    runId: str(d.runId),
    points: num(d.points),
    quality: num(d.quality),
    grade: str(d.grade),
    gold: num(d.gold),
    runGold: num(d.runGold),
    pouchGold: num(d.pouchGold),
    hits: num(d.hits),
    misses: num(d.misses),
    wrong: num(d.wrong),
    maxCombo: num(d.maxCombo),
    avgReactionRatio: num(d.avgReactionRatio),
    drops: list(d.drops, parseDrop),
    items: list(d.items, parseLfkItem),
    finishedAt: str(d.finishedAt),
  }
  return Object.values(r).every((x) => x != null) ? (r as LaserResult) : null
})

// odakDto → OdakSeansi. bankrollP1x = the session's cash (open positions' margin excluded), P1X (1 P1X = 1 cent).
export type FocusResultDto = {
  points: number
  grade: string
  gold: number
  equityEndP1x: number
  pnlPct: number
  trades: number
  wins: number
  maxCombo: number
  drops: M4Drop[]
  items: LfkItem[]
  voidReason: string | null
}
export type FocusSessionDto = {
  sessionId: string
  status: 'OPEN' | 'DONE' | 'VOID'
  market: string
  durationS: number
  startedAt: string
  endsAt: string
  remainingMs: number
  bankrollP1x: number
  stakeP1x: number
  batteryGold: number
  loadout: LfkItem[]
  powers: { itemId: string; at: number }[]
  result: FocusResultDto | null
  // S5-a′: the leverage frozen into the session and the keyboard it came from (null = the default slot). An older
  // server: null.
  leverage: number | null
  keyboardId: string | null
  // sk-lfk-uclar: the session's open position (the terminal's PositionDTO, `matchId` = the session) or null. An older
  // server sends no field: undefined, and the screen keeps the position it opened itself.
  position?: MatchPosition | null
}
const focusResult = (v: unknown): FocusResultDto | null => {
  const r = obj(v)
  if (!r) return null
  const voidReason = orNull(r.voidReason, str)
  const out = {
    points: num(r.points),
    grade: str(r.grade),
    gold: num(r.gold),
    equityEndP1x: num(r.equityEndP1x),
    pnlPct: num(r.pnlPct),
    trades: num(r.trades),
    wins: num(r.wins),
    maxCombo: num(r.maxCombo),
    drops: list(r.drops, parseDrop),
    items: list(r.items, parseLfkItem),
  }
  return voidReason !== undefined && Object.values(out).every((x) => x != null) ? ({ ...out, voidReason } as FocusResultDto) : null
}
const power = (v: unknown) => {
  const p = obj(v)
  const itemId = str(p?.itemId)
  const at = num(p?.at)
  return itemId != null && at != null ? { itemId, at } : null
}
export const parseFocusSession = (v: unknown): FocusSessionDto | null => {
  const d = obj(v)
  if (!d) return null
  const status = d.status === 'OPEN' || d.status === 'DONE' || d.status === 'VOID' ? d.status : null
  const result = orNull(d.result, focusResult)
  const s = {
    sessionId: str(d.sessionId),
    status,
    market: str(d.market),
    durationS: num(d.durationS),
    startedAt: str(d.startedAt),
    endsAt: str(d.endsAt),
    remainingMs: num(d.remainingMs),
    bankrollP1x: num(d.bankrollP1x),
    stakeP1x: num(d.stakeP1x),
    batteryGold: num(obj(d.battery)?.gold),
    loadout: list(d.loadout, parseLfkItem),
    powers: list(d.powers, power),
  }
  if (result === undefined || !Object.values(s).every((x) => x != null)) return null
  const leverage = d.leverage === undefined ? null : num(d.leverage)
  const keyboardId = d.keyboardId === undefined ? null : orNull(d.keyboardId, str)
  if ((d.leverage !== undefined && leverage == null) || keyboardId === undefined) return null
  const out = { ...s, result, leverage, keyboardId } as FocusSessionDto
  if (d.position === undefined) return out
  const position = d.position === null ? null : parseMatchPosition(d.position)
  if (d.position !== null && !position) return null
  return { ...out, position }
}

// ben → LfkBen
export type LfkRun = {
  kind: 'laser' | 'focus'
  id: string
  status: 'DONE' | 'VOID'
  at: string
  points: number | null
  grade: string | null
  gold: number | null
  maxCombo: number | null
  market: string | null
  pnlPct: number | null
  voidReason: string | null
}
const lfkRun = (v: unknown): LfkRun | null => {
  const r = obj(v)
  if (!r) return null
  const kind = r.kind === 'laser' || r.kind === 'focus' ? r.kind : null
  const status = r.status === 'DONE' || r.status === 'VOID' ? r.status : null
  const nullable = {
    points: orNull(r.points, num),
    grade: orNull(r.grade, str),
    gold: orNull(r.gold, num),
    maxCombo: orNull(r.maxCombo, num),
    market: orNull(r.market, str),
    pnlPct: orNull(r.pnlPct, num),
    voidReason: orNull(r.voidReason, str),
  }
  const idv = str(r.id)
  const at = str(r.at)
  if (!kind || !status || idv == null || at == null || Object.values(nullable).some((x) => x === undefined)) return null
  return { kind, id: idv, status, at, ...(nullable as Omit<LfkRun, 'kind' | 'id' | 'status' | 'at'>) }
}
export type LfkMe = {
  items: LfkItem[]
  loadout: LfkItem[]
  slots: number
  runs: LfkRun[]
  openFocus: FocusSessionDto | null
  board: M4Board & { windowStart: string }
  forgeRequires: string | null
  // S5-a′: the forge is open (+ and reforge roll the M2 dice); `seed` is the next roll's commitment, shown before
  // the roll. An older server: open false, as it answered FORGE_NOT_OPEN.
  forgeOpen: boolean
  forgeSeed: { hash: string; nonceCount: number; rotateAt: number } | null
  // S5-a′ `focusKeyboard`: the next LSA session's keyboard, leverage and battery (the start card). null = older server.
  focusKeyboard: FocusKeyboard | null
}
export type FocusKeyboard = { keyboardId: string | null; tier: Tier; plus: number; serial: number | null; name: string; leverage: number; battery: { gold: number; h2o: number; networkFeeH2o: number } }
const parseFocusKeyboard = (v: unknown): FocusKeyboard | null => {
  const k = obj(v)
  const keyboardId = k ? orNull(k.keyboardId, str) : undefined
  const tier = TIER_IDS.find((x) => x === k?.tier) ?? null
  const plus = num(k?.plus)
  const serial = k ? orNull(k.serial, num) : undefined
  const name = str(k?.name)
  const leverage = num(k?.leverage)
  const b = obj(k?.battery)
  const battery = [b?.gold, b?.h2o, b?.networkFeeH2o].map(num)
  if (keyboardId === undefined || !tier || plus == null || serial === undefined || name == null || leverage == null || battery.some((x) => x == null)) return null
  const [gold, h2o, networkFeeH2o] = battery as number[]
  return { keyboardId, tier, plus, serial, name, leverage, battery: { gold, h2o, networkFeeH2o } }
}
export const parseLfkMe: Parse<LfkMe> = inData((data) => {
  const d = obj(data)
  if (!d) return null
  const b = obj(d.board)
  const board = parseBoard(b, 'score', 'runs')
  const windowStart = str(b?.windowStart)
  const openFocus = orNull(d.openFocus, parseFocusSession)
  const items = list(d.items, parseLfkItem)
  const loadout = list(d.loadout, parseLfkItem)
  const slots = num(d.slots)
  const runs = list(d.runs, lfkRun)
  const forge = obj(d.forge)
  if (!board || windowStart == null || openFocus === undefined || !items || !loadout || slots == null || !runs || !forge) return null
  const sd = obj(forge.seed)
  const forgeSeed = sd && str(sd.hash) && num(sd.nonceCount) != null && num(sd.rotateAt) != null ? { hash: sd.hash as string, nonceCount: sd.nonceCount as number, rotateAt: sd.rotateAt as number } : null
  const forgeOpen = forge.open === true
  if (forgeOpen && !forgeSeed) return null
  const focusKeyboard = d.focusKeyboard === undefined ? null : parseFocusKeyboard(d.focusKeyboard)
  if (d.focusKeyboard !== undefined && !focusKeyboard) return null
  return { items, loadout, slots, runs, openFocus, board: { ...board, windowStart }, forgeRequires: str(forge.requires), forgeOpen, forgeSeed, focusKeyboard }
})

export const fetchLfkMe = (signal?: AbortSignal) => get('/sk/lfk/me', parseLfkMe, signal)
export const postLaserStart = () => post('/sk/lfk/laser/start', {}, parseLaserStart)
export const postLaserFinish = (runId: string, ledger: LaserLedger) => post('/sk/lfk/laser/finish', { runId, ...ledger }, parseLaserResult)
export const postFocusStart = (durationS: number, market: string, key: string) =>
  post('/sk/lfk/focus/start', { durationS, market, clientKey: key }, inData(parseFocusSession))
export const fetchFocus = (sessionId: string, signal?: AbortSignal) => get(`/sk/lfk/focus/${id(sessionId)}`, inData(parseFocusSession), signal)
export const postFocusPower = (sessionId: string, itemId: string) => post(`/sk/lfk/focus/${id(sessionId)}/power`, { itemId }, inData(parseFocusSession))
export const postFocusEnd = (sessionId: string) => post(`/sk/lfk/focus/${id(sessionId)}/end`, {}, inData(parseFocusSession))
export const parseEquip: Parse<{ item: LfkItem; loadout: LfkItem[] }> = inData((data) => {
  const d = obj(data)
  const item = parseLfkItem(d?.item)
  const loadout = list(d?.loadout, parseLfkItem)
  return item && loadout ? { item, loadout } : null
})
export const postLfkEquip = (itemId: string, equipped: boolean) => post(`/sk/lfk/items/${id(itemId)}/equip`, { equipped }, parseEquip)
// S5-a′ (Server-3): + and reforge roll the M2 dice on the server (lfk.service.ts esyaDemirci → DemirciSonucu).
// POST /sk/lfk/items/:id/plus|reforge { attemptId } → 201 { data } · 200 the same attemptId's first answer ·
// 402 NO_GOLD { costGold, action } · 409 MAX_PLUS { plus, maxPlus } · 409 ATTEMPT_ID_REUSED · 400 INVALID_ATTEMPT_ID ·
// 404 ITEM_NOT_FOUND. + never burns the item; reforge always lands (two rolls pick the secondary power).
export type LfkForgeResult = {
  attemptId: string
  action: 'plus' | 'reforge'
  success: boolean
  costGold: number
  chanceBps: number | null
  rolls: DiceRoll[]
  seed: { hash: string; rotated: boolean }
  item: LfkItem
  createdAt: string
}
export const parseLfkForgeResult = (v: unknown): LfkForgeResult | null => {
  const d = obj(v)
  const attemptId = str(d?.attemptId)
  const action = d?.action === 'plus' || d?.action === 'reforge' ? d.action : null
  const success = bool(d?.success)
  const costGold = num(d?.costGold)
  const chanceBps = d ? orNull(d.chanceBps, num) : undefined
  const rolls = list(d?.rolls, parseRoll)
  const sd = obj(d?.seed)
  const item = parseLfkItem(d?.item)
  const createdAt = str(d?.createdAt)
  if (!attemptId || !action || success == null || costGold == null || chanceBps === undefined || !rolls || !sd || !str(sd.hash) || bool(sd.rotated) == null || !item || !createdAt) return null
  // + is one roll with its threshold; reforge two rolls and no threshold.
  if (action === 'plus' ? rolls.length !== 1 || chanceBps == null : rolls.length !== 2 || chanceBps != null) return null
  return { attemptId, action, success, costGold, chanceBps, rolls, seed: { hash: sd.hash as string, rotated: sd.rotated as boolean }, item, createdAt }
}
export const ATTEMPT_ID = /^[A-Za-z0-9_-]{8,64}$/
export const postLfkForge = (itemId: string, action: 'plus' | 'reforge', attemptId: string) =>
  post(`/sk/lfk/items/${id(itemId)}/${action}`, { attemptId }, inData(parseLfkForgeResult))
// GET /sk/lfk/items/:id/forge-log → { data: DemirciSonucu[] } newest first, ≤ 20; a roll whose seed is out carries it.
export const fetchLfkForgeLog = (itemId: string, signal?: AbortSignal) => get(`/sk/lfk/items/${id(itemId)}/forge-log`, inData((d) => list(d, parseLfkForgeResult)), signal)

// ── SK Merge Fall (/sk/merge-fall/*, bare) · sk-merge-fall/merge-fall.service.ts ─────────────────

// basla → MfBaslangic. volSamples: the server's BTC samples for the minute before the game (warm the fall speed).
export type MfSample = { t: number; price: number }
export type MfStart = { id: string; seed: number; startedAt: string; cols: number; rows: number; volSamples: MfSample[] }
const sample = (v: unknown): MfSample | null => {
  const s = obj(v)
  const t = num(s?.t)
  const price = num(s?.price)
  return t != null && price != null ? { t, price } : null
}
export const parseMfStart: Parse<MfStart> = (body) => {
  const b = obj(body)
  const s = { id: str(b?.id), seed: num(b?.seed), startedAt: str(b?.startedAt), cols: num(b?.cols), rows: num(b?.rows), volSamples: list(b?.volSamples, sample) }
  return Object.values(s).every((x) => x != null) ? (s as MfStart) : null
}

// bitir → MfSonuc. VOID: score and the rest null, gold 0.
export type MfMove = { i: number; col: number }
export type MfResult = {
  id: string
  status: 'DONE' | 'VOID'
  voidReason: string | null
  score: number | null
  merges: number | null
  chainMax: number | null
  tierMax: number | null
  pals: number | null
  keycaps: number
  gold: number
  drops: { index: number; tier: number; rarity: M4Rarity }[]
  dropsGrant: 'PENDING_M2' | null
}
const mfDrop = (v: unknown) => {
  const d = obj(v)
  const index = num(d?.index)
  const tier = num(d?.tier)
  const r = rarity(d?.rarity)
  return index != null && tier != null && r ? { index, tier, rarity: r } : null
}
export const parseMfResult: Parse<MfResult> = (body) => {
  const b = obj(body)
  if (!b) return null
  const status = b.status === 'DONE' || b.status === 'VOID' ? b.status : null
  const nullable = {
    voidReason: orNull(b.voidReason, str),
    score: orNull(b.score, num),
    merges: orNull(b.merges, num),
    chainMax: orNull(b.chainMax, num),
    tierMax: orNull(b.tierMax, num),
    pals: orNull(b.pals, num),
  }
  const dropsGrant = b.dropsGrant === null ? null : b.dropsGrant === 'PENDING_M2' ? 'PENDING_M2' : undefined
  const idv = str(b.id)
  const keycaps = num(b.keycaps)
  const gold = num(b.gold)
  const drops = list(b.drops, mfDrop)
  if (!status || idv == null || keycaps == null || gold == null || !drops || dropsGrant === undefined || Object.values(nullable).some((x) => x === undefined)) return null
  return { id: idv, status, keycaps, gold, drops, dropsGrant, ...(nullable as Pick<MfResult, 'voidReason' | 'score' | 'merges' | 'chainMax' | 'tierMax' | 'pals'>) }
}

// oyunlarim → { games: MfOyunOzeti[] }
export type MfGame = { id: string; status: 'OPEN' | 'DONE' | 'VOID'; startedAt: string; score: number | null; tierMax: number | null; gold: number | null; dropTier: number | null; voidReason: string | null }
const mfGame = (v: unknown): MfGame | null => {
  const g = obj(v)
  if (!g) return null
  const status = g.status === 'OPEN' || g.status === 'DONE' || g.status === 'VOID' ? g.status : null
  const nullable = { score: orNull(g.score, num), tierMax: orNull(g.tierMax, num), gold: orNull(g.gold, num), dropTier: orNull(g.dropTier, num), voidReason: orNull(g.voidReason, str) }
  const idv = str(g.id)
  const startedAt = str(g.startedAt)
  if (!status || idv == null || startedAt == null || Object.values(nullable).some((x) => x === undefined)) return null
  return { id: idv, status, startedAt, ...(nullable as Pick<MfGame, 'score' | 'tierMax' | 'gold' | 'dropTier' | 'voidReason'>) }
}
export const parseMfGames: Parse<MfGame[]> = (body) => list(obj(body)?.games, mfGame)
// kurul → Board<MergeFallBoardRow> & { dayStart }
export const parseMfBoard: Parse<M4Board> = (body) => {
  const b = obj(body)
  return str(b?.dayStart) != null ? parseBoard(b, 'score', 'games') : null
}

export const postMfStart = () => post('/sk/merge-fall/start', {}, parseMfStart)
export const postMfFinish = (gameId: string, moves: MfMove[]) => post(`/sk/merge-fall/${id(gameId)}/finish`, { moves }, parseMfResult)
export const fetchMfGames = (signal?: AbortSignal) => get('/sk/merge-fall/games?limit=20', parseMfGames, signal)
export const fetchMfBoard = (signal?: AbortSignal) => get('/sk/merge-fall/board', parseMfBoard, signal)

// ── Arena (/sk/arena/*, bare) · sk-arena/{arena.controller,queue,duel,royale}.ts ───────────────────

// rating.ts dereceDto
export type ArenaRating = { elo: number; league: { id: string; name: string; from: number }; wins: number; losses: number; draws: number }
const rating = (v: unknown): ArenaRating | null => {
  const r = obj(v)
  const l = obj(r?.league)
  const out = { elo: num(r?.elo), wins: num(r?.wins), losses: num(r?.losses), draws: num(r?.draws) }
  const league = { id: str(l?.id), name: str(l?.name), from: num(l?.from) }
  return Object.values(out).every((x) => x != null) && Object.values(league).every((x) => x != null) ? ({ ...out, league } as ArenaRating) : null
}

// queue.ts kuyrukDurumu: out of the queue only the market; in it, the real wait, the real window, the real count.
export type ArenaQueue =
  | { inQueue: false; market: string }
  | { inQueue: true; market: string; durationS: number; elo: number; waitedSeconds: number; windowElo: number; expiresAt: string; queued: number }
export const parseArenaQueue: Parse<ArenaQueue> = (body) => {
  const q = obj(body)
  const market = str(q?.market)
  if (!q || market == null) return null
  if (q.inQueue === false) return { inQueue: false, market }
  if (q.inQueue !== true) return null
  const s = { durationS: num(q.durationS), elo: num(q.elo), waitedSeconds: num(q.waitedSeconds), windowElo: num(q.windowElo), expiresAt: str(q.expiresAt), queued: num(q.queued) }
  return Object.values(s).every((x) => x != null) ? ({ inQueue: true, market, ...s } as ArenaQueue) : null
}

// duel.ts sonucDto
export type DuelOutcome = { outcome: 'win' | 'loss' | 'draw'; forfeit: boolean; forfeitedByYou: boolean; eloDelta: number; gold: number; points: number }
const duelOutcome = (v: unknown): DuelOutcome | null => {
  const r = obj(v)
  const outcome = r?.outcome === 'win' || r?.outcome === 'loss' || r?.outcome === 'draw' ? r.outcome : null
  const s = { forfeit: bool(r?.forfeit), forfeitedByYou: bool(r?.forfeitedByYou), eloDelta: num(r?.eloDelta), gold: num(r?.gold), points: num(r?.points) }
  return outcome && Object.values(s).every((x) => x != null) ? ({ outcome, ...s } as DuelOutcome) : null
}

// terminal.service.ts pozisyonDto (SK_1): the fields a match screen draws.
export type MatchPosition = { id: string; marketId: string; side: 'long' | 'short'; leverage: number; marginUsd: number; sizeUsd: number; entryPrice: number; liqPrice: number; openedAt: string }
export const parseMatchPosition = (v: unknown): MatchPosition | null => {
  const p = obj(v)
  const side = p?.side === 'long' || p?.side === 'short' ? p.side : null
  const s = { id: str(p?.id), marketId: str(p?.marketId), leverage: num(p?.leverage), marginUsd: num(p?.marginUsd), sizeUsd: num(p?.sizeUsd), entryPrice: num(p?.entryPrice), liqPrice: num(p?.liqPrice), openedAt: str(p?.openedAt) }
  return side && Object.values(s).every((x) => x != null) ? ({ side, ...s } as MatchPosition) : null
}

// duel.ts duelloDto. equityUsd/pnlPct are null while the price is missing (never made up).
export type DuelView = {
  id: string
  status: string
  market: string
  durationS: number
  bankrollUsd: number
  startedAt: string
  endsAt: string
  remainingMs: number
  live: boolean
  you: { userId: string; handle: string; elo: number; equityUsd: number | null; pnlPct: number | null; cashUsd: number; position: MatchPosition | null }
  them: { userId: string; handle: string; elo: number; equityUsd: number | null; pnlPct: number | null; hasPosition: boolean }
  result: DuelOutcome | null
  voidReason: string | null
}
const side = (v: unknown) => {
  const s = obj(v)
  const out = { userId: str(s?.userId), handle: str(s?.handle), elo: num(s?.elo) }
  const equityUsd = s ? orNull(s.equityUsd, num) : undefined
  const pnlPct = s ? orNull(s.pnlPct, num) : undefined
  return s && Object.values(out).every((x) => x != null) && equityUsd !== undefined && pnlPct !== undefined ? { ...(out as { userId: string; handle: string; elo: number }), equityUsd, pnlPct, s } : null
}
export const parseDuelView: Parse<DuelView> = (body) => {
  const d = obj(body)
  if (!d) return null
  const you = side(d.you)
  const them = side(d.them)
  const cashUsd = num(you?.s.cashUsd)
  const position = you ? orNull(you.s.position, parseMatchPosition) : undefined
  const hasPosition = bool(them?.s.hasPosition)
  const result = orNull(d.result, duelOutcome)
  const voidReason = orNull(d.voidReason, str)
  const s = {
    id: str(d.id),
    status: str(d.status),
    market: str(d.market),
    durationS: num(d.durationS),
    bankrollUsd: num(d.bankrollUsd),
    startedAt: str(d.startedAt),
    endsAt: str(d.endsAt),
    remainingMs: num(d.remainingMs),
    live: bool(d.live),
  }
  if (!you || !them || cashUsd == null || position === undefined || hasPosition == null || result === undefined || voidReason === undefined) return null
  if (!Object.values(s).every((x) => x != null)) return null
  const { s: _y, ...y } = you
  const { s: _t, ...o } = them
  return { ...(s as Omit<DuelView, 'you' | 'them' | 'result' | 'voidReason'>), you: { ...y, cashUsd, position }, them: { ...o, hasPosition }, result, voidReason }
}

// duel.ts duelloGecmisi · royale.ts royaleGecmisi
export type DuelHistory = { id: string; status: string; market: string; durationS: number; endsAt: string; youPct: number | null; themPct: number | null; result: DuelOutcome | null; voidReason: string | null }
const duelHistory = (v: unknown): DuelHistory | null => {
  const d = obj(v)
  if (!d) return null
  const nullable = { youPct: orNull(d.youPct, num), themPct: orNull(d.themPct, num), result: orNull(d.result, duelOutcome), voidReason: orNull(d.voidReason, str) }
  const s = { id: str(d.id), status: str(d.status), market: str(d.market), durationS: num(d.durationS), endsAt: str(d.endsAt) }
  if (!Object.values(s).every((x) => x != null) || Object.values(nullable).some((x) => x === undefined)) return null
  return { ...(s as Pick<DuelHistory, 'id' | 'status' | 'market' | 'durationS' | 'endsAt'>), ...(nullable as Pick<DuelHistory, 'youPct' | 'themPct' | 'result' | 'voidReason'>) }
}
export type RoyaleHistory = { id: string; status: string; market: string; slotAt: string; seatCount: number; place: number | null; gold: number | null; points: number | null; pnlPct: number | null }
const royaleHistory = (v: unknown): RoyaleHistory | null => {
  const r = obj(v)
  if (!r) return null
  const nullable = { place: orNull(r.place, num), gold: orNull(r.gold, num), points: orNull(r.points, num), pnlPct: orNull(r.pnlPct, num) }
  const s = { id: str(r.id), status: str(r.status), market: str(r.market), slotAt: str(r.slotAt), seatCount: num(r.seatCount) }
  if (!Object.values(s).every((x) => x != null) || Object.values(nullable).some((x) => x === undefined)) return null
  return { ...(s as Pick<RoyaleHistory, 'id' | 'status' | 'market' | 'slotAt' | 'seatCount'>), ...(nullable as Pick<RoyaleHistory, 'place' | 'gold' | 'points' | 'pnlPct'>) }
}

// arena.controller.ts meHandler
export type ArenaMe = { rating: ArenaRating; queue: ArenaQueue; duelId: string | null; royaleId: string | null; durations: number[]; duels: DuelHistory[]; royales: RoyaleHistory[]; serverTime: string }
export const parseArenaMe: Parse<ArenaMe> = (body) => {
  const b = obj(body)
  if (!b) return null
  const r = rating(b.rating)
  const queue = parseArenaQueue(b.queue)
  const duelId = orNull(b.duelId, str)
  const royaleId = orNull(b.royaleId, str)
  const durations = nums(b.durations)
  const h = obj(b.history)
  const duels = list(h?.duels, duelHistory)
  const royales = list(h?.royales, royaleHistory)
  const serverTime = str(b.serverTime)
  if (!r || !queue || duelId === undefined || royaleId === undefined || !durations || !duels || !royales || serverTime == null) return null
  return { rating: r, queue, duelId, royaleId, durations, duels, royales, serverTime }
}

// royale.ts royaleDurumu
export type RoyaleNext = { id: string | null; slotAt: string; lobbyOpenAt: string; startsInMs: number; market: string; live: boolean; seatCount: number; seatsMax: number; seated: boolean }
export type RoyaleStatus = { next: RoyaleNext; current: string | null; bankrollUsd: number; eliminationMs: number }
export const parseRoyaleStatus: Parse<RoyaleStatus> = (body) => {
  const b = obj(body)
  const n = obj(b?.next)
  if (!b || !n) return null
  const nid = orNull(n.id, str)
  const current = orNull(b.current, str)
  const next = { slotAt: str(n.slotAt), lobbyOpenAt: str(n.lobbyOpenAt), startsInMs: num(n.startsInMs), market: str(n.market), live: bool(n.live), seatCount: num(n.seatCount), seatsMax: num(n.seatsMax), seated: bool(n.seated) }
  const bankrollUsd = num(b.bankrollUsd)
  const eliminationMs = num(b.eliminationMs)
  if (nid === undefined || current === undefined || bankrollUsd == null || eliminationMs == null || !Object.values(next).every((x) => x != null)) return null
  return { next: { id: nid, ...(next as Omit<RoyaleNext, 'id'>) }, current, bankrollUsd, eliminationMs }
}

// royale.ts royaleGorunum
// sk-lfk-uclar (not in `sk` yet, read when sent): the seat's keyboard snapshot — tier/plus (null = the default slot),
// the leverage and battery the seat took. An older server sends none: null.
export type SeatKeyboard = { tier: Tier | null; plus: number | null; leverage: number; batteryGold: number }
const seatKeyboard = (v: unknown): SeatKeyboard | null | undefined => {
  if (v === undefined || v === null) return null
  const k = obj(v)
  const tier = k?.tier == null ? null : (TIER_IDS.find((x) => x === k.tier) ?? undefined)
  const plus = k?.plus == null ? null : (num(k.plus) ?? undefined)
  const leverage = num(k?.leverage)
  const batteryGold = num(k?.batteryGold)
  if (tier === undefined || plus === undefined || (tier == null) !== (plus == null) || leverage == null || batteryGold == null) return undefined
  return { tier, plus, leverage, batteryGold }
}
export type RoyaleSeat = { userId: string; handle: string; you: boolean; equityUsd: number | null; pnlPct: number | null; out: boolean; place: number | null; gold: number | null; points: number | null; hasPosition: boolean; keyboard: SeatKeyboard | null }
export type RoyaleView = {
  id: string
  status: string
  market: string
  slotAt: string
  startsInMs: number
  nextOutAt: string | null
  nextOutInMs: number | null
  eliminationMs: number
  bankrollUsd: number
  live: boolean
  seatCount: number
  seatsMax: number
  standing: number
  seats: RoyaleSeat[]
  you: { place: number | null; out: boolean; gold: number | null; points: number | null; cashUsd: number; position: MatchPosition | null; keyboard: SeatKeyboard | null } | null
}
const seat = (v: unknown): RoyaleSeat | null => {
  const k = obj(v)
  if (!k) return null
  const nullable = { equityUsd: orNull(k.equityUsd, num), pnlPct: orNull(k.pnlPct, num), place: orNull(k.place, num), gold: orNull(k.gold, num), points: orNull(k.points, num) }
  const s = { userId: str(k.userId), handle: str(k.handle), you: bool(k.you), out: bool(k.out), hasPosition: bool(k.hasPosition) }
  const keyboard = seatKeyboard(k.keyboard)
  if (!Object.values(s).every((x) => x != null) || Object.values(nullable).some((x) => x === undefined) || keyboard === undefined) return null
  return { ...(s as Pick<RoyaleSeat, 'userId' | 'handle' | 'you' | 'out' | 'hasPosition'>), ...(nullable as Pick<RoyaleSeat, 'equityUsd' | 'pnlPct' | 'place' | 'gold' | 'points'>), keyboard }
}
const royaleYou = (v: unknown): RoyaleView['you'] | null => {
  const y = obj(v)
  if (!y) return null
  const nullable = { place: orNull(y.place, num), gold: orNull(y.gold, num), points: orNull(y.points, num), position: orNull(y.position, parseMatchPosition) }
  const out = bool(y.out)
  const cashUsd = num(y.cashUsd)
  const keyboard = seatKeyboard(y.keyboard)
  if (out == null || cashUsd == null || Object.values(nullable).some((x) => x === undefined) || keyboard === undefined) return null
  return { out, cashUsd, keyboard, ...(nullable as Pick<NonNullable<RoyaleView['you']>, 'place' | 'gold' | 'points' | 'position'>) }
}
export const parseRoyaleView: Parse<RoyaleView> = (body) => {
  const r = obj(body)
  if (!r) return null
  const nextOutAt = orNull(r.nextOutAt, str)
  const nextOutInMs = orNull(r.nextOutInMs, num)
  const seats = list(r.seats, seat)
  const you = orNull(r.you, royaleYou)
  const s = {
    id: str(r.id),
    status: str(r.status),
    market: str(r.market),
    slotAt: str(r.slotAt),
    startsInMs: num(r.startsInMs),
    eliminationMs: num(r.eliminationMs),
    bankrollUsd: num(r.bankrollUsd),
    live: bool(r.live),
    seatCount: num(r.seatCount),
    seatsMax: num(r.seatsMax),
    standing: num(r.standing),
  }
  if (nextOutAt === undefined || nextOutInMs === undefined || !seats || you === undefined || !Object.values(s).every((x) => x != null)) return null
  return { ...(s as Omit<RoyaleView, 'nextOutAt' | 'nextOutInMs' | 'seats' | 'you'>), nextOutAt, nextOutInMs, seats, you }
}

// arena.controller.ts boardHandler → { windowStart, rows: ArenaBoardRow[], you, total }
export const parseArenaBoard: Parse<M4Board> = (body) => {
  const b = obj(body)
  return str(b?.windowStart) != null ? parseBoard(b, 'points', 'matches') : null
}

export const fetchArenaMe = (signal?: AbortSignal) => get('/sk/arena/me', parseArenaMe, signal)
export const fetchArenaQueue = (signal?: AbortSignal) => get('/sk/arena/queue', parseArenaQueue, signal)
export const postArenaQueue = (durationS: number) => post('/sk/arena/queue', { durationS }, parseArenaQueue)
export const deleteArenaQueue = () =>
  apiRequest('/sk/arena/queue', (b) => (typeof obj(b)?.removed === 'boolean' ? { removed: obj(b)!.removed as boolean } : null), { ...auth, method: 'DELETE' })
export const fetchDuel = (duelId: string, signal?: AbortSignal) => get(`/sk/arena/duel/${id(duelId)}`, parseDuelView, signal)
export const postDuelForfeit = (duelId: string) => post(`/sk/arena/duel/${id(duelId)}/forfeit`, {}, parseDuelView)
export const fetchRoyaleStatus = (signal?: AbortSignal) => get('/sk/arena/royale', parseRoyaleStatus, signal)
export const postRoyaleJoin = () => post('/sk/arena/royale/join', {}, parseRoyaleView)
export const postRoyaleLeave = () =>
  post('/sk/arena/royale/leave', {}, (b) => (typeof obj(b)?.removed === 'boolean' ? { removed: obj(b)!.removed as boolean, refunded: obj(b)!.refunded === true } : null))
export const fetchRoyale = (royaleId: string, signal?: AbortSignal) => get(`/sk/arena/royale/${id(royaleId)}`, parseRoyaleView, signal)
export const fetchArenaBoard = (signal?: AbortSignal) => get('/sk/arena/board', parseArenaBoard, signal)

// ── match positions: the terminal's own endpoints with a matchId (terminal.schema.ts acilisSchema) ────────────

// The whole match cash as margin at the Fun battery the match entry already paid (prototype duelTrade, iOS ac()).
export const postMatchOpen = (matchId: string, marketId: string, side: 'long' | 'short', marginUsd: number) =>
  post('/sk/terminal/positions', { marketId, side, margin: marginUsd, mode: 'fun', clientKey: clientKey(), matchId }, parseMatchPosition)

// terminal.service.ts kapanisDto: the close card; the payout goes back to the match cash.
export type MatchClose = { id: string; payoutUsd: number; pnlNetUsd: number; pnlPct: number; exitPrice: number; reason: string }
export const parseMatchClose: Parse<MatchClose> = (body) => {
  const b = obj(body)
  const s = { id: str(b?.id), payoutUsd: num(b?.payoutUsd), pnlNetUsd: num(b?.pnlNetUsd), pnlPct: num(b?.pnlPct), exitPrice: num(b?.exitPrice), reason: str(b?.reason) }
  return Object.values(s).every((x) => x != null) ? (s as MatchClose) : null
}
export const postMatchClose = (positionId: string) => post(`/sk/terminal/positions/${id(positionId)}/close`, { clientKey: clientKey() }, parseMatchClose)

// ── BTC Fall v2 (/photon/mergefall/v2/*, { data }) · photon/mergefall/v2.{route,service,denetim}.ts ─────────

export type BtcFallPowerId = 'TOKEN_BURN' | 'PUMP_IT' | 'P2P_SWAP' | 'DUST_SWEEP'
const POWER_IDS: readonly BtcFallPowerId[] = ['TOKEN_BURN', 'PUMP_IT', 'P2P_SWAP', 'DUST_SWEEP']
const powerStock = (v: unknown): Record<BtcFallPowerId, number> | null => {
  const s = obj(v)
  if (!s) return null
  const out = {} as Record<BtcFallPowerId, number>
  for (const p of POWER_IDS) {
    const n = num(s[p])
    if (n == null) return null
    out[p] = n
  }
  return out
}

// startBtcFall → BtcFallStartDto
export type BtcFallStart = { id: string; seed: string; startedAt: string; stock: Record<BtcFallPowerId, number> }
export const parseBtcFallStart: Parse<BtcFallStart> = inData((data) => {
  const d = obj(data)
  if (d?.rulesVersion !== 'SK_2') return null
  const s = { id: str(d.id), seed: str(d.seed), startedAt: str(d.startedAt), stock: powerStock(d.stock) }
  return Object.values(s).every((x) => x != null) ? (s as BtcFallStart) : null
})

// The event ledger (v2.denetim.ts): ['d', i, tier, x 0…1, t] · ['m', tier, t] · ['p', power, t, tier?, n?]; t whole ms.
export type BtcFallWireEvent =
  | ['d', number, number, number, number]
  | ['m', number, number]
  | ['p', BtcFallPowerId, number]
  | ['p', BtcFallPowerId, number, number]
  | ['p', BtcFallPowerId, number, number, number]

// finishBtcFall → BtcFallFinishDto. valid=false: voidReason `<CODE>#<event>`, no score, nothing paid.
export type BtcFallFinish = { id: string; valid: boolean; serverScore: number | null; voidReason: string | null; payoutP1x: number; summary: { drops: number; merges: number; powers: number; tierMax: number }; finishedAt: string }
export const parseBtcFallFinish: Parse<BtcFallFinish> = inData((data) => {
  const d = obj(data)
  if (!d || d.rulesVersion !== 'SK_2' || d.status !== 'FINISHED') return null
  const serverScore = orNull(d.serverScore, num)
  const voidReason = orNull(d.voidReason, str)
  const sm = obj(d.summary)
  const summary = { drops: num(sm?.drops), merges: num(sm?.merges), powers: num(sm?.powers), tierMax: num(sm?.tierMax) }
  const s = { id: str(d.id), valid: bool(d.valid), payoutP1x: num(d.payoutP1x), finishedAt: str(d.finishedAt) }
  if (serverScore === undefined || voidReason === undefined || !Object.values(summary).every((x) => x != null) || !Object.values(s).every((x) => x != null)) return null
  return { ...(s as Pick<BtcFallFinish, 'id' | 'valid' | 'payoutP1x' | 'finishedAt'>), serverScore, voidReason, summary: summary as BtcFallFinish['summary'] }
})

export const postBtcFallStart = () => post('/photon/mergefall/v2/start', {}, parseBtcFallStart)
export const postBtcFallFinish = (runId: string, events: BtcFallWireEvent[]) => post(`/photon/mergefall/v2/${id(runId)}/finish`, { events }, parseBtcFallFinish)

// ── the live channel (sk.yayin.ts): `sk:update` frames on the 'sk' topic, `sk:match:<id>` rooms ───────────────

// A frame carries no data: { tur: 'sk:arena' | 'sk:lfk', matchId, kind }. The screen reads REST again.
export type SkMatchFrame = { tur: 'sk:arena' | 'sk:lfk'; matchId: string; kind: string }
export const parseSkMatchFrame = (v: unknown): SkMatchFrame | null => {
  const p = obj(v)
  const tur = p?.tur === 'sk:arena' || p?.tur === 'sk:lfk' ? p.tur : null
  const matchId = str(p?.matchId)
  const kind = str(p?.kind)
  return tur && matchId != null && kind != null ? { tur, matchId, kind } : null
}
export const skMatchRoom = (matchId: string) => `sk:match:${matchId}`

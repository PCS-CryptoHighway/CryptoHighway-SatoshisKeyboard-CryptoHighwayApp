import { useEffect } from 'react'
import { create } from 'zustand'
import { verifyRoll } from '@ch/sk-core/rules/dice'
import type { ApiFailure, ApiResult } from '../../api/client'
import {
  CLIENT_SEED_PATTERN,
  fetchForgeItems,
  fetchForgeLog,
  fetchForgePreview,
  fetchForgeSeeds,
  fetchPackOpenings,
  fetchPacks,
  fetchWallet,
  postClientSeed,
  postForgeStrike,
  postPackOpen,
  postPackSellBack,
  type ClientSeedChange,
  type DiceRoll,
  type ForgeItems,
  type ForgeLogEntry,
  type ForgePreview,
  type ForgeSeeds,
  type ForgeStrike,
  type PackCatalogEntry,
  type PackCurrency,
  type PackOpen,
  type PackOpening,
  type PackSellBack,
  type RevealedSeed,
  type SkBalances,
  type SkWallet,
} from '../../api/ekonomi'
import { holdPoll } from '../../api/poll'
import { getSession, subscribeSession } from '../../api/session'
import { onFrame } from '../../api/ws'

// W5 economy: the one source for the wallet, the Quantum Reforge, packs and the player's items on the web. Every
// number a screen shows here is the game server's (store/store.ts keeps the old in-browser economy and is not read).
// No session → nothing is asked and every surface says 'signed-out'; the server closed (404) → 'closed'; no answer
// → 'offline'. Nothing is filled in, carried over from another player, or drawn before the server has said it (D3).

// What the server said about one surface: its data, or why there is none. undefined = not answered yet.
export type Answer<T> = { data: T; failure: null } | { data: null; failure: { reason: ApiFailure; code?: string } }

export function answerOf<T>(r: ApiResult<T>): Answer<T> {
  return r.ok ? { data: r.data, failure: null } : { data: null, failure: { reason: r.reason, ...(r.code ? { code: r.code } : {}) } }
}

type EconomyState = {
  wallet?: Answer<SkWallet>
  items?: Answer<ForgeItems>
  log?: Answer<ForgeLogEntry[]>
  seeds?: Answer<ForgeSeeds>
  packs?: Answer<PackCatalogEntry[]>
  openings?: Answer<PackOpening[]>
  // The Quantum Reforge preview of one selection (`keyboardId:boost`); a new selection starts unanswered.
  preview?: { key: string; answer?: Answer<ForgePreview> }
}

export const useEconomy = create<EconomyState>()(() => ({}))

// Another session (or none) must not see the last player's wallet: everything is forgotten when it changes.
subscribeSession(() => useEconomy.setState({ wallet: undefined, items: undefined, log: undefined, seeds: undefined, packs: undefined, openings: undefined, preview: undefined }, true))

export const WALLET_MS = 30_000
export const ITEMS_MS = 30_000
export const LOG_MS = 60_000
export const PACKS_MS = 300_000
export const OPENINGS_MS = 30_000

type Surface = 'wallet' | 'items' | 'log' | 'seeds' | 'packs' | 'openings'

const FETCH: { [K in Surface]: (signal?: AbortSignal) => Promise<ApiResult<NonNullable<EconomyState[K]> extends Answer<infer T> ? T : never>> } = {
  wallet: fetchWallet,
  items: fetchForgeItems,
  log: (signal) => fetchForgeLog(20, signal),
  seeds: fetchForgeSeeds,
  packs: fetchPacks,
  openings: fetchPackOpenings,
}

const EVERY: Record<Surface, number> = { wallet: WALLET_MS, items: ITEMS_MS, log: LOG_MS, seeds: LOG_MS, packs: PACKS_MS, openings: OPENINGS_MS }

function apply<K extends Surface>(surface: K, result: ApiResult<unknown>) {
  useEconomy.setState({ [surface]: answerOf(result) } as Partial<EconomyState>)
}

// Asks one surface again now (after a strike or an opening, or when the server nudges); nothing without a session.
export async function refresh(surface: Surface): Promise<void> {
  if (!getSession()) return
  const uid = getSession()?.uid
  const result = await FETCH[surface]()
  if (getSession()?.uid !== uid) return
  apply(surface, result)
}

// WS `sk:wallet` (sk-cuzdan/cuzdan.socket.ts): a nudge that carries no balance; the wallet is read again from REST.
// Items change with a strike, a pack, a trial or the starter kit; openings with a pack.
const NUDGE_REFRESH: Record<string, Surface[]> = {
  forge: ['items', 'log'],
  pack: ['items', 'openings'],
  trial: ['items'],
  starterKit: ['items'],
}
let nudgeHolders = 0
let stopNudge: (() => void) | null = null
function holdNudge(): () => void {
  nudgeHolders += 1
  if (nudgeHolders === 1) {
    stopNudge = onFrame('sk:wallet', (payload) => {
      const held = useEconomy.getState()
      const reason = typeof (payload as { reason?: unknown } | null)?.reason === 'string' ? (payload as { reason: string }).reason : ''
      void refresh('wallet')
      for (const s of NUDGE_REFRESH[reason] ?? []) if (held[s] !== undefined) void refresh(s)
    })
  }
  let released = false
  return () => {
    if (released) return
    released = true
    nudgeHolders -= 1
    if (nudgeHolders === 0) {
      stopNudge?.()
      stopNudge = null
    }
  }
}

function holdSurface(surface: Surface): () => void {
  const fetchOne = FETCH[surface] as (signal?: AbortSignal) => Promise<ApiResult<unknown>>
  const stopPoll = holdPoll(`sk/economy:${surface}`, EVERY[surface], (signal) => fetchOne(signal), (r) => apply(surface, r), true)
  const stopNudge = holdNudge()
  return () => {
    stopPoll()
    stopNudge()
  }
}

function useSurface<K extends Surface>(surface: K): EconomyState[K] {
  useEffect(() => holdSurface(surface), [surface])
  return useEconomy((s) => s[surface])
}

export const useServerWallet = () => useSurface('wallet')
export const useForgeItems = () => useSurface('items')
export const useForgeLog = () => useSurface('log')
export const useForgeSeeds = () => useSurface('seeds')
export const usePackCatalog = () => useSurface('packs')
export const usePackOpenings = () => useSurface('openings')

// The balances the top bar shows: the server's, or null when it has not said (signed out, closed, offline).
export function useServerBalances(): { balances: SkBalances | null; failure: Answer<SkWallet>['failure'] | undefined } {
  const wallet = useServerWallet()
  return { balances: wallet?.data?.balances ?? null, failure: wallet === undefined ? undefined : wallet.failure }
}

// ── the Quantum Reforge preview ─────────────────────────────────────────────
const previewKey = (keyboardId: string, boost: boolean) => `${keyboardId}:${boost ? 1 : 0}`

export async function loadPreview(keyboardId: string, boost: boolean, signal?: AbortSignal): Promise<void> {
  const key = previewKey(keyboardId, boost)
  if (useEconomy.getState().preview?.key !== key) useEconomy.setState({ preview: { key } })
  if (!getSession()) {
    useEconomy.setState({ preview: { key, answer: { data: null, failure: { reason: 'signed-out' } } } })
    return
  }
  const result = await fetchForgePreview(keyboardId, boost, signal)
  if (signal?.aborted || useEconomy.getState().preview?.key !== key) return
  useEconomy.setState({ preview: { key, answer: answerOf(result) } })
}

export function useForgePreview(keyboardId: string | null, boost: boolean): Answer<ForgePreview> | undefined {
  const items = useEconomy((s) => s.items?.data)
  useEffect(() => {
    if (!keyboardId) return
    const controller = new AbortController()
    void loadPreview(keyboardId, boost, controller.signal)
    return () => controller.abort()
    // A new item list (after a strike, a pack, a nudge) can change the cost, the chance or the blocker: asked again.
  }, [keyboardId, boost, items])
  return useEconomy((s) => (keyboardId && s.preview?.key === previewKey(keyboardId, boost) ? s.preview.answer : undefined))
}

// ── actions: each one is the server's, and each answer is honest ───────────
// A strike and an opening carry the client's own id, so the same request sent twice is one strike and one charge
// (the server answers the first result again). When the first send gets no answer, it is sent once more with the
// same id: either it never arrived, or the server returns what it already did.

function newId(): string {
  return crypto.randomUUID()
}

async function once<T>(send: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> {
  const first = await send()
  if (first.ok || first.reason !== 'offline') return first
  return send()
}

function patchBalances(balances: SkBalances) {
  const wallet = useEconomy.getState().wallet
  if (wallet?.data) useEconomy.setState({ wallet: { data: { ...wallet.data, balances }, failure: null } })
}

export async function strikeForge(keyboardId: string, boost: boolean): Promise<ApiResult<ForgeStrike>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  const strikeId = newId()
  const result = await once(() => postForgeStrike({ strikeId, keyboardId, boost, copy: true }))
  if (result.ok) await Promise.all([refresh('items'), refresh('wallet'), refresh('log'), refresh('seeds')])
  return result
}

export async function openPack(packId: PackCatalogEntry['id'], currency: PackCurrency): Promise<ApiResult<PackOpen>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  const openingId = newId()
  const result = await once(() => postPackOpen({ openingId, packId, currency }))
  if (result.ok) {
    patchBalances(result.data.balances)
    await Promise.all([refresh('openings'), refresh('items')])
  }
  return result
}

export async function sellBackPack(openingId: string): Promise<ApiResult<PackSellBack>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  const result = await postPackSellBack(openingId)
  if (result.ok) {
    patchBalances(result.data.balances)
    await Promise.all([refresh('openings'), refresh('items')])
  }
  return result
}

// The player's own seed: 8–64 hex characters (the server's rule). Changing it reveals the open server seed.
export function validClientSeed(seed: string): boolean {
  return CLIENT_SEED_PATTERN.test(seed.trim().toLowerCase())
}

export async function changeClientSeed(seed: string): Promise<ApiResult<ClientSeedChange>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  const result = await postClientSeed(seed.trim().toLowerCase())
  if (result.ok) await Promise.all([refresh('items'), refresh('seeds')])
  return result
}

// ── views ───────────────────────────────────────────────────────────────────

// Consecutive successful strikes at the head of the server's record (the "hot" anvil).
export function hotStreak(log: ForgeLogEntry[] | null | undefined): number {
  let n = 0
  for (const e of log ?? []) {
    if (!e.success) break
    n += 1
  }
  return n
}

// Can this opening still be sold back at `now` (server time)? The server keeps the last word (409 BUYBACK_CLOSED).
export function sellBackOpen(o: PackOpening, latestId: string | null, now: number): boolean {
  return o.soldBackAt == null && o.id === latestId && now < Date.parse(o.buybackUntil)
}

export type RollCheck = { checked: number; valid: number }

// Every roll whose server seed is out (on the roll itself, or among the revealed seeds) is recomputed here with the
// same HMAC the server uses (@ch/sk-core rules/dice). A roll whose seed is still secret is not counted either way.
export function checkRevealedRolls(rolls: DiceRoll[], revealed: RevealedSeed[]): RollCheck {
  const seeds = new Map(revealed.map((r) => [r.hash, r.serverSeed]))
  let checked = 0
  let valid = 0
  for (const r of rolls) {
    const serverSeed = r.serverSeed ?? seeds.get(r.seedHash)
    if (!serverSeed) continue
    checked++
    if (verifyRoll({ serverSeed, hash: r.seedHash, clientSeed: r.clientSeed, nonce: r.nonce, bps: r.bps })) valid++
  }
  return { checked, valid }
}

export function rollsOf(log: ForgeLogEntry[] | null, openings: PackOpening[] | null): DiceRoll[] {
  return [...(log ?? []).map((e) => e.roll), ...(openings ?? []).flatMap((o) => (o.cosmeticRoll ? [o.roll, o.cosmeticRoll] : [o.roll]))]
}

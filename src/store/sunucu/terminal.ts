import { useEffect, useState } from 'react'
import { create } from 'zustand'
import type { MarketId } from '@ch/sk-core/config/markets'
import type { Position } from '@ch/sk-core/rules/perps'
import type { ApiFailure, ApiResult } from '../../api/client'
import { holdPoll } from '../../api/poll'
import { getSession, subscribeSession } from '../../api/session'
import {
  fetchKeyboardSlots,
  fetchPositions,
  fetchPrivacy,
  fetchSigningKey,
  fetchTrades,
  parseClosedDetail,
  patchTriggers,
  postClose,
  postOpen,
  postBoardCopy,
  postEquip,
  postQuote,
  putPrivacy,
  type BoardCopy,
  type KeyboardSlots,
  type OpenRequest,
  type QuoteRequest,
  type ServerPosition,
  type ServerQuote,
  type ServerTrade,
  type SigningKey,
  type TerminalPrivacy,
  type TradePage,
  type TriggerPatch,
} from '../../api/terminal'
import { fetchManipPositions, type ServerManipPosition } from '../../api/manip'
import { onFrame } from '../../api/ws'
import { verifyServerTrade, type Verdict } from '../../core/imza'

// The SK terminal as the game server keeps it: open positions, the signed trade record, the server's signing key.
// The terminal screens read from here when the terminal runs on the server; nothing here is computed for them.
//   'server' — the server quotes, opens, closes, moves triggers and signs (api/terminal.ts). Without a session no
//              request leaves: the server would only answer 401, and nothing is filled in instead.
//   'local'  — the browser's own engine (store/store.ts), as the prototype had it. Its records are not signed by
//              anyone; the screens never call them signed.
// The build switch VITE_SK_TERMINAL=server opens 'server'. It is born closed, like VITE_SK_CROWD (store/crowd.ts),
// and opens with the web's sign-in (W3): until then the server path can only say "signed out".
export type TerminalSource = 'server' | 'local'

export const TERMINAL_SOURCE: TerminalSource = import.meta.env?.VITE_SK_TERMINAL === 'server' ? 'server' : 'local'

// What the server has said. undefined = not answered yet; data null = nothing to show, and why.
export type Said<T> = { data: T; failure?: undefined } | { data: null; failure: { reason: ApiFailure; code?: string } }
const said = <T>(r: ApiResult<T>): Said<T> => (r.ok ? { data: r.data } : { data: null, failure: { reason: r.reason, ...(r.code ? { code: r.code } : {}) } })

type ServerTerminalState = {
  positions?: Said<ServerPosition[]>
  // The player's manipulation positions (GET /sk/manip/positions, Server Blok 73): opened on the equipped keyboard like
  // the terminal's and closed with them when a trial ends (KARAR 75 b). Held with the terminal's positions.
  manipPositions?: Said<ServerManipPosition[]>
  trades?: Said<TradePage>
  signingKey?: Said<SigningKey>
  // The player's board privacy on the server (S2-b' `SkTerminalPrivacy`): read when the Ranked panel is up.
  privacy?: Said<TerminalPrivacy>
  // The equipped keyboard and the equippable ones (S2-b' /sk/keyboard/*); 'closed' while the flag is off.
  slots?: Said<KeyboardSlots>
  // Verify taps, by trade id: 'checking' while WebCrypto works.
  verdicts: Record<string, Verdict | 'checking'>
}

export const useServerTerminal = create<ServerTerminalState>()(() => ({ verdicts: {} }))

// One close intent = one key: a retry after a timeout sends the same key, so the server closes once and answers the
// same record (terminal.service.ts pozisyonuKapatUc). The key is dropped once the server has answered either way.
const closeKeys = new Map<string, string>()
// Closes this screen asked for: the socket's report of them is not announced a second time.
const closingHere = new Set<string>()

// Another player's session saw other rows: nothing carries over.
subscribeSession(() => {
  closeKeys.clear()
  closingHere.clear()
  useServerTerminal.setState({ positions: undefined, manipPositions: undefined, trades: undefined, signingKey: undefined, privacy: undefined, slots: undefined, verdicts: {} }, true)
})

export const POSITIONS_MS = 5_000
export const TRADES_MS = 30_000
export const TRADE_PAGE = 20

const upsertPosition = (list: ServerPosition[], p: ServerPosition) => [p, ...list.filter((x) => x.id !== p.id)]

function addTrade(t: ServerTrade): void {
  useServerTerminal.setState((s) => {
    const positions = s.positions?.data ? { data: s.positions.data.filter((p) => p.id !== t.id) } : s.positions
    const page = s.trades?.data
    const trades = page ? { data: { ...page, items: [t, ...page.items.filter((x) => x.id !== t.id)], rows: [t, ...page.rows.filter((x) => x.id !== t.id)] } } : s.trades
    return { positions, trades }
  })
}

export async function refreshPositions(signal?: AbortSignal): Promise<void> {
  const r = await fetchPositions(signal)
  if (!signal?.aborted) useServerTerminal.setState({ positions: said(r) })
}

export async function refreshTrades(signal?: AbortSignal): Promise<void> {
  const r = await fetchTrades(TRADE_PAGE, undefined, signal)
  if (!signal?.aborted) useServerTerminal.setState({ trades: said(r) })
}

// A close the server made on its own (trigger, liquidation, another device), reported to the screen that shows it.
type ClosedListener = (t: ServerTrade) => void
const closedListeners = new Set<ClosedListener>()
export function onServerClose(listener: ClosedListener): () => void {
  closedListeners.add(listener)
  return () => void closedListeners.delete(listener)
}

// While the terminal screen is up: positions and the record are held from the server, and the game socket's
// `positionsDirty` / `positionClosedDetail` (wssOnline.ts) bring changes in at once. 'local' asks nothing.
export function startServerTerminal(): () => void {
  if (TERMINAL_SOURCE !== 'server') return () => {}
  const stopPositions = holdPoll('sk/terminal/positions', POSITIONS_MS, fetchPositions, (r) => useServerTerminal.setState({ positions: said(r) }), true)
  const stopManip = holdPoll('sk/manip/positions', POSITIONS_MS, fetchManipPositions, (r) => useServerTerminal.setState({ manipPositions: said(r) }), true)
  const stopTrades = holdPoll('sk/terminal/trades', TRADES_MS, (signal) => fetchTrades(TRADE_PAGE, undefined, signal), (r) => useServerTerminal.setState({ trades: said(r) }), true)
  const stopDirty = onFrame('positionsDirty', () => {
    if (!getSession()) return
    void refreshPositions()
    void refreshTrades()
  })
  const stopClosed = onFrame('positionClosedDetail', (payload) => {
    const t = parseClosedDetail(payload)
    if (!t || !getSession()) return
    addTrade(t)
    // This screen closed it and already said so; anything else closed it, so the screen hears it once.
    if (closingHere.delete(t.id)) return
    for (const l of [...closedListeners]) l(t)
  })
  return () => {
    stopPositions()
    stopManip()
    stopTrades()
    stopDirty()
    stopClosed()
  }
}

// ── actions: each one is a request, and the server's answer is the only result ─────────────────────────────────

const newKey = () => globalThis.crypto.randomUUID()

export async function openServerPosition(req: Omit<OpenRequest, 'clientKey'>, clientKey: string = newKey()) {
  const r = await postOpen({ ...req, clientKey })
  if (r.ok) useServerTerminal.setState((s) => ({ positions: { data: upsertPosition(s.positions?.data ?? [], r.data) } }))
  return r
}

export async function closeServerPosition(id: string) {
  const clientKey = closeKeys.get(id) ?? newKey()
  closeKeys.set(id, clientKey)
  closingHere.add(id)
  const r = await postClose(id, clientKey)
  if (r.ok) {
    closeKeys.delete(id)
    addTrade(r.data)
    return r
  }
  if (r.reason !== 'offline') closeKeys.delete(id)
  closingHere.delete(id)
  // Closed elsewhere first: the record is on the server; read it and the open list again.
  if (r.code === 'POSITION_STATE_CHANGED' || r.code === 'POSITION_NOT_FOUND') {
    void refreshPositions()
    void refreshTrades()
  }
  return r
}

export async function updateServerTriggers(id: string, patch: TriggerPatch) {
  const r = await patchTriggers(id, patch)
  if (r.ok) useServerTerminal.setState((s) => ({ positions: { data: (s.positions?.data ?? []).map((p) => (p.id === id ? r.data : p)) } }))
  else if (r.code === 'POSITION_STATE_CHANGED') {
    void refreshPositions()
    void refreshTrades()
  }
  return r
}

// The server's public key, asked once per session and kept; asked again only when a record names another key.
export async function signingKeyFor(keyId: string | null): Promise<SigningKey | null> {
  const known = useServerTerminal.getState().signingKey?.data
  if (known && (keyId == null || known.keyId === keyId)) return known
  const r = await fetchSigningKey()
  useServerTerminal.setState({ signingKey: said(r) })
  return r.ok ? r.data : null
}

export async function verifyServerRecord(t: ServerTrade): Promise<Verdict> {
  useServerTerminal.setState((s) => ({ verdicts: { ...s.verdicts, [t.id]: 'checking' } }))
  const key = t.signature == null ? null : await signingKeyFor(t.signatureKeyId)
  const v = await verifyServerTrade(t, key)
  useServerTerminal.setState((s) => ({ verdicts: { ...s.verdicts, [t.id]: v } }))
  return v
}

// ── the quote: asked while the order form is up, again when it changes and every few seconds ───────────────────

export const QUOTE_DEBOUNCE_MS = 400
export const QUOTE_MS = 5_000

// undefined = asking; a quote; or why there is none. null request (no margin yet) = nothing asked, nothing shown.
export function useServerQuote(req: QuoteRequest | null): Said<ServerQuote> | undefined {
  const [state, setState] = useState<Said<ServerQuote> | undefined>(undefined)
  const key = req ? `${req.marketId}|${req.side}|${req.margin}|${req.mode}` : ''
  useEffect(() => {
    setState(undefined)
    if (!req) return
    let timer: ReturnType<typeof setTimeout> | null = null
    let controller: AbortController | null = null
    let stopped = false
    const ask = async () => {
      controller?.abort()
      controller = new AbortController()
      const r = await postQuote(req, controller.signal)
      if (stopped || controller.signal.aborted) return
      setState(said(r))
      if (!r.ok && r.reason === 'signed-out') return
      timer = setTimeout(() => void ask(), QUOTE_MS)
    }
    timer = setTimeout(() => void ask(), QUOTE_DEBOUNCE_MS)
    const stopSession = subscribeSession(() => {
      if (timer) clearTimeout(timer)
      void ask()
    })
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      controller?.abort()
      stopSession()
    }
    // `key` carries the request; the object itself is new on every render.
  }, [key])
  return req ? state : undefined
}

// ── the open position as the rules see it, for the card's live mark only (§4.6: display, never money) ─────────

// An SK_1 position from the server, in the rules' shape: its frozen fee snapshot and its own opening costs, so the
// card's mark (250 ms, live price) uses the numbers the server will close with. CH_13 rows have no SK rules: null.
export function positionFromServer(p: ServerPosition): Position | null {
  if (p.rulesVersion !== 'SK_1' || !p.feeSnapshot || !p.costsSoFar || p.collateralUsd == null || p.qty == null || p.entryPrice == null || p.markAtOpen == null) return null
  return {
    id: p.id,
    marketId: p.marketId as MarketId,
    side: p.side,
    leverage: p.leverage,
    margin: p.marginUsd,
    collateral: p.collateralUsd,
    size: p.sizeUsd,
    qty: p.qty,
    entryPrice: p.entryPrice,
    markAtOpen: p.markAtOpen,
    openedAt: Date.parse(p.openedAt),
    keyboardId: '',
    mode: p.mode === 'ranked' ? 'ranked' : 'fun',
    waived: false,
    openFee: p.costsSoFar.open,
    impactFee: p.costsSoFar.impact,
    entrySlippageUsd: p.costsSoFar.slipEntry,
    closeFeeBps: p.feeSnapshot.closeFeeBps,
    borrowPctPerHour: p.feeSnapshot.borrowPctPerHour,
    slippageBps: p.feeSnapshot.slippageBps,
    tp: p.tp,
    sl: p.sl,
    trailPct: p.trailPct,
    trailAnchor: p.trailAnchor ?? p.entryPrice,
  }
}

// ── S2-b' · board privacy and copy ─────────────────────────────────────────────────────────────────────────────

// Read once when asked for (the Ranked panel), again after each change; nothing without a session.
export async function refreshPrivacy(signal?: AbortSignal): Promise<void> {
  if (!getSession()) return
  const uid = getSession()?.uid
  const r = await fetchPrivacy(signal)
  if (signal?.aborted || getSession()?.uid !== uid) return
  useServerTerminal.setState({ privacy: said(r) })
}

// A switch is the server's answer: the box shows the new state only once the server has written it.
export async function setServerPrivacy(patch: Partial<TerminalPrivacy>): Promise<ApiResult<TerminalPrivacy>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  const r = await putPrivacy(patch)
  if (r.ok) useServerTerminal.setState({ privacy: { data: r.data } })
  return r
}

// COPY on a live row: the server says which market and side (and the copier's own keyboard); the form is filled with
// that, nothing is opened.
export async function copyFromBoard(userId: string): Promise<ApiResult<BoardCopy>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  return postBoardCopy(userId)
}

// ── S2-b' · the keyboard slot ─────────────────────────────────────────────────────────────────────────────────
export const SLOTS_MS = 30_000

// While the dock is up: the server's slots, again every 30 s and whenever positions change (one open position per
// keyboard). Nothing without a session.
export function holdKeyboardSlots(): () => void {
  const stopPoll = holdPoll('sk/keyboard/equipped', SLOTS_MS, fetchKeyboardSlots, (r) => useServerTerminal.setState({ slots: said(r) }), true)
  const stopDirty = onFrame('positionsDirty', () => {
    if (getSession()) void refreshKeyboardSlots()
  })
  return () => {
    stopPoll()
    stopDirty()
  }
}

export async function refreshKeyboardSlots(signal?: AbortSignal): Promise<void> {
  if (!getSession()) return
  const uid = getSession()?.uid
  const r = await fetchKeyboardSlots(signal)
  if (signal?.aborted || getSession()?.uid !== uid) return
  useServerTerminal.setState({ slots: said(r) })
}

// Equipping is the server's: the dock shows the new keyboard only once the server answered with it. Open positions
// stay on the keyboard that opened them.
export async function equipKeyboard(keyboardId: string): Promise<ApiResult<KeyboardSlots>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  const r = await postEquip(keyboardId)
  if (r.ok) useServerTerminal.setState({ slots: { data: r.data } })
  else if (r.code === 'TRIAL_ENDED' || r.code === 'LEGEND_LOST' || r.code === 'KEYBOARD_NOT_FOUND') void refreshKeyboardSlots()
  return r
}

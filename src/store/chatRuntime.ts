import { useEffect } from 'react'
import { create } from 'zustand'
import { getSession, subscribeSession, useSession } from '../api/session'
import { fetchChatHistory, parseChatMessage, parseChatSendResult, type ServerChatMessage } from '../api/sk'
import { onFrame, sendFrame, useSocket, wantChatChannel } from '../api/ws'
import { pushToast } from '../components/fx/toastStore'
import { MARKET_BY_ID, MARKETS, type MarketId } from '@ch/sk-core/config/markets'
import { clock } from '../core/clock'
import { play } from '../fx/audio'
import { CHAT, cleanChatInput, crowdReact, reactTo, slotMessage, toggleReaction, type ChatEvent, type ChatMessage, type ChatWorld, type Reaction } from '@ch/sk-core/rules/chat'
import { utcMidnight } from '@ch/sk-core/rules/competition'
import { worldKeepers } from '@ch/sk-core/rules/legend'
import { msg } from '../i18n/msg'
import { CROWD_SOURCE } from './crowd'
import { getQuote, useWatchSymbols } from './prices'
import { useGame } from './store'

// Play chat at runtime: the room's recent messages, demo players talking on the shared clock, your messages and reactions.
// With the game server as crowd source (store/crowd.ts) the room is the server's world channel instead: history from
// GET /chat/history, live `chat:message` frames, and `chat:send` on the game socket (api/ws.ts).

// A message from the server's world room. The server says who spoke and what they said; it knows nothing about their
// keyboard and has no reactions yet (Server S6), so neither is drawn for it.
export type ServerRoomMessage = Omit<ChatMessage, 'tier' | 'keeperNo'> & { tier?: undefined; keeperNo?: undefined; server: true }
export type RoomMessage = ChatMessage | ServerRoomMessage

export function isServerMessage(m: RoomMessage): m is ServerRoomMessage {
  return 'server' in m
}

type ChatState = { messages: RoomMessage[]; lastSlot: number; lastSentAt: number; mentions: number }

export const useChat = create<ChatState>()(() => ({ messages: [], lastSlot: 0, lastSentAt: 0, mentions: 0 }))

const CHAT_MARKETS: readonly MarketId[] = MARKETS.map((m) => m.id)
const CHAT_SYMBOLS = MARKETS.map((m) => m.symbol)
// A market moving this much within a minute gets the room talking.
const MOVE_PCT: Record<MarketId, number> = { BTC: 0.35, ETH: 0.5, SOL: 0.7, JUP: 1.1 }
const MOVE_WINDOW_MS = 60_000

let runners = 0
let timer: number | null = null
const moves = new Map<MarketId, Array<{ at: number; price: number }>>()
const lastMove = new Map<MarketId, number>()

// The keeper of Satoshi's Keyboard right now, unless it's the player: the player's words are only their own.
function botKeeper(now: number): { handle: string; no: number } | null {
  const s = useGame.getState()
  const newest = s.legend.chain[0]
  if (newest) return newest.you ? null : { handle: newest.handle, no: newest.no }
  const current = worldKeepers(s.worldSeed, utcMidnight(s.wallet?.connectedAt ?? s.trialStartedAt ?? now))[0]
  return current ? { handle: current.handle, no: current.no } : null
}

function world(now: number): ChatWorld {
  return { seed: useGame.getState().worldSeed, markets: CHAT_MARKETS, keeper: botKeeper(now) }
}

function append(list: readonly RoomMessage[]) {
  if (list.length === 0) return
  useChat.setState((s) => ({
    messages: [...s.messages, ...list].slice(-CHAT.keep),
    mentions: s.mentions + list.filter((m) => m.mentionsYou).length,
  }))
}

// Demo players answering something that just happened, a beat later, like people typing.
export function chatReact(event: ChatEvent, salt: string) {
  const s = useGame.getState()
  const list = reactTo(world(clock.now()), event, s.wallet?.handle ?? null, clock.now(), salt)
  if (list.length === 0) return
  list.forEach((m, i) => {
    window.setTimeout(() => append([{ ...m, at: clock.now() }]), 700 + i * 900 + Math.random() * 900)
  })
}

function tick() {
  const now = clock.now()
  const slot = Math.floor(now / CHAT.slotMs)
  const state = useChat.getState()
  const w = world(now)
  // The first time, a little history; afterwards the clock. A hidden tab doesn't flood the room.
  const from = state.lastSlot === 0 ? slot - 40 : Math.max(state.lastSlot + 1, slot - 6)
  const fresh: ChatMessage[] = []
  for (let s = from; s <= slot; s++) {
    const m = slotMessage(w, s)
    if (m) fresh.push(m)
  }
  if (slot > state.lastSlot) {
    const merged = [...state.messages.filter((m) => !isServerMessage(m)), ...fresh].sort((a, b) => a.at - b.at).slice(-CHAT.keep)
    useChat.setState({ messages: crowdReact(w.seed, merged, slot), lastSlot: slot })
  }
  const real = Date.now()
  for (const m of CHAT_MARKETS) {
    const q = getQuote(MARKET_BY_ID[m].symbol)
    if (!q) continue
    const h = moves.get(m) ?? []
    h.push({ at: real, price: q.price })
    while (h.length > 0 && real - h[0]!.at > MOVE_WINDOW_MS) h.shift()
    moves.set(m, h)
    if (h.length < 2 || real - h[0]!.at < MOVE_WINDOW_MS * 0.8) continue
    const pct = (q.price / h[0]!.price - 1) * 100
    if (Math.abs(pct) < MOVE_PCT[m] || real - (lastMove.get(m) ?? 0) < 180_000) continue
    lastMove.set(m, real)
    chatReact({ kind: 'move', market: m, pct }, `move-${m}-${Math.floor(real / 60_000)}`)
  }
}

// The server's world room while a chat is on screen. Without a session there is no room to read: it stays empty.
const pending: string[] = []

function fromServer(m: ServerChatMessage): ServerRoomMessage {
  const at = Date.parse(m.createdAt)
  const you = m.senderId === getSession()?.uid
  return { id: m.id, at: Number.isFinite(at) ? at : clock.now(), kind: you ? 'you' : 'player', handle: m.senderUsername ?? '', text: m.body, reactions: {}, mine: [], server: true }
}

function runServerRoom(): () => void {
  let version = 0
  const load = async () => {
    const v = ++version
    if (!getSession()) {
      pending.length = 0
      useChat.setState({ messages: [] })
      return
    }
    const r = await fetchChatHistory(CHAT.keep)
    if (v !== version) return
    // Newest first from the server; the room reads oldest first. Messages still on their way stay at the end.
    const waiting = useChat.getState().messages.filter((m) => pending.includes(m.id))
    useChat.setState({ messages: r.ok ? [...r.data.messages.map(fromServer).reverse(), ...waiting].slice(-CHAT.keep) : waiting })
  }
  const stopChannel = wantChatChannel('world')
  const stopMessages = onFrame('chat:message', (payload) => {
    const m = parseChatMessage(payload)
    const channel = (payload as { channel?: unknown } | null)?.channel
    if (m && channel === 'world' && !useChat.getState().messages.some((x) => x.id === m.id)) append([fromServer(m)])
  })
  const stopResults = onFrame('chat:sendResult', (payload) => {
    const result = parseChatSendResult(payload)
    const id = pending.shift()
    if (!result || !id) return
    if (result.ok) {
      useChat.setState((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, id: result.messageId } : m)) }))
      return
    }
    // Refused by the server (rate, filter, mute): the message never reached the room, so it leaves the screen.
    useChat.setState((s) => ({ messages: s.messages.filter((m) => m.id !== id) }))
    if (result.kod === 'CHAT_RATE_LIMIT') pushToast({ tone: 'info', title: msg('social:chat.toast.slow') })
  })
  // Each time the socket comes (back) up, the history fills what was missed while it was down.
  const stopSocket = useSocket.subscribe((s, prev) => {
    if (s.status === 'live' && prev.status !== 'live') void load()
  })
  const stopSession = subscribeSession(() => void load())
  void load()
  return () => {
    version += 1
    stopChannel()
    stopMessages()
    stopResults()
    stopSocket()
    stopSession()
  }
}

let stopRoom: (() => void) | null = null

// Keeps the room talking while a chat is on screen.
export function useChatRoom() {
  useWatchSymbols(CHAT_SYMBOLS)
  useEffect(() => {
    runners += 1
    if (runners === 1) {
      if (CROWD_SOURCE === 'server') {
        stopRoom = runServerRoom()
      } else {
        tick()
        timer = window.setInterval(tick, 500)
      }
    }
    return () => {
      runners -= 1
      if (runners === 0) {
        stopRoom?.()
        stopRoom = null
        if (timer != null) window.clearInterval(timer)
        timer = null
      }
    }
  }, [])
}

// Whether the room takes a message from this player: a wallet in the local room; a session and a live socket in the
// server's (the send goes over the socket).
export function useCanChat(): boolean {
  const wallet = useGame((s) => s.wallet != null)
  const signedIn = useSession((s) => s.uid != null)
  const live = useSocket((s) => s.status === 'live')
  return CROWD_SOURCE === 'server' ? signedIn && live : wallet
}

export type SendResult = 'ok' | 'empty' | 'slow' | 'no-wallet' | 'offline'

function sendToServer(clean: string): SendResult {
  const session = getSession()
  if (!session) return 'no-wallet'
  const real = Date.now()
  if (real - useChat.getState().lastSentAt < CHAT.slowModeMs) return 'slow'
  if (!sendFrame('chat:send', { channel: 'world', body: clean })) return 'offline'
  // The server sends a message to everyone in the room but its sender: the room shows it here, and keeps it once the
  // server confirms (chat:sendResult).
  const id = `pending-${real}`
  pending.push(id)
  const mine: ServerRoomMessage = { id, at: clock.now(), kind: 'you', handle: session.handle ?? '', text: clean, reactions: {}, mine: [], server: true }
  useChat.setState((c) => ({ messages: [...c.messages, mine].slice(-CHAT.keep), lastSentAt: real }))
  play('click', { gain: 0.25 })
  return 'ok'
}

export function sendChat(text: string): SendResult {
  if (CROWD_SOURCE === 'server') {
    const clean = cleanChatInput(text)
    return clean ? sendToServer(clean) : 'empty'
  }
  const s = useGame.getState()
  if (!s.wallet) return 'no-wallet'
  const clean = cleanChatInput(text)
  if (!clean) return 'empty'
  const real = Date.now()
  if (real - useChat.getState().lastSentAt < CHAT.slowModeMs) return 'slow'
  const kb = s.keyboards.find((k) => k.id === s.equippedId)
  const keeper = s.legend.chain[0]?.you ? s.legend.chain[0].no : undefined
  const mine: ChatMessage = { id: `you-${real}`, at: clock.now(), kind: 'you', handle: s.wallet.handle, tier: kb?.tier ?? 'standard', text: clean, reactions: {}, mine: [], ...(keeper != null ? { keeperNo: keeper } : {}) }
  useChat.setState((c) => ({ messages: [...c.messages, mine].slice(-CHAT.keep), lastSentAt: real }))
  play('click', { gain: 0.25 })
  chatReact({ kind: 'you-said', text: clean }, `you-${real}`)
  return 'ok'
}

export function reactToMessage(id: string, r: Reaction) {
  useChat.setState((s) => ({ messages: s.messages.map((m) => (m.id === id && !isServerMessage(m) ? toggleReaction(m, r) : m)) }))
  play('tick', { gain: 0.2, rate: 1.6 })
}

export function markChatRead() {
  if (useChat.getState().mentions > 0) useChat.setState({ mentions: 0 })
}

// Presenter: the room lights up at once. Never in the server's room.
export function chatBurst() {
  if (CROWD_SOURCE === 'server') return
  const now = clock.now()
  const w = { ...world(now), seed: `${useGame.getState().worldSeed}:burst:${now}` }
  const list: ChatMessage[] = []
  for (let i = 0; list.length < 5 && i < 40; i++) {
    const m = slotMessage(w, i)
    if (m) list.push({ ...m, id: `burst-${now}-${i}` })
  }
  list.forEach((m, i) => {
    window.setTimeout(() => {
      const hot = { ...m.reactions, '🔥': (m.reactions['🔥'] ?? 0) + 3 + i * 2 }
      append([{ ...m, at: clock.now(), reactions: hot }])
    }, i * 280)
  })
}

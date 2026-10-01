import { useEffect } from 'react'
import { create } from 'zustand'
import { MARKET_BY_ID, MARKETS, type MarketId } from '@ch/sk-core/config/markets'
import { clock } from '../core/clock'
import { play } from '../fx/audio'
import { CHAT, cleanChatInput, crowdReact, reactTo, slotMessage, toggleReaction, type ChatEvent, type ChatMessage, type ChatWorld, type Reaction } from '@ch/sk-core/rules/chat'
import { utcMidnight } from '@ch/sk-core/rules/competition'
import { worldKeepers } from '@ch/sk-core/rules/legend'
import { getQuote, useWatchSymbols } from './prices'
import { useGame } from './store'

// Play chat at runtime: the room's recent messages, demo players talking on the shared clock, your messages and reactions.

type ChatState = { messages: ChatMessage[]; lastSlot: number; lastSentAt: number; mentions: number }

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

function append(list: readonly ChatMessage[]) {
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
    const merged = [...state.messages, ...fresh].sort((a, b) => a.at - b.at).slice(-CHAT.keep)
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

// Keeps the room talking while a chat is on screen.
export function useChatRoom() {
  useWatchSymbols(CHAT_SYMBOLS)
  useEffect(() => {
    runners += 1
    if (runners === 1) {
      tick()
      timer = window.setInterval(tick, 500)
    }
    return () => {
      runners -= 1
      if (runners === 0 && timer != null) {
        window.clearInterval(timer)
        timer = null
      }
    }
  }, [])
}

export type SendResult = 'ok' | 'empty' | 'slow' | 'no-wallet'

export function sendChat(text: string): SendResult {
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
  useChat.setState((s) => ({ messages: s.messages.map((m) => (m.id === id ? toggleReaction(m, r) : m)) }))
  play('tick', { gain: 0.2, rate: 1.6 })
}

export function markChatRead() {
  if (useChat.getState().mentions > 0) useChat.setState({ mentions: 0 })
}

// Presenter: the room lights up at once.
export function chatBurst() {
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

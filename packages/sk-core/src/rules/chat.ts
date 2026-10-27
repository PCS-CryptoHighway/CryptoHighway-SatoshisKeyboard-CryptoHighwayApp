import type { MarketId } from '../config/markets'
import { fmtPct, fmtSignedUsd, fmtUsdShort } from '../core/format'
import { createRng, type Rng } from '../core/rng'
import { makeHandle } from './handles'
import type { Tier } from './keyboard'
import { SIM_CROWD } from './crowd'

// Play chat in the prototype: demo players talk about the live market, the modules and each other, and react
// with emoji. A message in a time slot is the same for everyone in the world. Craft has no chat.

export const CHAT = {
  slotMs: 1_500,
  talkChance: 0.42,
  reactChance: 0.35,
  maxLength: 140,
  slowModeMs: 2_000,
  keep: 60,
  reactions: ['🔥', '🚀', '😂', '💀', '👀', '🫡'],
} as const

export type Reaction = (typeof CHAT.reactions)[number]

export type ChatMessage = {
  id: string
  at: number
  kind: 'player' | 'you' | 'system'
  handle: string
  tier: Tier
  text: string
  reactions: Partial<Record<Reaction, number>>
  mine: Reaction[]
  keeperNo?: number
  mentionsYou?: boolean
}

export type ChatWorld = { seed: string; markets: readonly MarketId[]; keeper: { handle: string; no: number } | null }

export type ChatEvent =
  | { kind: 'move'; market: MarketId; pct: number }
  | { kind: 'liquidation'; market: MarketId; side: 'long' | 'short'; leverage: number; sizeUsd: number; lossUsd: number }
  | { kind: 'your-close'; market: MarketId; pnl: number; liquidated: boolean }
  | { kind: 'you-said'; text: string }

const AMBIENT = [
  'gm',
  'gm gm',
  'who else is long {m}',
  '{m} chart looking heavy',
  "arcade 1m round on BTC, I'm going up",
  'reforged Paragon +12 first try',
  'phew, item intact',
  'boost scroll saved my reforge',
  'relic pack?? no way',
  'LFK combo 17x 🔥',
  'merge fall just gave me a Primal',
  "royale lobby filling up, who's in",
  'duel me, iron league',
  'holding top 50 into the cutoff',
  'battery empty again',
  'craft is too quiet for me, back to play',
  'keeper shield is up today',
  'trial Legendary is dangerous in my hands',
  'set a stop, thank me later',
  'my keyboard is literally warm',
  'what is H2O even for',
  'H2O cools the AI, read the i sheet',
  'rugged on the launchpad lol',
  'sKEYS pumping on the in-game market',
  '250x is a lifestyle',
  'stop-loss saved me',
  'took profit, touching grass',
  'who is the whale in sPAL',
  'invited a friend, +100 gold once they play',
  'the perps flow is spicy today',
  'first strike was +3%, hooked',
  'streak day 12 🫡',
  'short {m} here, fight me',
  'borrow on {m} adds up if you hold all day',
  "patience pays, overtrading doesn't",
  'which market goes in the craft set this week',
  'reforge is hot, one more strike',
  'the AI said it never pulls the trigger. fair',
]

const ON_PUMP = ['{m} waking up 🚀', '{m} {pct} in a minute', 'shorts on {m} feeling it', 'green candle on {m}, finally']
const ON_DUMP = ['{m} dumping {pct}', 'longs on {m} in pain', 'red candle on {m} 💀', 'who sold {m}']
const ON_LIQ = ['{size} {lev}x {side} on {m} gone 💀', 'rip that {lev}x {side} on {m}', 'perps flow bleeding on {m}', 'someone just donated {loss} on {m}']
const ON_YOUR_WIN = ['nice {pnl} {you}', 'clean trade {you}', '{you} printing', 'teach me {you}']
const ON_YOUR_LOSS = ['unlucky {you}, run it back', 'the market humbles everyone {you}', 'revenge arc loading {you}']
const ON_YOUR_LIQ = ['F for {you} 🫡', '{you} got wicked out', 'leverage is equipment {you}, respect it']
const TO_YOUR_GM = ['gm {you}', 'gm gm {you}', 'gm, welcome to the tape {you}']
const TO_YOU = ['{you} 👀', 'real', 'this ^', 'lol {you}']
const KEEPER = ['keeper here. shield is up today.', 'come take it on a vulnerable day', 'Keeper No. {no} says gm']

const TIER_WEIGHTS: ReadonlyArray<readonly [Tier, number]> = [
  ['standard', 30],
  ['paragon', 34],
  ['ancient', 18],
  ['legendary', 10],
  ['ancient-legendary', 5],
  ['primal', 2.5],
  ['pal', 0.5],
]

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => vars[key] ?? '')
}

function botTier(rng: Rng): Tier {
  let roll = rng.next() * 100
  for (const [tier, weight] of TIER_WEIGHTS) {
    roll -= weight
    if (roll < 0) return tier
  }
  return 'standard'
}

function reactionsFor(rng: Rng, heat: number): Partial<Record<Reaction, number>> {
  const out: Partial<Record<Reaction, number>> = {}
  const kinds = rng.int(0, heat > 1 ? 3 : 2)
  for (let i = 0; i < kinds; i++) {
    const r = rng.pick(CHAT.reactions)
    out[r] = (out[r] ?? 0) + rng.int(1, Math.ceil(2 + heat * 4))
  }
  return out
}

// A demo player's message in a time slot, if anyone talks then.
export function slotMessage(world: ChatWorld, slot: number): ChatMessage | null {
  // KARAR 21: only real players talk; the room's messages come from the game server.
  if (!SIM_CROWD) return null
  const rng = createRng(`${world.seed}:chat:${slot}`)
  if (!rng.chance(CHAT.talkChance)) return null
  const at = slot * CHAT.slotMs
  if (world.keeper && rng.chance(0.03)) {
    const text = fill(rng.pick(KEEPER), { no: String(world.keeper.no) })
    return { id: `c-${slot}`, at, kind: 'player', handle: world.keeper.handle, tier: 'pal', text, reactions: reactionsFor(rng, 1.5), mine: [], keeperNo: world.keeper.no }
  }
  const handle = makeHandle(rng)
  const text = fill(rng.pick(AMBIENT), { m: world.markets.length > 0 ? rng.pick(world.markets) : 'BTC' })
  return { id: `c-${slot}`, at, kind: 'player', handle, tier: botTier(rng), text, reactions: reactionsFor(rng, 0.4), mine: [] }
}

// Demo players answering something that just happened.
export function reactTo(world: ChatWorld, event: ChatEvent, you: string | null, at: number, salt: string): ChatMessage[] {
  if (!SIM_CROWD) return []
  const rng = createRng(`${world.seed}:chat-react:${salt}`)
  let n = 0
  const say = (text: string, heat: number): ChatMessage => ({
    id: `r-${salt}-${n++}`,
    at,
    kind: 'player',
    handle: makeHandle(rng),
    tier: botTier(rng),
    text,
    reactions: reactionsFor(rng, heat),
    mine: [],
    mentionsYou: you != null && text.includes(you),
  })
  switch (event.kind) {
    case 'move':
      return [say(fill(rng.pick(event.pct >= 0 ? ON_PUMP : ON_DUMP), { m: event.market, pct: fmtPct(event.pct, 'en') }), 1)]
    case 'liquidation': {
      const vars = { m: event.market, lev: String(event.leverage), side: event.side, size: fmtUsdShort(event.sizeUsd, 'en'), loss: fmtUsdShort(event.lossUsd, 'en') }
      const count = event.sizeUsd >= 1_000_000 ? rng.int(2, 3) : 1
      return Array.from({ length: count }, () => say(fill(rng.pick(ON_LIQ), vars), 1.6))
    }
    case 'your-close': {
      if (!you) return []
      const pool = event.liquidated ? ON_YOUR_LIQ : event.pnl >= 0 ? ON_YOUR_WIN : ON_YOUR_LOSS
      return [say(fill(rng.pick(pool), { you, pnl: fmtSignedUsd(event.pnl, 'en') }), 1.2)]
    }
    case 'you-said':
      if (!you) return []
      if (/\bgm\b/i.test(event.text)) return [say(fill(rng.pick(TO_YOUR_GM), { you }), 0.8)]
      return rng.chance(0.4) ? [say(fill(rng.pick(TO_YOU), { you }), 0.6)] : []
  }
}

// The crowd keeps reacting to recent messages, newest first. Messages are ordered oldest to newest.
export function crowdReact(seed: string, messages: readonly ChatMessage[], slot: number): ChatMessage[] {
  if (!SIM_CROWD) return [...messages]
  const rng = createRng(`${seed}:chat-crowd:${slot}`)
  if (messages.length === 0 || !rng.chance(CHAT.reactChance)) return [...messages]
  const index = messages.length - 1 - Math.floor(rng.next() ** 2 * Math.min(messages.length, 12))
  const target = messages[index]
  if (!target || target.kind === 'system') return [...messages]
  const existing = Object.keys(target.reactions) as Reaction[]
  const r = existing.length > 0 && rng.chance(0.7) ? rng.pick(existing) : rng.pick(CHAT.reactions)
  const next: ChatMessage = { ...target, reactions: { ...target.reactions, [r]: (target.reactions[r] ?? 0) + 1 } }
  return messages.map((m, i) => (i === index ? next : m))
}

export function toggleReaction(message: ChatMessage, r: Reaction): ChatMessage {
  const had = message.mine.includes(r)
  const count = Math.max(0, (message.reactions[r] ?? 0) + (had ? -1 : 1))
  const reactions = { ...message.reactions }
  if (count === 0) delete reactions[r]
  else reactions[r] = count
  return { ...message, reactions, mine: had ? message.mine.filter((x) => x !== r) : [...message.mine, r] }
}

// What you type: control characters out, spaces collapsed, at most 140 characters.
export function cleanChatInput(text: string): string | null {
  const cleaned = text
    .replace(/[ -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT.maxLength)
  return cleaned.length > 0 ? cleaned : null
}

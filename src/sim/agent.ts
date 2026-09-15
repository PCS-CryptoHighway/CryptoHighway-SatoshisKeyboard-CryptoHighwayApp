import { MARKETS, type MarketId } from '../config/markets'
import type { Side } from './perps'

// Scripted stand-in for the keyboard's AI. It turns commands into a filled order form and answers
// questions. It never opens or closes a position: the player always presses the key.

export type AgentAction =
  | { type: 'prefill'; marketId?: MarketId; side?: Side; margin?: number }
  | { type: 'triggers'; tp?: number; sl?: number; trailPct?: number }
  | { type: 'close' }

export type AgentReply = { reply: string; action: AgentAction | null }

export type AgentContext = { leverage: number | null; keyboardName: string | null }

const toNumber = (word: string) => Number(word.replace(/[$,%x]/gi, ''))

export function parseCommand(input: string, ctx: AgentContext): AgentReply {
  const text = input.toLowerCase().trim()
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return { reply: 'Say something like "long sol 250".', action: null }

  if (text === 'help' || text === '?') {
    return { reply: 'Try: long sol 250 · short btc · tp 210 · sl 180 · trail 1% · close. I fill the order; you press the key.', action: null }
  }

  if (words[0] === 'close') {
    return { reply: 'The CLOSE key on your position is armed. Press it to take the result. I never pull the trigger.', action: { type: 'close' } }
  }

  if (words[0] === 'tp' || words[0] === 'sl' || words[0] === 'trail') {
    const value = toNumber(words[1] ?? '')
    if (!(value > 0)) return { reply: `Give me a number, like "${words[0]} ${words[0] === 'trail' ? '1%' : '210'}".`, action: null }
    const label = words[0] === 'trail' ? `Trailing stop ${value}%` : `${words[0].toUpperCase()} ${value}`
    const action: AgentAction = words[0] === 'trail' ? { type: 'triggers', trailPct: value } : words[0] === 'tp' ? { type: 'triggers', tp: value } : { type: 'triggers', sl: value }
    return { reply: `${label} is on the order form.`, action }
  }

  const market = MARKETS.find((m) => words.includes(m.id.toLowerCase()) || words.includes(m.name.toLowerCase()))
  const side: Side | undefined = words.some((w) => w === 'long' || w === 'buy') ? 'long' : words.some((w) => w === 'short' || w === 'sell') ? 'short' : undefined

  if (side || market) {
    const amountWord = words.find((w) => /^\$?\d[\d,]*(\.\d+)?$/.test(w))
    const leverageWord = words.find((w) => /^\d+(\.\d+)?x$/.test(w))
    const margin = amountWord ? toNumber(amountWord) : undefined
    const leverageNote =
      leverageWord && ctx.leverage != null && toNumber(leverageWord) !== ctx.leverage
        ? ` Leverage comes from your keyboard: ${ctx.keyboardName ?? 'it'} opens at ${ctx.leverage.toFixed(1)}x, not ${leverageWord}.`
        : ''
    const summary = [side?.toUpperCase(), market?.id, margin ? `$${margin}` : null].filter(Boolean).join(' ')
    return {
      reply: `Order ready: ${summary}.${leverageNote} Press ${side === 'short' ? '↓ SHORT' : '↑ LONG'} to open it. I never pull the trigger.`,
      action: { type: 'prefill', marketId: market?.id, side, margin },
    }
  }

  if (/\bh2o\b|water/.test(text)) return { reply: 'H2O is the water that cools me. A Craft battery takes 1 H2O per 1x of leverage.', action: null }
  if (/\bkeys?\b/.test(text)) return { reply: 'KEYS come only from Craft’s cryptomarket leaderboard. 1 KEYS is 100 million key.', action: null }
  if (/\bgold\b/.test(text)) return { reply: 'gold is fuel. A Play battery costs 1 gold per 1x of leverage.', action: null }
  if (/leverage/.test(text)) return { reply: `Leverage is equipment, not a slider.${ctx.leverage != null ? ` Right now I open at ${ctx.leverage.toFixed(1)}x.` : ''}`, action: null }

  return { reply: 'I turn commands into orders and answer questions. Try "long sol 250" or "help".', action: null }
}

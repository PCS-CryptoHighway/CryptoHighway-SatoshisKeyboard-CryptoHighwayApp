import { describe, expect, it } from 'vitest'
import { AGENT_SCOPE, conditionMet, ema, parseCommand, quoteRealTx, readMarket, readingText, scopeOf, watchMove, type AgentCondition } from '../src/rules/agent'
import type { Candle } from '../src/rules/candles'
import { CHAT, cleanChatInput, crowdReact, reactTo, slotMessage, toggleReaction, type ChatMessage } from '../src/rules/chat'
import { TIERS, leverageOf } from '../src/rules/keyboard'
import { PERPS_FLOW, crossed, flowTotals, liqPrice, slotOpen, stepFlow, whaleLiquidation, type FlowEvent, type FlowPosition } from '../src/rules/perps-flow'
import { botPosition, entryFromOffset, positionPnlPct, toggleFollow } from '../src/rules/social'

const base = { lang: 'en' as const, leverage: 5, keyboardName: "Satoshi's Keyboard Paragon +30" }
const PRICES = { BTC: 100_000, ETH: 2_500, SOL: 100, JUP: 0.5 }

function candles(closes: number[]): Candle[] {
  return closes.map((close, i) => {
    const open = i === 0 ? close : closes[i - 1]!
    return { time: i * 60, open, high: Math.max(open, close) + 0.01, low: Math.min(open, close) - 0.01, close }
  })
}

describe('the keyboard AI', () => {
  it('grows in scope with the tier, never in quality', () => {
    const order = TIERS.map((t) => AGENT_SCOPE[t.id])
    for (let i = 1; i < order.length; i++) {
      expect(order[i]!.watches).toBeGreaterThanOrEqual(order[i - 1]!.watches)
      expect(order[i]!.conditions).toBeGreaterThanOrEqual(order[i - 1]!.conditions)
    }
    expect(scopeOf('standard').conditions).toBe(0)
    expect(scopeOf('paragon').conditions).toBe(1)
    expect(scopeOf('paragon').deep).toBe(false)
    expect(scopeOf('ancient').deep).toBe(true)
    expect(scopeOf(null)).toEqual(AGENT_SCOPE.standard)
  })

  it('runs the game: gold, modes, quests and screens', () => {
    const gold = parseCommand('gold', { ...base, balances: { usd: 10_000, gold: 300, h2o: 40, key: 0 } })
    expect(gold.reply).toContain('60 Fun batteries')
    expect(gold.suggest?.to).toBe('/wallet')
    expect(parseCommand('ranked', { ...base, mode: 'fun' }).action).toEqual({ type: 'mode', to: 'ranked' })
    expect(parseCommand('open forge', base).action).toEqual({ type: 'navigate', to: '/forge' })
    expect(parseCommand('open reforge', base).action).toEqual({ type: 'navigate', to: '/forge' })
    const royale = parseCommand('join royale', base)
    expect(royale.action).toEqual({ type: 'navigate', to: '/arena/royale' })
    expect(royale.reply).toContain('JOIN is yours to press')
    const quests = parseCommand('quests', { ...base, quests: [{ title: 'Do your first forge', value: 0, goal: 1, gold: 40, claimed: false }] })
    expect(quests.reply).toContain('Do your first forge: 0/1')
    expect(quests.suggest?.to).toBe('/streak')
  })

  it('points at the next first step and opens that screen', () => {
    const guide = { done: 3, total: 13, next: { title: 'Your first forge', body: 'The gift Boost Scroll makes Standard +0 → +1 certain.', route: '/forge' as const } }
    const out = parseCommand('what next', { ...base, guide })
    expect(out.action).toEqual({ type: 'navigate', to: '/forge' })
    expect(out.reply).toContain('3 of 13 done')
    expect(out.reply).toContain('Your first forge')
    const allDone = parseCommand('guide', { ...base, guide: { done: 13, total: 13, next: null } })
    expect(allDone.action).toBeNull()
    expect(allDone.suggest?.to).toBe('/streak')
  })

  it('never trades on its own', () => {
    const out = parseCommand('trade for me', base)
    expect(out.action).toBeNull()
    expect(out.reply).toContain('never pull the trigger')
  })

  it('watches and waits within its scope', () => {
    const standard = { ...base, tier: 'standard' as const }
    expect(parseCommand('watch sol eth', standard).action).toBeNull()
    expect(parseCommand('watch sol', standard).action).toEqual({ type: 'watch', markets: ['SOL'] })
    expect(parseCommand('alert sol above 100', standard).action).toBeNull()
    const paragon = { ...base, tier: 'paragon' as const, prices: PRICES }
    expect(parseCommand('alert sol above 100 then long', paragon).action).toEqual({ type: 'condition', condition: { market: 'SOL', op: 'above', price: 100, then: 'long' } })
    expect(parseCommand('alert btc below 95k', paragon).action).toMatchObject({ condition: { market: 'BTC', op: 'below', price: 95_000, then: null } })
    const existing: AgentCondition = { id: 'c', market: 'ETH', op: 'above', price: 3_000, then: null, createdAt: 0 }
    expect(parseCommand('alert sol above 120', { ...paragon, conditions: [existing] }).action).toBeNull()
    expect(conditionMet({ op: 'above', price: 100 }, 100)).toBe(true)
    expect(conditionMet({ op: 'below', price: 100 }, 100.01)).toBe(false)
  })

  it('prepares real swaps only when Jupiter is named', () => {
    expect(parseCommand('buy 10 h2o on jupiter', base).action).toEqual({ type: 'realtx', tx: { from: 'SOL', to: 'H2O', amount: 10, amountIn: 'to' } })
    expect(parseCommand('buy 10 h2o', base).action).toBeNull()
    expect(parseCommand('swap 0.5 sol to keys on jupiter', base).action).toEqual({ type: 'realtx', tx: { from: 'SOL', to: 'KEYS', amount: 0.5, amountIn: 'from' } })
    expect(parseCommand('sell 5 keys on jupiter', base).action).toEqual({ type: 'realtx', tx: { from: 'KEYS', to: 'SOL', amount: 5, amountIn: 'from' } })
    const q = quoteRealTx({ from: 'SOL', to: 'H2O', amount: 10, amountIn: 'to' }, { SOL: 100, USDC: 1, H2O: 0.1, KEYS: 1, JUP: 0.5 })!
    expect(q.getAmount).toBe(10)
    expect(q.usdValue).toBeCloseTo(1)
    expect(q.payAmount).toBeCloseTo(0.01, 5)
    expect(q.minReceived).toBeCloseTo(9.95)
    expect(q.route).toEqual(['SOL', 'USDC', 'H2O'])
  })

  it('reads a market: trend, range and the depth its tier allows', () => {
    expect(ema(Array.from({ length: 20 }, (_, i) => i + 1), 20)).toBeCloseTo(10.5)
    const rising = candles(Array.from({ length: 90 }, (_, i) => 100 + i * 0.02))
    const up = readMarket(rising, 101.8)!
    expect(up.trend).toBe('up')
    expect(up.change1h).toBeGreaterThan(0)
    expect(up.high1h).toBeGreaterThanOrEqual(101.8)
    const flat = readMarket(candles(Array.from({ length: 90 }, () => 100)), 100)!
    expect(flat.trend).toBe('sideways')
    expect(readingText('SOL', up, { tier: 'standard', leverage: 1 })).toContain('open at Ancient')
    expect(readingText('SOL', up, { tier: 'ancient', leverage: 10 })).toContain('EMA 20')
  })

  it('speaks up after a fast five-minute move on a watched market', () => {
    const now = 1_000_000
    const history = Array.from({ length: 31 }, (_, i) => ({ at: now - 300_000 + i * 10_000, price: 100 + i / 30 }))
    expect(watchMove('SOL', history, now)).toBeCloseTo(1, 1)
    const calm = history.map((h, i) => ({ ...h, price: 100 + i / 100 }))
    expect(watchMove('SOL', calm, now)).toBeNull()
    expect(watchMove('SOL', history.slice(-3), now)).toBeNull()
  })
})

describe('Jupiter Perps flow', () => {
  it('puts the liquidation where the collateral runs out', () => {
    expect(liqPrice('long', 100, 10)).toBeCloseTo(90.2)
    expect(liqPrice('short', 100, 10)).toBeCloseTo(109.8)
    expect(liqPrice('long', 100, 250)).toBeCloseTo(99.8)
    expect(crossed({ side: 'long', liq: 99 }, 98.9)).toBe(true)
    expect(crossed({ side: 'short', liq: 101 }, 100.5)).toBe(false)
  })

  it('opens the same big positions for everyone in a slot', () => {
    expect(slotOpen('s', 123, PRICES)).toEqual(slotOpen('s', 123, PRICES))
    let opened = 0
    for (let slot = 0; slot < 2_000; slot++) {
      const p = slotOpen('s', slot, PRICES)
      if (!p) continue
      opened += 1
      expect(p.sizeUsd).toBeGreaterThanOrEqual(PERPS_FLOW.minSizeUsd)
      expect(p.sizeUsd).toBeLessThanOrEqual(PERPS_FLOW.maxSizeUsd)
      expect(PERPS_FLOW.leverages).toContain(p.leverage)
      expect(crossed(p, p.entry)).toBe(false)
    }
    expect(opened / 2_000).toBeGreaterThan(0.3)
    expect(opened / 2_000).toBeLessThan(0.5)
  })

  it('liquidates a position the live price crosses', () => {
    const now = 10_000_000
    const position: FlowPosition = { id: 'p1', owner: 'x', market: 'SOL', side: 'long', sizeUsd: 500_000, leverage: 100, entry: 100, liq: liqPrice('long', 100, 100), openedAt: 0 }
    const slot = Math.floor(now / PERPS_FLOW.slotMs)
    const { state, fresh } = stepFlow('s', { book: [position], lastSlot: slot, events: [] }, { ...PRICES, SOL: 99 }, {}, now)
    const liquidation = fresh.find((e) => e.kind === 'liquidation')
    expect(liquidation).toMatchObject({ position: { id: 'p1' }, price: 99, lossUsd: 5_000 })
    expect(state.book.some((p) => p.id === 'p1')).toBe(false)
    const whale = whaleLiquidation('s', 'SOL', 150, now)!
    expect(whale.kind).toBe('liquidation')
    expect(whale.position.leverage).toBe(250)
    expect(whale.position.liq).toBe(150)
    expect(whale.position.sizeUsd).toBeGreaterThanOrEqual(3_200_000)
  })

  it('adds up liquidations by side over the window', () => {
    const now = 5_000_000
    const p = (side: 'long' | 'short', sizeUsd: number): FlowPosition => ({ id: `${side}${sizeUsd}`, owner: 'x', market: 'SOL', side, sizeUsd, leverage: 10, entry: 100, liq: 90, openedAt: 0 })
    const events: FlowEvent[] = [
      { kind: 'liquidation', id: 'a', at: now - 1_000, position: p('long', 500_000), price: 90, lossUsd: 50_000 },
      { kind: 'liquidation', id: 'b', at: now - 700_000, position: p('short', 200_000), price: 110, lossUsd: 20_000 },
      { kind: 'open', id: 'c', at: now - 2_000, position: p('short', 300_000) },
    ]
    expect(flowTotals(events, now, 600_000)).toEqual({ longsUsd: 500_000, shortsUsd: 0, opens: 1 })
  })
})

describe('Play chat', () => {
  const world = { seed: 's', markets: ['BTC', 'SOL'] as const, keeper: { handle: '@keeper', no: 7 } }

  it('talks on a shared clock, with the keeper’s title', () => {
    expect(slotMessage(world, 5)).toEqual(slotMessage(world, 5))
    let talked = 0
    let keeper = 0
    for (let slot = 0; slot < 4_000; slot++) {
      const m = slotMessage(world, slot)
      if (!m) continue
      talked += 1
      expect(m.text).not.toMatch(/[{}]/)
      if (m.keeperNo === 7) {
        keeper += 1
        expect(m.handle).toBe('@keeper')
      }
    }
    expect(talked / 4_000).toBeGreaterThan(0.35)
    expect(talked / 4_000).toBeLessThan(0.5)
    expect(keeper).toBeGreaterThan(0)
  })

  it('answers your trades and your gm', () => {
    const win = reactTo(world, { kind: 'your-close', market: 'SOL', pnl: 12.5, liquidated: false }, '@me', 0, 'a')
    expect(win).toHaveLength(1)
    expect(win[0]!.text).toContain('@me')
    expect(win[0]!.mentionsYou).toBe(true)
    expect(reactTo(world, { kind: 'liquidation', market: 'SOL', side: 'long', leverage: 250, sizeUsd: 2_000_000, lossUsd: 8_000 }, '@me', 0, 'b').length).toBeGreaterThanOrEqual(2)
    expect(reactTo(world, { kind: 'you-said', text: 'gm all' }, '@me', 0, 'c')[0]!.text).toContain('@me')
    expect(reactTo(world, { kind: 'your-close', market: 'SOL', pnl: 1, liquidated: false }, null, 0, 'd')).toEqual([])
  })

  it('toggles your reactions and lets the crowd add one at a time', () => {
    const m: ChatMessage = { id: 'm', at: 0, kind: 'player', handle: '@a', tier: 'standard', text: 'gm', reactions: { '🔥': 2 }, mine: [] }
    const once = toggleReaction(m, '🔥')
    expect(once.reactions['🔥']).toBe(3)
    expect(once.mine).toEqual(['🔥'])
    const back = toggleReaction(once, '🔥')
    expect(back.reactions['🔥']).toBe(2)
    expect(back.mine).toEqual([])
    const rocket = toggleReaction(m, '🚀')
    expect(toggleReaction(rocket, '🚀').reactions['🚀']).toBeUndefined()
    const count = (list: ChatMessage[]) => list.reduce((n, x) => n + Object.values(x.reactions).reduce((a, b) => a + (b ?? 0), 0), 0)
    for (let slot = 0; slot < 50; slot++) {
      const after = crowdReact('s', [m, once], slot)
      expect(count(after) - count([m, once])).toBeGreaterThanOrEqual(0)
      expect(count(after) - count([m, once])).toBeLessThanOrEqual(1)
    }
  })

  it('cleans what you type', () => {
    expect(cleanChatInput('  hi \n there  ')).toBe('hi there')
    expect(cleanChatInput('x'.repeat(200))).toHaveLength(CHAT.maxLength)
    expect(cleanChatInput('   ')).toBeNull()
  })
})

describe('positions, follow and copy', () => {
  it('gives each player a position that comes from their keyboard', () => {
    const now = Date.parse('2026-09-15T12:00:00Z')
    expect(botPosition('s', '@a', 'paragon', 30, now)).toEqual(botPosition('s', '@a', 'paragon', 30, now))
    let holding = 0
    for (let i = 0; i < 300; i++) {
      const p = botPosition('s', `@p${i}`, 'legendary', 40, now)
      if (!p) continue
      holding += 1
      expect(p.leverage).toBe(leverageOf('legendary', 40))
      expect(p.openedAt).toBeLessThanOrEqual(now)
    }
    expect(holding / 300).toBeGreaterThan(0.4)
    expect(holding / 300).toBeLessThan(0.72)
  })

  it('computes PnL from the remembered entry', () => {
    expect(entryFromOffset({ side: 'long', entryOffset: 0.01 }, 100)).toBeCloseTo(99)
    expect(positionPnlPct({ side: 'long', leverage: 10 }, 99, 100)).toBeCloseTo(10.101, 2)
    expect(positionPnlPct({ side: 'short', leverage: 10 }, 101, 100)).toBeCloseTo(9.901, 2)
  })

  it('follows up to 20 players and unfollows on a second tap', () => {
    const a = { handle: '@a', tier: 'standard' as const, plus: 0 }
    expect(toggleFollow([], a)).toEqual([a])
    expect(toggleFollow([a], a)).toEqual([])
    let list: Array<typeof a> = []
    for (let i = 0; i < 25; i++) list = toggleFollow(list, { ...a, handle: `@p${i}` })
    expect(list).toHaveLength(20)
    expect(list[0]!.handle).toBe('@p24')
  })
})

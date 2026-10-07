import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { fmtInt, fmtPrice, fmtUsdShort } from '@ch/sk-core/core/format'
import { scopeOf } from '@ch/sk-core/rules/agent'
import { tierName } from '@ch/sk-core/rules/keyboard'
import { flowTotals } from '@ch/sk-core/rules/perps-flow'
import { useChat } from '../../../store/chatRuntime'
import { usePerpsFeed } from '../../../store/perpsFlow'
import type { LiveCtx, LiveMap } from './types'

// Live values for the AI agent, Perps flow and social sheets.

const equippedTier = (ctx: LiveCtx) => ctx.game.keyboards.find((k) => k.id === ctx.game.equippedId)?.tier ?? null

const priceOf = (ctx: LiveCtx, symbol: string) => {
  const q = ctx.quote(symbol)
  return q ? `$${fmtPrice(q.price, 'en')}` : '…'
}

export const AGENT_LIVE: LiveMap = {
  'agent.panel': (ctx) => {
    const tier = equippedTier(ctx)
    const scope = scopeOf(tier)
    return [
      ['Scope', tierName(tier ?? 'standard')],
      ['Watching', `${ctx.game.agent.watches.length} of ${scope.watches}`],
      ['Conditions', `${ctx.game.agent.conditions.length} of ${scope.conditions}`],
      ['Readings', scope.deep ? 'deep' : 'brief'],
    ]
  },
  'agent.scope': (ctx) => {
    const tier = equippedTier(ctx)
    const scope = scopeOf(tier)
    return [
      ['Your keyboard', tierName(tier ?? 'standard')],
      ['Markets at once', fmtInt(scope.watches, 'en')],
      ['Conditions at once', fmtInt(scope.conditions, 'en')],
      ['Deep readings', scope.deep ? 'yes' : 'from Ancient'],
    ]
  },
  'agent.watch': (ctx) =>
    ctx.game.agent.watches.length > 0 ? ctx.game.agent.watches.map((m): [string, string] => [m, priceOf(ctx, MARKET_BY_ID[m].symbol)]) : [['Watching', 'nothing yet']],
  'agent.conditions': (ctx) =>
    ctx.game.agent.conditions.length > 0
      ? ctx.game.agent.conditions.map((c): [string, string] => [`${c.market} ${c.op} $${fmtPrice(c.price, 'en')}`, `now ${priceOf(ctx, MARKET_BY_ID[c.market].symbol)}${c.then ? ` · then ${c.then}` : ''}`])
      : [['Conditions', 'none waiting']],
  'agent.realtx': (ctx) => [
    ['SOL', priceOf(ctx, 'SOLUSDT')],
    ['JUP', priceOf(ctx, 'JUPUSDT')],
    ['H2O', priceOf(ctx, 'SIM:H2OUSD')],
    ['KEYS', priceOf(ctx, 'SIM:KEYSUSD')],
  ],
  'perps.flow': (ctx) => {
    const events = usePerpsFeed.getState().events
    if (events.length === 0) return [['Flow', 'OFFLINE']]
    const totals = flowTotals(events, ctx.now, 10 * 60_000)
    return [
      ['Longs liquidated, 10 min', fmtUsdShort(totals.longsUsd, 'en')],
      ['Shorts liquidated, 10 min', fmtUsdShort(totals.shortsUsd, 'en')],
      ['Big opens, 10 min', fmtInt(totals.opens, 'en')],
    ]
  },
  'social.chat': () => {
    const chat = useChat.getState()
    return [
      ['Messages in the room', fmtInt(chat.messages.length, 'en')],
      ['Mentions of you', fmtInt(chat.mentions, 'en')],
    ]
  },
  'social.board': (ctx) => [
    ['Following', `${fmtInt(ctx.game.social.following.length, 'en')} of 20`],
    ['Latest follows', ctx.game.social.following.slice(0, 3).map((f) => f.handle).join(', ') || 'nobody yet'],
  ],
}

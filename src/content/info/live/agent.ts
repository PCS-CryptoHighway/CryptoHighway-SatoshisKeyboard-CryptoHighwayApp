import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { fmtInt, fmtPrice, fmtUsdShort } from '@ch/sk-core/core/format'
import { scopeOf } from '@ch/sk-core/rules/agent'
import { tierName } from '@ch/sk-core/rules/keyboard'
import { flowTotals } from '@ch/sk-core/rules/perps-flow'
import { useChat } from '../../../store/chatRuntime'
import { usePerpsFeed } from '../../../store/perpsFlow'
import { lang, liveT } from './lt'
import type { LiveCtx, LiveMap } from './types'

// Live values for the AI agent, Perps flow and social sheets.

const L = liveT('liveAgent')

const equippedTier = (ctx: LiveCtx) => ctx.game.keyboards.find((k) => k.id === ctx.game.equippedId)?.tier ?? null

const priceOf = (ctx: LiveCtx, symbol: string) => {
  const q = ctx.quote(symbol)
  return q ? `$${fmtPrice(q.price, lang())}` : '…'
}

export const AGENT_LIVE: LiveMap = {
  'agent.panel': (ctx) => {
    const tier = equippedTier(ctx)
    const scope = scopeOf(tier)
    return [
      [L('panel.scope'), tierName(tier ?? 'standard')],
      [L('panel.watching'), L('nOfMax', { n: fmtInt(ctx.game.agent.watches.length, lang()), max: fmtInt(scope.watches, lang()) })],
      [L('panel.conditions'), L('nOfMax', { n: fmtInt(ctx.game.agent.conditions.length, lang()), max: fmtInt(scope.conditions, lang()) })],
      [L('panel.readings'), scope.deep ? L('panel.deep') : L('panel.brief')],
    ]
  },
  'agent.scope': (ctx) => {
    const tier = equippedTier(ctx)
    const scope = scopeOf(tier)
    return [
      [L('scope.keyboard'), tierName(tier ?? 'standard')],
      [L('scope.markets'), fmtInt(scope.watches, lang())],
      [L('scope.conditions'), fmtInt(scope.conditions, lang())],
      [L('scope.deep'), scope.deep ? L('yes') : L('scope.fromAncient')],
    ]
  },
  'agent.watch': (ctx) =>
    ctx.game.agent.watches.length > 0 ? ctx.game.agent.watches.map((m): [string, string] => [m, priceOf(ctx, MARKET_BY_ID[m].symbol)]) : [[L('panel.watching'), L('watch.none')]],
  'agent.conditions': (ctx) =>
    ctx.game.agent.conditions.length > 0
      ? ctx.game.agent.conditions.map((c): [string, string] => [`${c.market} ${c.op} $${fmtPrice(c.price, lang())}`, L(c.then ? 'cond.nowThen' : 'cond.now', { price: priceOf(ctx, MARKET_BY_ID[c.market].symbol), then: c.then })])
      : [[L('panel.conditions'), L('cond.none')]],
  'agent.realtx': (ctx) => [
    ['SOL', priceOf(ctx, 'SOLUSDT')],
    ['JUP', priceOf(ctx, 'JUPUSDT')],
    ['H2O', priceOf(ctx, 'SIM:H2OUSD')],
    ['KEYS', priceOf(ctx, 'SIM:KEYSUSD')],
  ],
  'perps.flow': (ctx) => {
    const events = usePerpsFeed.getState().events
    if (events.length === 0) return [[L('flow.title'), L('flow.offline')]]
    const totals = flowTotals(events, ctx.now, 10 * 60_000)
    return [
      [L('flow.longs'), fmtUsdShort(totals.longsUsd, lang())],
      [L('flow.shorts'), fmtUsdShort(totals.shortsUsd, lang())],
      [L('flow.opens'), fmtInt(totals.opens, lang())],
    ]
  },
  'social.chat': () => {
    const chat = useChat.getState()
    return [
      [L('chat.messages'), fmtInt(chat.messages.length, lang())],
      [L('chat.mentions'), fmtInt(chat.mentions, lang())],
    ]
  },
  'social.board': (ctx) => [
    [L('board.following'), L('nOfMax', { n: fmtInt(ctx.game.social.following.length, lang()), max: fmtInt(20, lang()) })],
    [L('board.latest'), ctx.game.social.following.slice(0, 3).map((f) => f.handle).join(', ') || L('board.nobody')],
  ],
}

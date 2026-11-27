import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { fmtInt, fmtPrice, fmtUsdShort } from '@ch/sk-core/core/format'
import { scopeOf } from '@ch/sk-core/rules/agent'
import { tierName } from '@ch/sk-core/rules/keyboard'
import { useChat } from '../../../store/chatRuntime'
import { useServerFlow, useServerFlowLiquidations } from '../../../store/perpsFlow'
import { t } from '../../../i18n'
import { lang, liveT } from './lt'
import type { LiveCtx, LiveMap } from './types'

// Live values for the AI agent, Perps flow and social sheets.

const L = liveT('liveAgent')

// The flow's server states in the words ServerLine shows on the panel (screens/forge/ServerLine.tsx).
const SERVER_LINE: Partial<Record<string, string>> = { closed: 'account:server.closed', 'signed-out': 'account:server.accountRequired', malformed: 'account:server.malformed' }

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
  // The server's flow (GET /sk/flow, KARAR 135 a): its 10-minute liquidation sums, and the big positions it lists as
  // opened inside that window and still open (a big open already closed is no longer listed).
  'perps.flow': () => {
    const answer = useServerFlow.getState().answer
    // OFFLINE only when there was no answer (KARAR 93 b); the other states say the panel's own approved lines.
    if (!answer) return [[L('flow.title'), String(t('terminal:akis.bekliyor'))]]
    if (!answer.ok) return [[L('flow.title'), answer.reason === 'offline' ? L('flow.offline') : String(t(SERVER_LINE[answer.reason] ?? 'account:server.refused', { code: answer.code ?? answer.reason }))]]
    const flow = answer.data
    const since = Date.parse(flow.at) - flow.windowMs
    const opens = flow.items.filter((i) => i.kind === 'open' && Date.parse(i.at) >= since).length
    // The last 24 hours' big liquidations (GET /sk/flow/liquidations, at most 20): market, side, leverage and size band.
    const liq = useServerFlowLiquidations.getState().answer
    const rows: Array<[string, string]> = liq?.ok
      ? liq.data.items.map((i): [string, string] => [
          `${i.marketId} ${String(t(i.side === 'long' ? 'terminalScreen:side.long' : 'terminalScreen:side.short'))} ${i.leverage}x`,
          i.band.maxUsd == null ? `${fmtUsdShort(i.band.minUsd, lang())}+` : `${fmtUsdShort(i.band.minUsd, lang())}–${fmtUsdShort(i.band.maxUsd, lang())}`,
        ])
      : []
    return [
      [L('flow.longs'), fmtUsdShort(flow.liq10m.longs, lang())],
      [L('flow.shorts'), fmtUsdShort(flow.liq10m.shorts, lang())],
      [L('flow.opens'), fmtInt(opens, lang())],
      ...rows,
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

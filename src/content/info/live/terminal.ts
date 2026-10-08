import { ARCADE_MARKET_BY_ID, type ArcadeMarketId } from '@ch/sk-core/config/arcade-markets'
import { DEMO } from '@ch/sk-core/config/demo-params'
import type { Mode } from '@ch/sk-core/rules/keyboard'
import { MARKETS, MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { fmtAgo, fmtAmount, fmtDays, fmtDuration, fmtInt, fmtKeys, fmtMultiplier, fmtNum, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { NETWORK_FEE_SOL, networkFeeInH2O } from '@ch/sk-core/rules/nft'
import { MAINTENANCE_RATE, markPosition, trailStopPrice } from '@ch/sk-core/rules/perps'
import { nextUsMarketChange, usMarketOpen } from '@ch/sk-core/rules/usMarket'
import { TERMINAL_SOURCE, useServerTerminal } from '../../../store/sunucu/terminal'
import type { LiveCtx, LiveFn, LiveMap, LiveRows } from './types'

// Live values for the terminal, Craft, leaderboards, Arcade and event market sheets.

const DAY = 86_400_000
const THIN: ArcadeMarketId[] = ['KEYS', 'H2O', 'SPCX']

// 2 days 4:05:09 past a day, h:mm:ss under it.
const span = (ms: number) => (ms >= DAY ? `${fmtDays(Math.floor(ms / DAY))} ${fmtDuration(ms % DAY)}` : fmtDuration(ms))
const onOff = (on: boolean) => (on ? 'on' : 'off')
const feedLabel = (status: string) => (status === 'live' ? 'LIVE' : status === 'offline' ? 'OFFLINE' : 'connecting')

const equipped = (ctx: LiveCtx) => ctx.game.keyboards.find((k) => k.id === ctx.game.equippedId)

// The position on the equipped keyboard (or the first open one), marked at the live price.
function marked(ctx: LiveCtx, equippedOnly = false) {
  const pos = ctx.game.positions.find((p) => p.keyboardId === ctx.game.equippedId) ?? (equippedOnly ? undefined : ctx.game.positions[0])
  const quote = pos ? ctx.quote(MARKET_BY_ID[pos.marketId].symbol) : undefined
  return pos && quote ? { pos, m: markPosition(pos, quote.price, ctx.now) } : null
}

const cutoffIn = (ctx: LiveCtx) => span(nextCutoffAt(ctx.game.competition.windowStart) - ctx.now)

// Closed trades of one mode since the last cutoff, gifted First Strike trades left out, as the cutoff counts them.
const sinceCutoff = (ctx: LiveCtx, mode: Mode) =>
  ctx.game.history.filter((t) => (t.mode ?? 'fun') === mode && !t.waived && t.closedAt >= ctx.game.competition.windowStart)

const dayPct = (ctx: LiveCtx, pnl: number) => fmtPct((pnl / Math.max(1, ctx.game.competition.startBalance)) * 100, 'en')

function monthCosts(ctx: LiveCtx): number {
  const d = new Date(ctx.now)
  const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
  return ctx.game.history.filter((t) => t.closedAt >= start).reduce((n, t) => n + t.costs.total, 0)
}

const feedRows: LiveFn = (ctx) =>
  MARKETS.map((m): [string, string] => {
    const q = ctx.quote(m.symbol)
    return [m.id, q ? `$${fmtPrice(q.price, 'en')} · ${feedLabel(q.status)}` : '—']
  })

const batteryRows: LiveFn = (ctx) => {
  const kb = equipped(ctx)
  if (!kb) return []
  const leverage = leverageOf(kb.tier, kb.plus)
  const play = batteryCost('fun', leverage)
  const craft = batteryCost('ranked', leverage)
  const { gold, h2o } = ctx.game.balances
  return [
    ['Loaded', `${fmtInt(kb.batteries, 'en')} Play · ${fmtInt(kb.craftBatteries ?? 0, 'en')} Craft`],
    ['Play battery', `${fmtAmount(play.gold, 'en', 1)} gold`],
    ['Craft battery', `${fmtAmount(craft.gold, 'en', 1)} gold + ${fmtAmount(craft.h2o, 'en', 1)} H2O`],
    ['You hold', `${fmtAmount(gold, 'en')} gold · ${fmtAmount(h2o, 'en')} H2O`],
  ]
}

const arcadeDay: LiveFn = (ctx) => {
  const day = ctx.game.arcade.filter((e) => e.settlement && e.closeAt > ctx.game.competition.windowStart)
  return [
    ['Arcade profit today', fmtSignedUsd(day.reduce((n, e) => n + (e.settlement?.profit ?? 0), 0), 'en')],
    ['Rounds today', fmtInt(day.length, 'en')],
    ['Cutoff in', cutoffIn(ctx)],
  ]
}

export const TERMINAL_LIVE: LiveMap = {
  'terminal.markets': feedRows,
  'terminal.feed': feedRows,
  'terminal.leverage': (ctx) => {
    const kb = equipped(ctx)
    return kb ? [['Keyboard', displayName(kb)], ['Leverage', fmtLeverage(leverageOf(kb.tier, kb.plus), 'en')]] : []
  },
  'terminal.equip': (ctx) => {
    const kb = equipped(ctx)
    return [
      ['Keyboards', fmtInt(ctx.game.keyboards.length, 'en')],
      ['Equipped', kb ? displayName(kb) : 'none'],
      ['Open positions', fmtInt(ctx.game.positions.length, 'en')],
    ]
  },
  'terminal.side': (ctx) => {
    const kb = equipped(ctx)
    if (!kb) return []
    const craft = ctx.game.terminalMode === 'ranked'
    return [
      ['Mode', craft ? 'Craft' : 'Play'],
      ['Leverage', fmtLeverage(leverageOf(kb.tier, kb.plus), 'en')],
      ['Batteries loaded', fmtInt(craft ? (kb.craftBatteries ?? 0) : kb.batteries, 'en')],
    ]
  },
  'terminal.battery': batteryRows,
  'terminal.margin': (ctx) => [
    ['Virtual balance', fmtUsd(ctx.game.balances.usd, 'en')],
    ['In open positions', fmtUsd(ctx.game.positions.reduce((n, p) => n + p.margin, 0), 'en')],
  ],
  'terminal.costs': (ctx) => {
    const x = marked(ctx)
    const rows: LiveRows = x
      ? x.pos.waived
        ? [['This position', 'costs gifted']]
        : [
            ['Paid at open', fmtUsd(x.pos.openFee + x.pos.impactFee + x.pos.entrySlippageUsd, 'en')],
            ['Borrow so far', fmtUsd(x.m.borrow, 'en')],
            ['Close fee now', fmtUsd(x.m.closeFee, 'en')],
          ]
      : []
    return [...rows, ['Costs this month', fmtUsd(monthCosts(ctx), 'en')]]
  },
  'terminal.liquidation': (ctx) => {
    const x = marked(ctx)
    return x
      ? [
          ['Mark', `$${fmtPrice(x.m.price, 'en')}`],
          ['Liquidation', `$${fmtPrice(x.m.liqPrice, 'en')}`],
          ['Equity', fmtUsd(x.m.equity, 'en')],
          ['Liquidates at equity', fmtUsd(x.pos.size * MAINTENANCE_RATE, 'en')],
        ]
      : []
  },
  'terminal.orders': (ctx) => {
    const pos = ctx.game.positions.find((p) => p.keyboardId === ctx.game.equippedId) ?? ctx.game.positions[0]
    if (!pos) return []
    const trail = trailStopPrice(pos)
    return [
      ['Stop-loss', pos.sl != null ? `$${fmtPrice(pos.sl, 'en')}` : 'off'],
      ['Take-profit', pos.tp != null ? `$${fmtPrice(pos.tp, 'en')}` : 'off'],
      ['Trailing stop', trail != null ? `$${fmtPrice(trail, 'en')} · ${fmtNum(pos.trailPct ?? 0, 'en', 2)}%` : 'off'],
    ]
  },
  'terminal.position': (ctx) => {
    const x = marked(ctx)
    return x
      ? [
          ['Net PnL', `${fmtSignedUsd(x.m.pnlNet, 'en')} · ${fmtPct(x.m.pnlPct, 'en')}`],
          ['Held', fmtAgo(x.m.heldMs)],
          ['Open positions', fmtInt(ctx.game.positions.length, 'en')],
        ]
      : []
  },
  'terminal.close': (ctx) => {
    const x = marked(ctx)
    return x
      ? [
          ['Back to your balance now', fmtUsd(Math.max(0, x.m.equity), 'en')],
          ['Net PnL', fmtSignedUsd(x.m.pnlNet, 'en')],
          ['Close fee', fmtUsd(x.m.closeFee, 'en')],
        ]
      : []
  },
  'terminal.heat': (ctx) => {
    const x = marked(ctx, true)
    return x ? [['Net PnL %', fmtPct(x.m.pnlPct, 'en')], ['Heat', fmtNum(Math.max(-1, Math.min(1, x.m.pnlPct / 5)), 'en', 2)]] : []
  },
  'terminal.history': (ctx) => {
    // The game server's record, Ed25519-signed (store/sunucu/terminal.ts); without it only this browser's records,
    // which nobody signs: the browser's own HMAC is not called a signature (W4-yazma).
    if (TERMINAL_SOURCE === 'server') {
      const page = useServerTerminal.getState().trades?.data
      const last = page?.items[0]
      return page
        ? [
            ['Records shown', fmtInt(page.items.length, 'en')],
            ['Costs this month', fmtUsd(page.monthCostsUsd, 'en')],
            ['Last close', last ? `${fmtAgo(ctx.now - Date.parse(last.closedAt))} ago` : 'none yet'],
            ['Signing key', last?.signatureKeyId ?? '—'],
          ]
        : []
    }
    const last = ctx.game.history[0]
    return [
      ['Records in this browser', fmtInt(ctx.game.history.length, 'en')],
      ['Costs this month', fmtUsd(monthCosts(ctx), 'en')],
      ['Last close', last ? `${fmtAgo(ctx.now - last.closedAt)} ago` : 'none yet'],
      ['Server signature', 'none · kept in this browser'],
    ]
  },
  'terminal.leaderboard': (ctx) => {
    const trades = sinceCutoff(ctx, 'fun')
    return [
      ['Your day %', dayPct(ctx, trades.reduce((n, t) => n + t.pnlNet, 0))],
      ['Play trades closed', fmtInt(trades.length, 'en')],
      ['Balance at the last cutoff', fmtUsd(ctx.game.competition.startBalance, 'en')],
      ['Cutoff in', cutoffIn(ctx)],
    ]
  },

  'craft.mode': (ctx) => {
    const { gold, h2o, key } = ctx.game.balances
    return [
      ['Mode', ctx.game.terminalMode === 'ranked' ? 'Craft' : 'Play'],
      ['Balances', `${fmtAmount(gold, 'en')} gold · ${fmtAmount(h2o, 'en')} H2O · ${fmtKeys(key, 'en')}`],
    ]
  },
  'craft.battery': batteryRows,
  'craft.fee': (ctx) => {
    const quote = ctx.quote('SOLUSDT')
    const sol = quote?.price ?? DEMO.nft.solUsdFallback
    return [
      ['SOL price', quote ? `$${fmtPrice(sol, 'en')}` : `$${fmtPrice(sol, 'en')} (fallback)`],
      ['Network fee', `${NETWORK_FEE_SOL} SOL = ${fmtAmount(networkFeeInH2O(sol, DEMO.nft.h2oUsd, DEMO.nft.marginPct), 'en')} H2O`],
    ]
  },
  'craft.trial': (ctx) => {
    const kb = equipped(ctx)
    return kb ? [['Equipped', displayName(kb)], ['Craft', kb.trialEndsAt == null ? 'allowed' : `blocked · trial ends in ${fmtDuration(kb.trialEndsAt - ctx.now)}`]] : []
  },
  'craft.lanes': (ctx) => {
    const trades = sinceCutoff(ctx, 'ranked')
    return [
      ['Craft trades today', fmtInt(trades.length, 'en')],
      ['Trade PnL average', trades.length ? fmtPct(trades.reduce((n, t) => n + t.pnlPct, 0) / trades.length, 'en') : '—'],
      ['Account %', dayPct(ctx, trades.reduce((n, t) => n + t.pnlNet, 0))],
      ['Cutoff in', cutoffIn(ctx)],
    ]
  },
  'craft.team': (ctx) => [
    ['Your account % today', dayPct(ctx, sinceCutoff(ctx, 'ranked').reduce((n, t) => n + t.pnlNet, 0))],
    ['Cutoff in', cutoffIn(ctx)],
  ],
  'craft.privacy': (ctx) => [
    ['Hide live positions', onOff(ctx.game.craftPrivacy.hideLive)],
    ['Block copying', onOff(ctx.game.craftPrivacy.blockCopy)],
  ],
  'craft.cutoff': (ctx) => [
    ['Next cutoff in', cutoffIn(ctx)],
    ['Last cutoff', ctx.game.cutoffs[0]?.summary ?? 'none yet'],
    ['KEYS token account', ctx.game.competition.firstKeysPaid ? 'open' : 'opens with your first KEYS reward'],
  ],

  'boards.periods': (ctx) => {
    const d = new Date(ctx.now)
    const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
    const monday = midnight + ((8 - d.getUTCDay()) % 7 || 7) * DAY
    const firstOfMonth = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
    return [
      ['Daily cutoff in', cutoffIn(ctx)],
      ['Weekly board closes in', span(monday - ctx.now)],
      ['Monthly board closes in', span(firstOfMonth - ctx.now)],
    ]
  },
  'boards.unrewarded': (ctx) => {
    const trades = sinceCutoff(ctx, 'ranked')
    return [
      ['Your volume', fmtUsd(trades.reduce((n, t) => n + t.size, 0), 'en')],
      ['Your win rate', trades.length ? `${fmtNum((trades.filter((t) => t.pnlNet > 0).length / trades.length) * 100, 'en', 0)}%` : '—'],
      ['Trades counted', fmtInt(trades.length, 'en')],
    ]
  },
  'boards.play': (ctx) => {
    const last = ctx.game.cutoffs[0]
    return [
      ['Your Play trades today', fmtInt(sinceCutoff(ctx, 'fun').length, 'en')],
      ['Last cutoff', last ? (last.h2o > 0 || last.gold > 0 ? `${fmtAmount(last.h2o, 'en')} H2O · ${fmtAmount(last.gold, 'en')} gold` : 'no Play reward') : 'none yet'],
      ['Cutoff in', cutoffIn(ctx)],
    ]
  },
  'boards.records': (ctx) => {
    const last = ctx.game.cutoffs[0]
    return [
      ['Your signed records', fmtInt(ctx.game.history.length, 'en')],
      ['Last cutoff', last ? `${fmtAgo(ctx.now - last.cutoffAt)} ago` : 'none yet'],
    ]
  },

  'arcade.page': (ctx) => {
    const open = usMarketOpen(ctx.now) || ctx.game.usMarketForced
    return [...arcadeDay(ctx), ['Stock pools', open ? 'open' : 'paused, US exchange closed']]
  },
  'arcade.board': arcadeDay,
  'arcade.round': (ctx) => {
    const e = ctx.game.arcade.find((x) => !x.settlement)
    if (!e) return []
    return [
      ['Your round', `${ARCADE_MARKET_BY_ID[e.market].name} ${Math.round((e.closeAt - e.lockAt) / 60_000)} min · ${e.side.toUpperCase()} ${fmtUsd(e.stake, 'en')}`],
      e.lockPrice == null ? ['Locks in', fmtDuration(e.lockAt - ctx.now)] : ['Lock price', `$${fmtPrice(e.lockPrice, 'en')}`],
      ['Closes in', fmtDuration(e.closeAt - ctx.now)],
    ]
  },
  'arcade.running': (ctx) => {
    const e = ctx.game.arcade.find((x) => !x.settlement && x.lockPrice != null)
    if (!e || e.lockPrice == null) return []
    const price = ctx.quote(ARCADE_MARKET_BY_ID[e.market].symbol)?.price
    return [
      ['Your running round', `${ARCADE_MARKET_BY_ID[e.market].name} · ${e.side.toUpperCase()} ${fmtUsd(e.stake, 'en')}`],
      ['Lock price', `$${fmtPrice(e.lockPrice, 'en')}`],
      ['Price now', price != null ? `$${fmtPrice(price, 'en')}` : '—'],
      ['Ahead', price == null || price === e.lockPrice ? 'level' : price > e.lockPrice ? 'UP' : 'DOWN'],
    ]
  },
  'arcade.pool': (ctx) => {
    const e = ctx.game.arcade.find((x) => x.finalPools != null)
    const pools = e?.finalPools
    if (!e || !pools) return []
    const side = e.side === 'up' ? pools.up : pools.down
    return [
      ['Last locked pool', fmtUsd(pools.up + pools.down, 'en')],
      [`Your side, ${e.side.toUpperCase()}`, fmtUsd(side, 'en')],
      ['Multiple if it wins', side > 0 ? fmtMultiplier((pools.up + pools.down) / side, 'en', { min: 2, max: 2 }) : '—'],
    ]
  },
  'arcade.stocks': (ctx) => {
    const open = usMarketOpen(ctx.now)
    const next = nextUsMarketChange(ctx.now)
    return [
      ['US exchange', open ? 'open' : ctx.game.usMarketForced ? 'closed · opened by the presenter' : 'closed'],
      [next.opens ? 'Opens in' : 'Closes in', span(next.at - ctx.now)],
    ]
  },
  'arcade.thin': (ctx) =>
    THIN.map((id): [string, string] => {
      const market = ARCADE_MARKET_BY_ID[id]
      const q = ctx.quote(market.symbol)
      return [market.name, q ? `$${fmtPrice(q.price, 'en')} · ${feedLabel(q.status)}` : '—']
    }),
  'arcade.history': (ctx) => {
    let streak = 0
    for (const e of ctx.game.arcade) {
      if (!e.settlement) continue
      if (e.settlement.outcome !== 'win') break
      streak++
    }
    const settled = ctx.game.arcade.filter((e) => e.settlement)
    return [
      ['Entries kept', fmtInt(ctx.game.arcade.length, 'en')],
      ['Wins in a row', fmtInt(streak, 'en')],
      ['Profit on those rounds', fmtSignedUsd(settled.reduce((n, e) => n + (e.settlement?.profit ?? 0), 0), 'en')],
    ]
  },
  'events.page': (ctx) => {
    const open = ctx.game.eventPositions.filter((p) => p.payout == null)
    const settled = ctx.game.eventPositions.filter((p) => p.payout != null)
    return [
      ['Open positions', fmtInt(open.length, 'en')],
      ['Virtual dollars in', fmtUsd(open.reduce((n, p) => n + p.cost, 0), 'en')],
      ['Settled PnL', fmtSignedUsd(settled.reduce((n, p) => n + (p.payout ?? 0) - p.cost, 0), 'en')],
    ]
  },
  'events.contract': (ctx) => {
    const p = ctx.game.eventPositions[0]
    if (!p) return []
    return [
      ['Last buy', `${p.side.toUpperCase()} ${fmtNum(p.shares, 'en', 2)} @ ${p.priceCents}¢`],
      ['Cost', fmtUsd(p.cost, 'en')],
      ['Pays if right', fmtUsd(p.shares, 'en')],
      ['Result', p.payout == null ? 'open' : fmtSignedUsd(p.payout - p.cost, 'en')],
    ]
  },
}

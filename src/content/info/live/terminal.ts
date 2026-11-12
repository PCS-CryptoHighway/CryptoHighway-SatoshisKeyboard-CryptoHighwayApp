import { ARCADE_MARKET_BY_ID, type ArcadeMarketId } from '@ch/sk-core/config/arcade-markets'
import type { Mode } from '@ch/sk-core/rules/keyboard'
import { MARKETS, MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { fmtAmount, fmtDuration, fmtInt, fmtKeys, fmtMultiplier, fmtNum, fmtPct, fmtPercent, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { MAINTENANCE_RATE, markPosition, trailStopPrice } from '@ch/sk-core/rules/perps'
import { nextUsMarketChange, usMarketOpen } from '@ch/sk-core/rules/usMarket'
import { fmtDaysT } from '../../../i18n/days'
import { TERMINAL_SOURCE, useServerTerminal } from '../../../store/sunucu/terminal'
import { rewardSummary } from '../../../store/noticeText'
import { useArcade } from '../../../store/sunucu/arcade'
import type { Answer } from '../../../store/sunucu/ekonomi'
import type { ArcadeEntrySummary, ArcadePools, ArcadeSide } from '../../../api/arcade'
import { payoutMultiple } from '@ch/sk-core/rules/arcade'
import { t } from '../../../i18n'
import { UNKNOWN } from './growth'
import { lang, liveT } from './lt'
import type { LiveCtx, LiveFn, LiveMap, LiveRows } from './types'
import { fmtAgoT } from '../../../i18n/ago'

// Live values for the terminal, Craft, leaderboards, Arcade and event market sheets.

const L = liveT('liveTerminal')

const DAY = 86_400_000
const THIN: ArcadeMarketId[] = ['KEYS', 'H2O', 'SPCX']

// 2 days 4:05:09 past a day, h:mm:ss under it.
const span = (ms: number) => (ms >= DAY ? `${fmtDaysT(Math.floor(ms / DAY))} ${fmtDuration(ms % DAY)}` : fmtDuration(ms))
const onOff = (on: boolean) => L(on ? 'on' : 'off')
const feedLabel = (status: string) => L(status === 'live' ? 'feed.live' : status === 'offline' ? 'feed.offline' : status === 'lastTrade' ? 'feed.lastTrade' : 'feed.connecting')
const modeName = (ranked: boolean) => L(ranked ? 'mode.craft' : 'mode.play')
const ago = (ms: number) => L('ago', { time: fmtAgoT(ms) })
const usd = (price: number) => `$${fmtPrice(price, lang())}`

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

const dayPct = (ctx: LiveCtx, pnl: number) => fmtPct((pnl / Math.max(1, ctx.game.competition.startBalance)) * 100, lang())

function monthCosts(ctx: LiveCtx): number {
  const d = new Date(ctx.now)
  const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
  return ctx.game.history.filter((t) => t.closedAt >= start).reduce((n, t) => n + t.costs.total, 0)
}

const feedRows: LiveFn = (ctx) =>
  MARKETS.map((m): [string, string] => {
    const q = ctx.quote(m.symbol)
    return [m.id, q ? `${usd(q.price)} · ${feedLabel(q.status)}` : '—']
  })

const batteryRows: LiveFn = (ctx) => {
  const kb = equipped(ctx)
  if (!kb) return []
  const leverage = leverageOf(kb.tier, kb.plus)
  const play = batteryCost('fun', leverage)
  const craft = batteryCost('ranked', leverage)
  const { gold, h2o } = ctx.game.balances
  return [
    [L('battery.loaded'), L('battery.loadedValue', { play: fmtInt(kb.batteries, lang()), craft: fmtInt(kb.craftBatteries ?? 0, lang()) })],
    [L('battery.play'), L('gold', { gold: fmtAmount(play.gold, lang(), 1) })],
    [L('battery.craft'), L('goldPlusH2o', { gold: fmtAmount(craft.gold, lang(), 1), h2o: fmtAmount(craft.h2o, lang(), 1) })],
    [L('battery.hold'), L('goldDotH2o', { gold: fmtAmount(gold, lang()), h2o: fmtAmount(h2o, lang()) })],
  ]
}

// W-5 (DERSLER KARAR 135 b): the Arcade sheets say what /sk/arcade answered, as the Arcade screen holds it
// (store/sunucu/arcade.ts); the browser's own Arcade ledger is not read. While there is no answer, each sheet says the
// screen's ServerLine sentence for that state, in the same order (OFFLINE only when there was no answer, KARAR 93 b).
function stateLine(answer: Answer<unknown> | undefined): string | null {
  if (!answer) return String(t('account:server.asking'))
  const f = answer.failure
  if (!f) return null
  if (f.code === 'ACCOUNT_REQUIRED' || f.reason === 'signed-out') return String(t('account:server.accountRequired'))
  if (f.reason === 'closed') return String(t('account:server.closed'))
  if (f.reason === 'offline') return String(t('account:server.offline'))
  if (f.reason === 'malformed') return String(t('account:server.malformed'))
  return String(t('account:server.refused', { code: f.code ?? String(f.reason) }))
}

const arcadeName = (market: string) => ARCADE_MARKET_BY_ID[market as ArcadeMarketId]?.name ?? market
const arcadeSymbol = (market: string) => ARCADE_MARKET_BY_ID[market as ArcadeMarketId]?.symbol
const followed = (id: string) => useArcade.getState().followed[id]?.data ?? null
// The server's lock price for my entry, once it has told this page (GET /sk/arcade/entry/:id).
const serverLock = (e: ArcadeEntrySummary) => {
  const s = followed(e.id)
  return s && s.status !== 'OPEN' ? s.lockPrice : null
}

// My server entries (newest first); a sheet with no answer says the state's line under its own label.
function withEntries(label: string, rows: (entries: ArcadeEntrySummary[], winsInARow: number) => LiveRows): LiveRows {
  const answer = useArcade.getState().entries
  const line = stateLine(answer)
  return line != null || !answer?.data ? [[label, line ?? UNKNOWN]] : rows(answer.data.entries, answer.data.winsInARow)
}

// The last locked pool of mine the server has told: the followed entry's final pools, else its round's result row.
function lastPool(entries: ArcadeEntrySummary[]): { e: ArcadeEntrySummary; pools: ArcadePools; multiple: number | null } | null {
  const { results } = useArcade.getState()
  for (const e of entries) {
    if (e.status !== 'SETTLED' && e.status !== 'VOID') continue
    const s = followed(e.id)
    if (s && (s.status === 'SETTLED' || s.status === 'VOID')) return { e, pools: s.finalPools, multiple: s.multiple }
    const row = results[e.poolId]?.data?.results.find((r) => r.roundId === e.roundId)
    if (row) return { e, pools: row.pools, multiple: null }
  }
  return null
}
const sideOf = (side: ArcadeSide) => side.toUpperCase()

// Today's Arcade on the server board (GET /sk/arcade/board?window=today): my row, or nothing yet.
const arcadeDay: LiveFn = (ctx) => {
  const board = useArcade.getState().board
  const line = stateLine(board)
  const me = board?.data?.me ?? null
  return [
    [L('arcade.profitToday'), line ?? fmtSignedUsd(me?.profit ?? 0, lang())],
    [L('arcade.roundsToday'), line ?? fmtInt(me?.rounds ?? 0, lang())],
    [L('cutoffIn'), cutoffIn(ctx)],
  ]
}

export const TERMINAL_LIVE: LiveMap = {
  'terminal.markets': feedRows,
  'terminal.feed': feedRows,
  'terminal.leverage': (ctx) => {
    const kb = equipped(ctx)
    return kb ? [[L('keyboard'), displayName(kb)], [L('leverage'), fmtLeverage(leverageOf(kb.tier, kb.plus), lang())]] : []
  },
  'terminal.equip': (ctx) => {
    const kb = equipped(ctx)
    return [
      [L('keyboards'), fmtInt(ctx.game.keyboards.length, lang())],
      [L('equipped'), kb ? displayName(kb) : L('none')],
      [L('openPositions'), fmtInt(ctx.game.positions.length, lang())],
    ]
  },
  'terminal.side': (ctx) => {
    const kb = equipped(ctx)
    if (!kb) return []
    const craft = ctx.game.terminalMode === 'ranked'
    return [
      [L('mode'), modeName(craft)],
      [L('leverage'), fmtLeverage(leverageOf(kb.tier, kb.plus), lang())],
      [L('batteriesLoaded'), fmtInt(craft ? (kb.craftBatteries ?? 0) : kb.batteries, lang())],
    ]
  },
  'terminal.battery': batteryRows,
  'terminal.margin': (ctx) => [
    [L('virtualBalance'), fmtUsd(ctx.game.balances.usd, lang())],
    [L('inOpenPositions'), fmtUsd(ctx.game.positions.reduce((n, p) => n + p.margin, 0), lang())],
  ],
  'terminal.costs': (ctx) => {
    const x = marked(ctx)
    const rows: LiveRows = x
      ? x.pos.waived
        ? [[L('costs.thisPosition'), L('costs.gifted')]]
        : [
            [L('costs.paidAtOpen'), fmtUsd(x.pos.openFee + x.pos.impactFee + x.pos.entrySlippageUsd, lang())],
            [L('costs.borrow'), fmtUsd(x.m.borrow, lang())],
            [L('costs.closeFeeNow'), fmtUsd(x.m.closeFee, lang())],
          ]
      : []
    return [...rows, [L('costsThisMonth'), fmtUsd(monthCosts(ctx), lang())]]
  },
  'terminal.liquidation': (ctx) => {
    const x = marked(ctx)
    return x
      ? [
          [L('liq.mark'), usd(x.m.price)],
          [L('liq.price'), usd(x.m.liqPrice)],
          [L('liq.equity'), fmtUsd(x.m.equity, lang())],
          [L('liq.atEquity'), fmtUsd(x.pos.size * MAINTENANCE_RATE, lang())],
        ]
      : []
  },
  'terminal.orders': (ctx) => {
    const pos = ctx.game.positions.find((p) => p.keyboardId === ctx.game.equippedId) ?? ctx.game.positions[0]
    if (!pos) return []
    const trail = trailStopPrice(pos)
    return [
      [L('orders.sl'), pos.sl != null ? usd(pos.sl) : L('off')],
      [L('orders.tp'), pos.tp != null ? usd(pos.tp) : L('off')],
      [L('orders.trail'), trail != null ? `${usd(trail)} · ${fmtPercent(pos.trailPct ?? 0, lang(), { min: 2, max: 2 })}` : L('off')],
    ]
  },
  'terminal.position': (ctx) => {
    const x = marked(ctx)
    return x
      ? [
          [L('netPnl'), `${fmtSignedUsd(x.m.pnlNet, lang())} · ${fmtPct(x.m.pnlPct, lang())}`],
          [L('held'), fmtAgoT(x.m.heldMs)],
          [L('openPositions'), fmtInt(ctx.game.positions.length, lang())],
        ]
      : []
  },
  'terminal.close': (ctx) => {
    const x = marked(ctx)
    return x
      ? [
          [L('close.back'), fmtUsd(Math.max(0, x.m.equity), lang())],
          [L('netPnl'), fmtSignedUsd(x.m.pnlNet, lang())],
          [L('close.fee'), fmtUsd(x.m.closeFee, lang())],
        ]
      : []
  },
  'terminal.heat': (ctx) => {
    const x = marked(ctx, true)
    return x ? [[L('heat.pnlPct'), fmtPct(x.m.pnlPct, lang())], [L('heat.heat'), fmtNum(Math.max(-1, Math.min(1, x.m.pnlPct / 5)), lang(), 2)]] : []
  },
  'terminal.history': (ctx) => {
    // The game server's record, Ed25519-signed (store/sunucu/terminal.ts); without it only this browser's records,
    // which nobody signs: the browser's own HMAC is not called a signature (W4-yazma).
    if (TERMINAL_SOURCE === 'server') {
      const page = useServerTerminal.getState().trades?.data
      const last = page?.items[0]
      return page
        ? [
            [L('history.shown'), fmtInt(page.items.length, lang())],
            [L('costsThisMonth'), fmtUsd(page.monthCostsUsd, lang())],
            [L('history.lastClose'), last ? ago(ctx.now - Date.parse(last.closedAt)) : L('noneYet')],
            [L('history.signingKey'), last?.signatureKeyId ?? '—'],
          ]
        : []
    }
    const last = ctx.game.history[0]
    return [
      [L('history.browser'), fmtInt(ctx.game.history.length, lang())],
      [L('costsThisMonth'), fmtUsd(monthCosts(ctx), lang())],
      [L('history.lastClose'), last ? ago(ctx.now - last.closedAt) : L('noneYet')],
      [L('history.serverSig'), L('history.noSig')],
    ]
  },
  'terminal.leaderboard': (ctx) => {
    const trades = sinceCutoff(ctx, 'fun')
    return [
      [L('lb.dayPct'), dayPct(ctx, trades.reduce((n, t) => n + t.pnlNet, 0))],
      [L('lb.playClosed'), fmtInt(trades.length, lang())],
      [L('lb.startBalance'), fmtUsd(ctx.game.competition.startBalance, lang())],
      [L('cutoffIn'), cutoffIn(ctx)],
    ]
  },

  'craft.mode': (ctx) => {
    const { gold, h2o, key } = ctx.game.balances
    return [
      [L('mode'), modeName(ctx.game.terminalMode === 'ranked')],
      [L('balances'), L('balances.value', { gold: fmtAmount(gold, lang()), h2o: fmtAmount(h2o, lang()), keys: fmtKeys(key, lang()) })],
    ]
  },
  'craft.battery': batteryRows,
  // KARAR 75 (a): the game server sends the network fee as 0 H2O (no on-chain step), so the design fee and the SOL
  // price it is worked out from are not shown (`fee.solPrice`, `fee.fallback`, `fee.network` stay in the catalog).
  'craft.fee': () => [],
  'craft.trial': (ctx) => {
    const kb = equipped(ctx)
    return kb ? [[L('equipped'), displayName(kb)], [L('trial.craft'), kb.trialEndsAt == null ? L('trial.allowed') : L('trial.blocked', { time: fmtDuration(kb.trialEndsAt - ctx.now) })]] : []
  },
  'craft.lanes': (ctx) => {
    const trades = sinceCutoff(ctx, 'ranked')
    return [
      [L('lanes.trades'), fmtInt(trades.length, lang())],
      [L('lanes.avg'), trades.length ? fmtPct(trades.reduce((n, t) => n + t.pnlPct, 0) / trades.length, lang()) : '—'],
      [L('lanes.account'), dayPct(ctx, trades.reduce((n, t) => n + t.pnlNet, 0))],
      [L('cutoffIn'), cutoffIn(ctx)],
    ]
  },
  'craft.team': (ctx) => [
    [L('team.account'), dayPct(ctx, sinceCutoff(ctx, 'ranked').reduce((n, t) => n + t.pnlNet, 0))],
    [L('cutoffIn'), cutoffIn(ctx)],
  ],
  'craft.privacy': (ctx) => [
    [L('privacy.hide'), onOff(ctx.game.craftPrivacy.hideLive)],
    [L('privacy.block'), onOff(ctx.game.craftPrivacy.blockCopy)],
  ],
  // The last cutoff: the server's newest record (GET /sk/cutoff/history), the one the Profile screen lists first.
  'craft.cutoff': (ctx) => [
    [L('cutoff.next'), cutoffIn(ctx)],
    [L('lastCutoff'), ctx.server.cutoffs ? (ctx.server.cutoffs[0] ? rewardSummary({ totalKey: ctx.server.cutoffs[0].totalKeyUnits, h2o: ctx.server.cutoffs[0].h2o, gold: ctx.server.cutoffs[0].goldPaid }) : L('noneYet')) : UNKNOWN],
    [L('cutoff.keys'), ctx.server.keysAccountOpen == null ? UNKNOWN : ctx.server.keysAccountOpen ? L('open') : L('cutoff.keysLater')],
  ],

  'boards.periods': (ctx) => {
    const d = new Date(ctx.now)
    const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
    const monday = midnight + ((8 - d.getUTCDay()) % 7 || 7) * DAY
    const firstOfMonth = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
    return [
      [L('periods.daily'), cutoffIn(ctx)],
      [L('periods.weekly'), span(monday - ctx.now)],
      [L('periods.monthly'), span(firstOfMonth - ctx.now)],
    ]
  },
  'boards.unrewarded': (ctx) => {
    const trades = sinceCutoff(ctx, 'ranked')
    return [
      [L('unrewarded.volume'), fmtUsd(trades.reduce((n, t) => n + t.size, 0), lang())],
      [L('unrewarded.winRate'), trades.length ? fmtPercent((trades.filter((t) => t.pnlNet > 0).length / trades.length) * 100, lang(), { min: 0, max: 0 }) : '—'],
      [L('unrewarded.counted'), fmtInt(trades.length, lang())],
    ]
  },
  'boards.play': (ctx) => {
    const records = ctx.server.cutoffs
    const last = records?.[0]
    return [
      [L('play.today'), fmtInt(sinceCutoff(ctx, 'fun').length, lang())],
      [
        L('lastCutoff'),
        !records ? UNKNOWN : last ? (last.h2o > 0 || last.goldPaid > 0 ? L('play.reward', { h2o: fmtAmount(last.h2o, lang()), gold: fmtAmount(last.goldPaid, lang()) }) : L('play.noReward')) : L('noneYet'),
      ],
      [L('cutoffIn'), cutoffIn(ctx)],
    ]
  },
  'boards.records': (ctx) => {
    const records = ctx.server.cutoffs
    const last = records?.[0]
    return [
      // The server's trade record rows that carry its signature (GET /sk/terminal/trades); the browser's own records are
      // signed by nobody and are not counted here.
      [L('records.signed'), ctx.server.trades ? fmtInt(ctx.server.trades.filter((t) => t.signature != null).length, lang()) : UNKNOWN],
      [L('lastCutoff'), !records ? UNKNOWN : last ? ago(ctx.now - Date.parse(last.cutoffAt)) : L('noneYet')],
    ]
  },

  'arcade.page': (ctx) => {
    const open = usMarketOpen(ctx.now) || ctx.game.usMarketForced
    return [...arcadeDay(ctx), [L('arcade.stockPools'), open ? L('open') : L('arcade.paused')]]
  },
  'arcade.board': arcadeDay,
  'arcade.round': (ctx) =>
    withEntries(L('round.yours'), (entries) => {
      const e = entries.find((x) => x.status === 'OPEN' || x.status === 'LOCKED')
      if (!e) return []
      const lockAt = Date.parse(e.lockAt)
      const closeAt = Date.parse(e.closeAt)
      const lock = serverLock(e)
      return [
        [L('round.yours'), L('round.line', { market: arcadeName(e.market), min: fmtInt(Math.round((closeAt - lockAt) / 60_000), lang()), side: sideOf(e.side), stake: fmtUsd(e.stake, lang()) })],
        e.status === 'OPEN' ? [L('round.locksIn'), fmtDuration(Math.max(0, lockAt - ctx.now))] : [L('lockPrice'), lock != null ? usd(lock) : UNKNOWN],
        [L('closesIn'), fmtDuration(Math.max(0, closeAt - ctx.now))],
      ]
    }),
  'arcade.running': (ctx) =>
    withEntries(L('running.yours'), (entries) => {
      const e = entries.find((x) => x.status === 'LOCKED')
      if (!e) return []
      const lock = serverLock(e)
      const symbol = arcadeSymbol(e.market)
      const price = symbol ? ctx.quote(symbol)?.price : undefined
      return [
        [L('running.yours'), `${arcadeName(e.market)} · ${sideOf(e.side)} ${fmtUsd(e.stake, lang())}`],
        [L('lockPrice'), lock != null ? usd(lock) : UNKNOWN],
        [L('running.priceNow'), price != null ? usd(price) : '—'],
        [L('running.ahead'), lock == null || price == null ? UNKNOWN : price === lock ? L('running.level') : price > lock ? 'UP' : 'DOWN'],
      ]
    }),
  'arcade.pool': () =>
    withEntries(L('pool.last'), (entries) => {
      const last = lastPool(entries)
      if (!last) return []
      const { e, pools } = last
      const side = e.side === 'up' ? pools.up : pools.down
      // The server's multiple for that entry; from a result row, the server's own formula (sk-core rules/arcade).
      const multiple = last.multiple ?? (side > 0 ? payoutMultiple(pools, e.side) : null)
      return [
        [L('pool.last'), fmtUsd(pools.up + pools.down, lang())],
        [L('pool.yourSide', { side: sideOf(e.side) }), fmtUsd(side, lang())],
        [L('pool.multiple'), multiple != null ? fmtMultiplier(multiple, lang(), { min: 2, max: 2 }) : '—'],
      ]
    }),
  'arcade.stocks': (ctx) => {
    const open = usMarketOpen(ctx.now)
    const next = nextUsMarketChange(ctx.now)
    return [
      [L('stocks.us'), open ? L('open') : ctx.game.usMarketForced ? L('stocks.presenter') : L('closed')],
      [L(next.opens ? 'opensIn' : 'closesIn'), span(next.at - ctx.now)],
    ]
  },
  'arcade.thin': (ctx) =>
    THIN.map((id): [string, string] => {
      const market = ARCADE_MARKET_BY_ID[id]
      const q = ctx.quote(market.symbol)
      return [market.name, q ? `${usd(q.price)} · ${feedLabel(q.status)}` : '—']
    }),
  // The entries the server keeps for me (the page the history shows), its wins in a row, their profit.
  'arcade.history': () =>
    withEntries(L('history.entries'), (entries, winsInARow) => [
      [L('history.entries'), fmtInt(entries.length, lang())],
      [L('history.streak'), fmtInt(winsInARow, lang())],
      [L('history.profit'), fmtSignedUsd(entries.reduce((n, e) => n + (e.status === 'SETTLED' ? (e.profit ?? 0) : 0), 0), lang())],
    ]),
  'events.page': (ctx) => {
    const open = ctx.game.eventPositions.filter((p) => p.payout == null)
    const settled = ctx.game.eventPositions.filter((p) => p.payout != null)
    return [
      [L('openPositions'), fmtInt(open.length, lang())],
      [L('events.dollarsIn'), fmtUsd(open.reduce((n, p) => n + p.cost, 0), lang())],
      [L('events.settled'), fmtSignedUsd(settled.reduce((n, p) => n + (p.payout ?? 0) - p.cost, 0), lang())],
    ]
  },
  'events.contract': (ctx) => {
    const p = ctx.game.eventPositions[0]
    if (!p) return []
    return [
      [L('contract.last'), `${L(`side.${p.side}`)} ${fmtNum(p.shares, lang(), 2)} @ ${fmtInt(p.priceCents, lang())}¢`],
      [L('contract.cost'), fmtUsd(p.cost, lang())],
      [L('contract.pays'), fmtUsd(p.shares, lang())],
      [L('contract.result'), p.payout == null ? L('open') : fmtSignedUsd(p.payout - p.cost, lang())],
    ]
  },
}

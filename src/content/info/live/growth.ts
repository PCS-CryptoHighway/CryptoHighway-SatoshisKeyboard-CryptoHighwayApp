import { DEMO } from '@ch/sk-core/config/demo-params'
import { fmtAgo, fmtAmount, fmtClock, fmtCompact, fmtDays, fmtDuration, fmtInt, fmtLeverageText, fmtNum, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { CURVE, curvePrice, feeBpsAt, graduationProgress, marketCap, sellCurve } from '@ch/sk-core/rules/bonding-curve'
import { DAY_MS, nextCutoffAt, utcMidnight } from '@ch/sk-core/rules/competition'
import { FIRST_WEEK, QUESTS, nextMilestone, streakGold } from '@ch/sk-core/rules/growth'
import { displayName, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { RUG_DROP, recentChange, tokenStatus, type TokenStatus } from '@ch/sk-core/rules/launchpad'
import { MANIP_BY_ID, basePrice, bookAt, positionPnl, priceNow, recentAlarms, type ImpactKind } from '@ch/sk-core/rules/manip-market'
import { networkFeeInH2O } from '@ch/sk-core/rules/nft'
import { trialPhase, visiblePath } from '@ch/sk-core/rules/trial'
import { pathCheck, questSnapshot } from '../../../store/progress'
import { feedTokens, findTokenDef, tokenStateAt } from '../../../store/tokens'
import type { LiveCtx, LiveMap, LiveRows } from './types'

// Live values for the trial, streak, quests, invite, gift, manipulation and launch sheets.

const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const pct = (n: number, digits = 1) => `${fmtNum(n, 'en', digits)}%`
const gold = (n: number) => `${fmtAmount(n, 'en', 1)} gold`

const KIND: Record<ImpactKind, string> = { 'whale-buy': 'Whale buy', 'whale-sell': 'Whale sell', pump: 'Pump', dump: 'Dump', you: 'You', liquidation: 'Liquidation' }
const STATUS: Record<TokenStatus, string> = { new: 'New', pumping: 'Pumping', dumping: 'Dumping', bonding: 'On the curve', graduated: 'Graduated', rugged: 'Rugged' }
const NO_TOKEN: LiveRows = [['Token', 'No launch to show yet']]
// KARAR 29: no instrument is listed until real players' tokens come from the game server; no price is drawn for one.
const NO_MARKET: LiveRows = [['Instruments', 'No token on the market yet']]

// The streak as the Streak screen reads it: a missed day since the last kept one means day 0.
function streakNow({ game, now }: LiveCtx) {
  const kept = game.streak.lastDay === dayKey(now)
  const days = kept || game.streak.lastDay === dayKey(now - DAY_MS) ? game.streak.days : 0
  return { kept, days }
}

function manipNow({ game, now }: LiveCtx) {
  const inst = MANIP_BY_ID[game.manipSelected]
  return { inst, mid: priceNow(game.worldSeed, inst, now, game.manip.impacts) }
}

function realizedToday(game: LiveCtx['game']) {
  const rows = game.manip.realized.filter((r) => r.at > game.competition.windowStart)
  return { count: rows.length, pnl: rows.reduce((n, r) => n + r.pnl, 0) }
}

// The token on the launch screen: the one picked, or the newest in the feed.
function launchNow({ game, now }: LiveCtx) {
  const picked = game.launchSelected ? findTokenDef(game.worldSeed, game.launchSelected, game.manip.launches) : null
  const def = picked && picked.launchedAt <= now ? picked : (feedTokens(game.worldSeed, now, game.manip.launches)[0] ?? null)
  if (!def) return null
  const state = tokenStateAt(game.worldSeed, def, now, game.manip.tokenTrades, game.wallet?.handle ?? 'you', game.manip.forced)
  return { def, state, feeBps: feeBpsAt(def.launchedAt, def.antiSniper, now) }
}

function giftsWaiting({ game, now }: LiveCtx): LiveRows {
  const waiting = game.gifts.filter((g) => g.status === 'waiting')
  return [
    ['Waiting to be claimed', `${fmtInt(waiting.length, 'en')} · ${fmtAmount(waiting.reduce((n, g) => n + g.h2o, 0), 'en', 2)} H2O`],
    ['Next return in', waiting.length > 0 ? fmtDuration(Math.min(...waiting.map((g) => g.expiresAt)) - now) : 'Nothing waiting'],
  ]
}

export const GROWTH_LIVE: LiveMap = {
  'trial.path': ({ game, now }) => {
    const started = game.trialStartedAt
    const phase = trialPhase(started, now)
    if (started == null || !phase) return [['Trial', 'Starts with the First Strike']]
    const check = pathCheck(game)
    const minutes = ((game.trialEndedAt ?? now) - started) / 60_000
    const steps = visiblePath()
    return [
      ['Remaining', game.trialEndedAt != null ? 'Ended' : fmtClock(phase.remaining)],
      ['Next unlock', phase.next ? `Trial ${tierName(phase.next.tier)} in ${fmtClock(phase.next.atMs - phase.elapsed)}` : 'None left'],
      ['Steps done', `${fmtInt(steps.filter((s) => s.done(check, minutes)).length, 'en')} of ${fmtInt(steps.length, 'en')}`],
    ]
  },
  'trial.unlock': ({ game, now }) => {
    const trial = game.keyboards.filter((k) => k.trialEndsAt != null && k.trialEndsAt > now).pop()
    if (!trial || trial.trialEndsAt == null) return [['Trial keyboard', 'None right now']]
    return [
      ['Keyboard', displayName(trial)],
      ['Leverage', fmtLeverageText(leverageOf(trial.tier, trial.plus), 'en')],
      ['Left', fmtClock(trial.trialEndsAt - now)],
    ]
  },
  'trial.end': ({ game, now }) => {
    const trials = new Set(game.keyboards.filter((k) => k.trialEndsAt != null).map((k) => k.id))
    const closing = game.positions.filter((p) => trials.has(p.keyboardId)).length + game.manip.positions.filter((p) => trials.has(p.keyboardId)).length
    return [
      ['Ends in', game.trialStartedAt == null ? 'Not started' : game.trialEndedAt != null ? 'Ended' : fmtClock(game.trialStartedAt + DEMO.trial.durationMs - now)],
      ['Trial keyboards', fmtInt(trials.size, 'en')],
      ['Positions that will close', fmtInt(closing, 'en')],
      ['Your own keyboards', fmtInt(game.keyboards.length - trials.size, 'en')],
    ]
  },
  'streak.page': (ctx) => {
    const { kept, days } = streakNow(ctx)
    const next = nextMilestone(days)
    return [
      ['Streak', fmtDays(days)],
      ['Kept today', kept ? 'Yes' : 'Not yet'],
      ['Day ends in', fmtDuration(utcMidnight(ctx.now) + DAY_MS - ctx.now)],
      ['Next milestone', next ? `Day ${fmtInt(next.day, 'en')}` : 'All reached'],
    ]
  },
  'streak.gold': (ctx) => {
    const { kept, days } = streakNow(ctx)
    return [
      ['Today', kept ? `${fmtInt(streakGold(days), 'en')} gold, paid` : `${fmtInt(streakGold(days + 1), 'en')} gold on your first position`],
      [kept ? 'Tomorrow' : 'Tomorrow, if kept today', `${fmtInt(streakGold(kept ? days + 1 : days + 2), 'en')} gold`],
      ['Most in a day', `${fmtInt(DEMO.streak.capGold, 'en')} gold`],
    ]
  },
  'streak.milestones': (ctx) => {
    const { days } = streakNow(ctx)
    const next = nextMilestone(days)
    const reached = ctx.game.streakMilestones
    return [
      ['Reached', reached.length > 0 ? reached.map((d) => `Day ${fmtInt(d, 'en')}`).join(', ') : 'None yet'],
      ['Next', next ? `Day ${fmtInt(next.day, 'en')} · ${fmtDays(next.day - days)} to go` : 'All reached'],
    ]
  },
  'quests.page': ({ game }) => {
    const snapshot = questSnapshot(game)
    const open = QUESTS.filter((q) => !game.questsClaimed.includes(q.id))
    const ready = open.filter((q) => q.value(snapshot) >= q.goal)
    return [
      ['Claimed', `${fmtInt(QUESTS.length - open.length, 'en')} of ${fmtInt(QUESTS.length, 'en')}`],
      ['Ready to claim', `${fmtInt(ready.length, 'en')} · ${fmtInt(ready.reduce((n, q) => n + q.gold, 0), 'en')} gold`],
      ['Still to earn', `${fmtInt(open.reduce((n, q) => n + q.gold, 0), 'en')} gold`],
    ]
  },
  'week.page': ({ game }) => {
    const snapshot = questSnapshot(game)
    const next = FIRST_WEEK.find((d) => !d.done(snapshot))
    return [
      ['Done', `${fmtInt(FIRST_WEEK.filter((d) => d.done(snapshot)).length, 'en')} of ${fmtInt(FIRST_WEEK.length, 'en')}`],
      ['Next', next ? `Day ${fmtInt(next.day, 'en')}: ${next.title}` : 'All done'],
    ]
  },
  'invite.page': ({ game }) => {
    const playing = game.invites.filter((i) => i.rewarded).length
    return [
      ['Invites sent', fmtInt(game.invites.length, 'en')],
      ['Playing', fmtInt(playing, 'en')],
      ['Waiting for a first game', fmtInt(game.invites.length - playing, 'en')],
      ['Invite gold earned', `${fmtInt(playing * DEMO.invite.inviterGold, 'en')} gold`],
    ]
  },
  'gift.page': (ctx) => [
    ['Network fee now', `${fmtAmount(networkFeeInH2O(ctx.quote('SOLUSDT')?.price ?? DEMO.nft.solUsdFallback, DEMO.nft.h2oUsd, DEMO.nft.marginPct), 'en', 2)} H2O`],
    ['Your H2O', `${fmtAmount(ctx.game.balances.h2o, 'en', 2)} H2O`],
    ...giftsWaiting(ctx),
  ],
  'gift.code': (ctx) => giftsWaiting(ctx),
  'notify.page': ({ game, now }) => {
    const latest = game.notices[0]
    return [
      ['Switch', game.notifyOptIn ? 'On' : 'Off'],
      ['Unread in the bell', fmtInt(game.notices.filter((n) => !n.read).length, 'en')],
      ['Latest', latest ? `${latest.title} · ${fmtAgo(now - latest.at)} ago` : 'None yet'],
    ]
  },
  'manip.page': ({ game }) => [
    ['Virtual dollars', fmtUsd(game.balances.usd, 'en')],
    ['Your gold', gold(game.balances.gold)],
    ['Open positions', fmtInt(game.manip.positions.length, 'en')],
    ['Realized today', fmtSignedUsd(realizedToday(game).pnl, 'en')],
  ],
  'manip.copies': (ctx) => {
    const { inst, mid } = manipNow(ctx)
    if (!Number.isFinite(mid)) return NO_MARKET
    return [
      ['Selected', inst.short],
      ['Unit', inst.unit],
      ['In-game price', `$${fmtPrice(mid, 'en')}`],
      ['Start price', `$${fmtPrice(inst.anchor, 'en')}`],
    ]
  },
  'manip.market': (ctx) => {
    const { inst, mid } = manipNow(ctx)
    if (!Number.isFinite(mid)) return NO_MARKET
    const base = basePrice(ctx.game.worldSeed, inst, ctx.now)
    return [
      ['Instrument', inst.short],
      ['Price', `$${fmtPrice(mid, 'en')}`],
      ['Crowd valuation', `$${fmtPrice(base, 'en')}`],
      ['Pushes in the price', fmtPct((mid / base - 1) * 100, 'en')],
    ]
  },
  'manip.book': (ctx) => {
    const { inst, mid } = manipNow(ctx)
    if (!Number.isFinite(mid)) return NO_MARKET
    const book = bookAt(ctx.game.worldSeed, inst, mid, ctx.now)
    const bid = book.bids[0]
    const ask = book.asks[0]
    return [
      ['Instrument', inst.short],
      ['Spread', pct(inst.tick * 100, 2)],
      ['Best bid · ask', bid && ask ? `$${fmtPrice(bid.price, 'en')} · $${fmtPrice(ask.price, 'en')}` : '—'],
      ['First level', bid && ask ? `${fmtUsd(bid.size, 'en')} bid · ${fmtUsd(ask.size, 'en')} ask` : '—'],
    ]
  },
  'manip.position': ({ game, now }) => {
    const kb = game.keyboards.find((k) => k.id === game.equippedId)
    const leverage = kb ? leverageOf(kb.tier, kb.plus) : 0
    const oldest = game.manip.positions[0]
    const inst = oldest ? MANIP_BY_ID[oldest.instrumentId] : null
    const mark = oldest && inst ? priceNow(game.worldSeed, inst, now, game.manip.impacts) : Number.NaN
    return [
      ['Leverage', kb ? fmtLeverageText(leverage, 'en') : 'No keyboard equipped'],
      ['Cost to open', kb ? `${gold(leverage)} · no H2O` : '—'],
      ['Open positions', fmtInt(game.manip.positions.length, 'en')],
      ['Oldest position', oldest && inst ? `${oldest.side} ${inst.short} · ${Number.isFinite(mark) ? fmtSignedUsd(positionPnl(oldest, mark), 'en') : 'no market, coming back whole'}` : 'None'],
    ]
  },
  'manip.whale': ({ game, now }) => {
    const alarms = recentAlarms(game.worldSeed, now, 30_000, game.manip.impacts)
    const latest = alarms[0]
    return [
      ['Pushes, last 30 seconds', fmtInt(alarms.length, 'en')],
      ['Latest', latest ? `${KIND[latest.kind]} ${MANIP_BY_ID[latest.instrumentId].short} ${fmtPct((Math.exp(latest.logImpact) - 1) * 100, 'en', 1)} · ${fmtAgo(now - latest.at)} ago` : 'Quiet'],
    ]
  },
  'manip.records': ({ game, now }) => [
    ['Your orders today', fmtInt(game.manip.orders.filter((o) => o.at > game.competition.windowStart).length, 'en')],
    ['Records open in', fmtDuration(nextCutoffAt(game.competition.windowStart) - now)],
  ],
  'manip.board': ({ game, now }) => {
    const today = realizedToday(game)
    return [
      ['Your profit today', fmtSignedUsd(today.pnl, 'en')],
      ['Board value', fmtPct((today.pnl / Math.max(1, game.competition.startBalance)) * 100, 'en')],
      ['Counted items', fmtInt(today.count, 'en')],
      ['Cutoff in', fmtDuration(nextCutoffAt(game.competition.windowStart) - now)],
    ]
  },
  'launch.page': ({ game }) => [
    ['Launch fee', `${fmtInt(DEMO.manipulation.launchFeeGold, 'en')} gold`],
    ['Your gold', gold(game.balances.gold)],
    ['Your launches', game.manip.launches.length > 0 ? game.manip.launches.map((d) => `$${d.ticker}`).join(', ') : 'None yet'],
  ],
  'launch.feed': ({ game, now }) => {
    const feed = feedTokens(game.worldSeed, now, game.manip.launches)
    const newest = feed[0]
    return [
      ['Launches listed', fmtInt(feed.length, 'en')],
      ['Yours', fmtInt(feed.filter((d) => d.you).length, 'en')],
      ['Newest', newest ? `$${newest.ticker} · ${fmtAgo(now - newest.launchedAt)} ago` : 'None'],
    ]
  },
  'launch.status': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return NO_TOKEN
    return [
      ['Token', `$${t.def.ticker}`],
      ['Status', STATUS[tokenStatus(t.def, t.state, ctx.now)]],
      ['5-minute change', fmtPct(recentChange(t.state, ctx.now, 5 * 60_000) * 100, 'en', 1)],
      ['Holders', fmtInt(t.state.holders, 'en')],
    ]
  },
  'launch.bags': ({ game, now }) => {
    const handle = game.wallet?.handle ?? 'you'
    let value = 0
    let cost = 0
    for (const id of new Set(game.manip.bags.map((b) => b.tokenId))) {
      const def = findTokenDef(game.worldSeed, id, game.manip.launches)
      if (!def || def.launchedAt > now) continue
      const mine = game.manip.bags.filter((b) => b.tokenId === id)
      const tokens = mine.reduce((n, b) => n + b.tokens, 0)
      const state = tokenStateAt(game.worldSeed, def, now, game.manip.tokenTrades, handle, game.manip.forced)
      if (tokens > 0) value += sellCurve(state.curve, tokens, feeBpsAt(def.launchedAt, def.antiSniper, now)).out
      cost += mine.reduce((n, b) => n + b.cost, 0)
    }
    return [
      ['Bags', fmtInt(game.manip.bags.length, 'en')],
      ['Worth if sold now', fmtUsd(value, 'en')],
      ['Against what you paid', fmtSignedUsd(value - cost, 'en')],
    ]
  },
  'launch.curve': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return NO_TOKEN
    return [
      ['Token', `$${t.def.ticker}`],
      ['Price', `$${fmtPrice(curvePrice(t.state.curve), 'en')}`],
      ['Market cap', fmtUsdShort(marketCap(t.state.curve), 'en')],
      ['Sold on the curve', `${fmtCompact(t.state.curve.sold, 'en')} tokens`],
    ]
  },
  'launch.graduation': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return NO_TOKEN
    const curve = t.state.curve
    return [
      ['Token', `$${t.def.ticker}`],
      ['Raised', curve.graduated ? 'Graduated' : `${fmtUsd(curve.raised, 'en')} of ${fmtUsd(CURVE.graduationQuote, 'en')}`],
      ['Curve filled', pct(graduationProgress(curve) * 100, 0)],
      ['Graduated', t.state.graduatedAt != null ? `${fmtAgo(ctx.now - t.state.graduatedAt)} ago` : 'Not yet'],
    ]
  },
  'launch.fees': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return NO_TOKEN
    const fees = t.state.curve.creatorFees
    return [
      ['Token', `$${t.def.ticker}`],
      ['Fee now', pct(t.feeBps / 100, 1)],
      ['Creator fees so far', fmtUsd(fees, 'en')],
      ['Yours to claim', t.def.you ? fmtUsd(Math.max(0, fees - (ctx.game.manip.feesClaimed[t.def.id] ?? 0)), 'en') : 'Not your launch'],
    ]
  },
  'launch.sniper': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return NO_TOKEN
    return [
      ['Token', `$${t.def.ticker}`],
      ['Protection', t.def.antiSniper ? 'On' : 'Off'],
      ['Fee now', pct(t.feeBps / 100, 1)],
      ['Normal fee in', t.feeBps > CURVE.feeBps ? fmtClock(t.def.launchedAt + CURVE.sniperWindowMs - ctx.now) : 'Already normal'],
    ]
  },
  'launch.vesting': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return NO_TOKEN
    const cliffEnds = t.def.launchedAt + DEMO.manipulation.vestCliffDays * DAY_MS
    return [
      ['Token', `$${t.def.ticker}`],
      ['Vested', pct(t.def.vestPct, 0)],
      ['Curve and pool trade', `${pct(t.state.curve.scale * 100, 0)} of the supply`],
      ['Cliff ends in', t.def.vestPct > 0 ? fmtDays(Math.max(0, Math.ceil((cliffEnds - ctx.now) / DAY_MS))) : 'No vesting'],
    ]
  },
  'launch.rug': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return NO_TOKEN
    const status = t.state.ruggedAt != null ? `Rugged ${fmtAgo(ctx.now - t.state.ruggedAt)} ago` : 'Not rugged'
    const bag = ctx.game.manip.bags.find((b) => b.tokenId === t.def.id && b.dev)
    if (!bag) return [['Token', `$${t.def.ticker}`], ['Status', status], ['Your launch bag', 'None']]
    const drop = curvePrice(sellCurve(t.state.curve, bag.tokens, t.feeBps).curve) / curvePrice(t.state.curve) - 1
    return [
      ['Token', `$${t.def.ticker}`],
      ['Your launch bag', `${fmtCompact(bag.tokens, 'en')} tokens`],
      ['Price after selling it', fmtPct(drop * 100, 'en', 0)],
      ['Counts as a rug', drop <= RUG_DROP - 1 ? 'Yes' : 'No'],
    ]
  },
}

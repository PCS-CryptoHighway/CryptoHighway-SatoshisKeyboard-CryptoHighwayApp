import { DEMO } from '@ch/sk-core/config/demo-params'
import { KEY_PER_KEYS, fmtAmount, fmtClock, fmtCompact, fmtDuration, fmtInt, fmtLeverageText, fmtPct, fmtPercent, fmtPrice, fmtSignedUsd, fmtUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { CURVE, curvePrice, feeBpsAt, graduationProgress, marketCap, sellCurve } from '@ch/sk-core/rules/bonding-curve'
import { DAY_MS, nextCutoffAt, utcMidnight } from '@ch/sk-core/rules/competition'
import { streakGold } from '@ch/sk-core/rules/growth'
import { TIERS, leverageOf, tierName, type Tier } from '@ch/sk-core/rules/keyboard'
import { RUG_DROP, recentChange, tokenStatus } from '@ch/sk-core/rules/launchpad'
import { MANIP_BY_ID, basePrice, bookAt, positionPnl, priceNow, recentAlarms } from '@ch/sk-core/rules/manip-market'
import { fmtDaysT } from '../../../i18n/days'
import { feedTokens, findTokenDef, tokenStateAt } from '../../../store/tokens'
import { lang, liveT } from './lt'
import type { LiveCtx, LiveMap, LiveRows } from './types'
import { fmtAgoT } from '../../../i18n/ago'
import { t } from '../../../i18n'
import { renderMsg } from '../../../i18n/msg'

// Live values for the trial, streak, quests, invite, gift, manipulation and launch sheets.

const L = liveT('liveGrowth')

const pct = (n: number, digits = 1) => fmtPercent(n, lang(), { min: digits, max: digits })
const int = (n: number) => fmtInt(n, lang())
const gold = (n: number) => L('gold', { n: fmtAmount(n, lang(), 1) })
const goldInt = (n: number) => L('gold', { n: int(n) })
const ago = (ms: number) => L('ago', { t: fmtAgoT(ms) })
const ofMax = (n: number, max: number) => L('nOfMax', { n: int(n), max: int(max) })
const day = (n: number) => L('day', { n: int(n) })
const ticker = (t: string) => `$${t}`
const usdPrice = (n: number) => `$${fmtPrice(n, lang())}`
// Words for the rules' ids (impact kinds, token statuses, first-week days, instrument units) come from the catalog.
const noToken = (): LiveRows => [[L('token'), L('token.none')]]
// KARAR 29: no instrument is listed until real players' tokens come from the game server; no price is drawn for one.
const noMarket = (): LiveRows => [[L('market.instruments'), L('market.none')]]
// A row the game server has not answered: never this browser's own counter.
export const UNKNOWN = '—'
// A tier the server names: its name when the rules know it, else the id as sent.
export const serverTierName = (tier: string) => (TIERS.some((t) => t.id === tier) ? tierName(tier as Tier) : tier)
const unitOf = (id: string) => L(`unit.${id}`, { n: int(KEY_PER_KEYS) })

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
    [L('gift.waiting'), L('gift.waitingValue', { n: int(waiting.length), h2o: fmtAmount(waiting.reduce((n, g) => n + g.h2o, 0), lang(), 2) })],
    [L('gift.nextReturn'), waiting.length > 0 ? fmtDuration(Math.min(...waiting.map((g) => g.expiresAt)) - now) : L('gift.nothingWaiting')],
  ]
}

export const GROWTH_LIVE: LiveMap = {
  // The trial and its path as the game server keeps them (GET /sk/path `trial`, `progress`), the same the guide draws.
  'trial.path': ({ server, now }) => {
    const guide = server.guide
    if (!guide) return [[L('trial.stepsDone'), UNKNOWN]]
    const t = guide.trial
    const steps: [string, string] = [L('trial.stepsDone'), ofMax(guide.progress.done, guide.progress.total)]
    if (!t) return [[L('trial.trial'), L('trial.startsWithStrike')], steps]
    const left = Date.parse(t.endsAt) - now
    const elapsed = now - Date.parse(t.startedAt)
    return [
      [L('trial.remaining'), t.ended || left <= 0 ? L('ended') : fmtClock(left)],
      [L('trial.nextUnlock'), t.next ? L('trial.nextUnlockValue', { tier: serverTierName(t.next.tier), clock: fmtClock(Math.max(0, t.next.atMs - elapsed)) }) : L('trial.noneLeft')],
      steps,
    ]
  },
  // The trial keyboards the server says the player still holds (GET /sk/path `trial.keyboards`, by serial): the newest
  // unlock is the last one, under the server's own name.
  'trial.unlock': ({ server, now }) => {
    const guide = server.guide
    if (!guide) return [[L('trial.keyboard'), UNKNOWN]]
    const trial = guide.trial?.keyboards.filter((k) => k.trialEndsAt != null && Date.parse(k.trialEndsAt) > now).pop()
    if (!trial || trial.trialEndsAt == null) return [[L('trial.keyboard'), L('trial.noneNow')]]
    return [
      [L('keyboard'), trial.name],
      [L('leverage'), fmtLeverageText(leverageOf(trial.tier as Tier, trial.plus), lang())],
      [L('trial.left'), fmtClock(Date.parse(trial.trialEndsAt) - now)],
    ]
  },
  // The trial's end on the server's clock, its keyboards, the terminal's open positions on them (GET
  // /sk/terminal/positions: `keyboard`, the one each was opened on) and the forge shelf's own keyboards (GET
  // /sk/forge/items). A source not answered reads "—".
  'trial.end': ({ server, now }) => {
    const guide = server.guide
    if (!guide) return [[L('trial.endsIn'), UNKNOWN]]
    const t = guide.trial
    const trials = new Set(t?.keyboards.map((k) => k.id) ?? [])
    const left = t ? Date.parse(t.endsAt) - now : 0
    // KARAR 75 (b), Server Blok 73: the trial's end closes the open terminal AND manipulation positions on its keyboards.
    const onTrial = (k: { id: string | null } | null) => k?.id != null && trials.has(k.id)
    const closing =
      server.positions && server.manipPositions
        ? server.positions.filter((p) => onTrial(p.keyboard)).length + server.manipPositions.filter((p) => p.status === 'OPEN' && onTrial(p.keyboard)).length
        : null
    return [
      [L('trial.endsIn'), !t ? L('trial.notStarted') : t.ended || left <= 0 ? L('ended') : fmtClock(left)],
      [L('trial.keyboards'), int(trials.size)],
      [L('trial.positionsClosing'), closing == null ? UNKNOWN : int(closing)],
      [L('trial.ownKeyboards'), server.keyboards ? int(server.keyboards.filter((k) => k.trialEndsAt == null).length) : UNKNOWN],
    ]
  },
  // The streak, its gold and milestones: the server's one counter (GET /sk/streak), the same Day N the Streak screen draws.
  'streak.page': ({ server, now }) => {
    const s = server.streak
    if (!s) return [[L('streak.streak'), UNKNOWN]]
    return [
      [L('streak.streak'), fmtDaysT(s.currentStreak)],
      [L('streak.keptToday'), s.todayCounted ? L('yes') : L('notYet')],
      [L('streak.dayEndsIn'), fmtDuration(utcMidnight(now) + DAY_MS - now)],
      [L('streak.nextMilestone'), s.next ? day(s.next.day) : L('allReached')],
    ]
  },
  'streak.gold': ({ server }) => {
    const s = server.streak
    if (!s) return [[L('streak.today'), UNKNOWN]]
    // goldToday is what the claim pays today; the player claims it (D3), playing alone pays nothing.
    const today = !s.todayCounted ? 'streak.todayOnFirst' : s.claimedToday ? 'streak.todayPaid' : 'streak.todayClaim'
    return [
      [L('streak.today'), L(today, { n: int(s.goldToday) })],
      [s.todayCounted ? L('streak.tomorrow') : L('streak.tomorrowIfKept'), goldInt(streakGold(s.currentStreak + (s.todayCounted ? 1 : 2)))],
      [L('streak.mostInADay'), goldInt(DEMO.streak.capGold)],
    ]
  },
  'streak.milestones': ({ server }) => {
    const s = server.streak
    if (!s) return [[L('streak.reached'), UNKNOWN]]
    const reached = s.milestones.filter((m) => m.reachedAt != null)
    return [
      [L('streak.reached'), reached.length > 0 ? reached.map((m) => day(m.day)).join(', ') : L('noneYet')],
      [L('next'), s.next ? L('streak.nextValue', { day: day(s.next.day), left: fmtDaysT(s.next.daysLeft) }) : L('allReached')],
    ]
  },
  // The SK quests as the server lists them (GET /quests/home, its `sk.` rows), the same the Streak screen draws.
  'quests.page': ({ server }) => {
    const quests = server.quests
    if (!quests) return [[L('quests.claimed'), UNKNOWN]]
    const open = quests.filter((q) => !q.claimed)
    const ready = open.filter((q) => q.completed)
    return [
      [L('quests.claimed'), ofMax(quests.length - open.length, quests.length)],
      [L('quests.ready'), L('quests.readyValue', { n: int(ready.length), gold: int(ready.reduce((n, q) => n + q.rewardGold, 0)) })],
      [L('quests.stillToEarn'), goldInt(open.reduce((n, q) => n + q.rewardGold, 0))],
    ]
  },
  // The first week as the server counts it (GET /sk/path `week`), in its words; a row it does not count is not "next".
  'week.page': ({ server }) => {
    const week = server.guide?.week
    if (!week) return [[L('week.done'), UNKNOWN]]
    const next = week.find((d) => d.done === false)
    return [
      [L('week.done'), ofMax(week.filter((d) => d.done === true).length, week.length)],
      [L('next'), next ? L('week.nextValue', { day: day(next.day), title: next.title }) : week.every((d) => d.done === true) ? L('week.allDone') : UNKNOWN],
    ]
  },
  'invite.page': ({ game }) => {
    const playing = game.invites.filter((i) => i.rewarded).length
    return [
      [L('invite.sent'), int(game.invites.length)],
      [L('invite.playing'), int(playing)],
      [L('invite.waiting'), int(game.invites.length - playing)],
      [L('invite.goldEarned'), goldInt(playing * DEMO.invite.inviterGold)],
    ]
  },
  // KARAR 75 (a): no network fee in H2O — the game server takes none (no on-chain step; `gift.networkFee` stays in the catalog).
  'gift.page': (ctx) => [
    [L('gift.yourH2o'), L('h2o', { n: fmtAmount(ctx.game.balances.h2o, lang(), 2) })],
    ...giftsWaiting(ctx),
  ],
  'gift.code': (ctx) => giftsWaiting(ctx),
  'notify.page': ({ game, now }) => {
    const latest = game.notices[0]
    return [
      [L('notify.switch'), game.notifyOptIn ? L('on') : L('off')],
      [L('notify.unread'), int(game.notices.filter((n) => !n.read).length)],
      [L('latest'), latest ? L('notify.latestValue', { title: renderMsg(t, latest.title), ago: fmtAgoT(now - latest.at) }) : L('noneYet')],
    ]
  },
  'manip.page': ({ game }) => [
    [L('manip.virtualDollars'), fmtUsd(game.balances.usd, lang())],
    [L('yourGold'), gold(game.balances.gold)],
    [L('openPositions'), int(game.manip.positions.length)],
    [L('manip.realizedToday'), fmtSignedUsd(realizedToday(game).pnl, lang())],
  ],
  'manip.copies': (ctx) => {
    const { inst, mid } = manipNow(ctx)
    if (!Number.isFinite(mid)) return noMarket()
    return [
      [L('manip.selected'), inst.short],
      [L('manip.unit'), unitOf(inst.id)],
      [L('manip.inGamePrice'), usdPrice(mid)],
      [L('manip.startPrice'), usdPrice(inst.anchor)],
    ]
  },
  'manip.market': (ctx) => {
    const { inst, mid } = manipNow(ctx)
    if (!Number.isFinite(mid)) return noMarket()
    const base = basePrice(ctx.game.worldSeed, inst, ctx.now)
    return [
      [L('manip.instrument'), inst.short],
      [L('price'), usdPrice(mid)],
      [L('manip.crowdValuation'), usdPrice(base)],
      [L('manip.pushes'), fmtPct((mid / base - 1) * 100, lang())],
    ]
  },
  'manip.book': (ctx) => {
    const { inst, mid } = manipNow(ctx)
    if (!Number.isFinite(mid)) return noMarket()
    const book = bookAt(ctx.game.worldSeed, inst, mid, ctx.now)
    const bid = book.bids[0]
    const ask = book.asks[0]
    return [
      [L('manip.instrument'), inst.short],
      [L('manip.spread'), pct(inst.tick * 100, 2)],
      [L('manip.bestBidAsk'), bid && ask ? `${usdPrice(bid.price)} · ${usdPrice(ask.price)}` : '—'],
      [L('manip.firstLevel'), bid && ask ? L('manip.firstLevelValue', { bid: fmtUsd(bid.size, lang()), ask: fmtUsd(ask.size, lang()) }) : '—'],
    ]
  },
  'manip.position': ({ game, now }) => {
    const kb = game.keyboards.find((k) => k.id === game.equippedId)
    const leverage = kb ? leverageOf(kb.tier, kb.plus) : 0
    const oldest = game.manip.positions[0]
    const inst = oldest ? MANIP_BY_ID[oldest.instrumentId] : null
    const mark = oldest && inst ? priceNow(game.worldSeed, inst, now, game.manip.impacts) : Number.NaN
    return [
      [L('leverage'), kb ? fmtLeverageText(leverage, lang()) : L('manip.noKeyboard')],
      [L('manip.costToOpen'), kb ? L('manip.costValue', { gold: gold(leverage) }) : '—'],
      [L('openPositions'), int(game.manip.positions.length)],
      [
        L('manip.oldest'),
        oldest && inst
          ? L('manip.oldestValue', { side: oldest.side, inst: inst.short, pnl: Number.isFinite(mark) ? fmtSignedUsd(positionPnl(oldest, mark), lang()) : L('manip.noMarketWhole') })
          : L('none'),
      ],
    ]
  },
  'manip.whale': ({ game, now }) => {
    const alarms = recentAlarms(game.worldSeed, now, 30_000, game.manip.impacts)
    const latest = alarms[0]
    return [
      [L('manip.pushes30s'), int(alarms.length)],
      [
        L('latest'),
        latest
          ? L('manip.whaleValue', { kind: L(`kind.${latest.kind}`), inst: MANIP_BY_ID[latest.instrumentId].short, change: fmtPct((Math.exp(latest.logImpact) - 1) * 100, lang(), 1), ago: fmtAgoT(now - latest.at) })
          : L('manip.quiet'),
      ],
    ]
  },
  'manip.records': ({ game, now }) => [
    [L('manip.ordersToday'), int(game.manip.orders.filter((o) => o.at > game.competition.windowStart).length)],
    [L('manip.recordsOpenIn'), fmtDuration(nextCutoffAt(game.competition.windowStart) - now)],
  ],
  'manip.board': ({ game, now }) => {
    const today = realizedToday(game)
    return [
      [L('manip.profitToday'), fmtSignedUsd(today.pnl, lang())],
      [L('manip.boardValue'), fmtPct((today.pnl / Math.max(1, game.competition.startBalance)) * 100, lang())],
      [L('manip.countedItems'), int(today.count)],
      [L('manip.cutoffIn'), fmtDuration(nextCutoffAt(game.competition.windowStart) - now)],
    ]
  },
  'launch.page': ({ game }) => [
    [L('launch.fee'), goldInt(DEMO.manipulation.launchFeeGold)],
    [L('yourGold'), gold(game.balances.gold)],
    [L('launch.yours'), game.manip.launches.length > 0 ? game.manip.launches.map((d) => ticker(d.ticker)).join(', ') : L('noneYet')],
  ],
  'launch.feed': ({ game, now }) => {
    const feed = feedTokens(game.worldSeed, now, game.manip.launches)
    const newest = feed[0]
    return [
      [L('launch.listed'), int(feed.length)],
      [L('launch.yoursCount'), int(feed.filter((d) => d.you).length)],
      [L('launch.newest'), newest ? L('launch.newestValue', { ticker: ticker(newest.ticker), ago: fmtAgoT(now - newest.launchedAt) }) : L('none')],
    ]
  },
  'launch.status': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return noToken()
    return [
      [L('token'), ticker(t.def.ticker)],
      [L('launch.status'), L(`status.${tokenStatus(t.def, t.state, ctx.now)}`)],
      [L('launch.change5m'), fmtPct(recentChange(t.state, ctx.now, 5 * 60_000) * 100, lang(), 1)],
      [L('launch.holders'), int(t.state.holders)],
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
      [L('launch.bags'), int(game.manip.bags.length)],
      [L('launch.worthNow'), fmtUsd(value, lang())],
      [L('launch.againstPaid'), fmtSignedUsd(value - cost, lang())],
    ]
  },
  'launch.curve': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return noToken()
    return [
      [L('token'), ticker(t.def.ticker)],
      [L('price'), usdPrice(curvePrice(t.state.curve))],
      [L('launch.marketCap'), fmtUsdShort(marketCap(t.state.curve), lang())],
      [L('launch.soldOnCurve'), L('tokens', { n: fmtCompact(t.state.curve.sold, lang()) })],
    ]
  },
  'launch.graduation': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return noToken()
    const curve = t.state.curve
    return [
      [L('token'), ticker(t.def.ticker)],
      [L('launch.raised'), curve.graduated ? L('launch.graduatedValue') : L('launch.raisedValue', { raised: fmtUsd(curve.raised, lang()), goal: fmtUsd(CURVE.graduationQuote, lang()) })],
      [L('launch.curveFilled'), pct(graduationProgress(curve) * 100, 0)],
      [L('launch.graduated'), t.state.graduatedAt != null ? ago(ctx.now - t.state.graduatedAt) : L('notYet')],
    ]
  },
  'launch.fees': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return noToken()
    const fees = t.state.curve.creatorFees
    return [
      [L('token'), ticker(t.def.ticker)],
      [L('launch.feeNow'), pct(t.feeBps / 100, 1)],
      [L('launch.creatorFees'), fmtUsd(fees, lang())],
      [L('launch.yoursToClaim'), t.def.you ? fmtUsd(Math.max(0, fees - (ctx.game.manip.feesClaimed[t.def.id] ?? 0)), lang()) : L('launch.notYours')],
    ]
  },
  'launch.sniper': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return noToken()
    return [
      [L('token'), ticker(t.def.ticker)],
      [L('launch.protection'), t.def.antiSniper ? L('on') : L('off')],
      [L('launch.feeNow'), pct(t.feeBps / 100, 1)],
      [L('launch.normalFeeIn'), t.feeBps > CURVE.feeBps ? fmtClock(t.def.launchedAt + CURVE.sniperWindowMs - ctx.now) : L('launch.alreadyNormal')],
    ]
  },
  'launch.vesting': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return noToken()
    const cliffEnds = t.def.launchedAt + DEMO.manipulation.vestCliffDays * DAY_MS
    return [
      [L('token'), ticker(t.def.ticker)],
      [L('launch.vested'), pct(t.def.vestPct, 0)],
      [L('launch.curveAndPool'), L('launch.ofSupply', { pct: pct(t.state.curve.scale * 100, 0) })],
      [L('launch.cliffEndsIn'), t.def.vestPct > 0 ? fmtDaysT(Math.max(0, Math.ceil((cliffEnds - ctx.now) / DAY_MS))) : L('launch.noVesting')],
    ]
  },
  'launch.rug': (ctx) => {
    const t = launchNow(ctx)
    if (!t) return noToken()
    const status = t.state.ruggedAt != null ? L('launch.ruggedAgo', { ago: fmtAgoT(ctx.now - t.state.ruggedAt) }) : L('launch.notRugged')
    const bag = ctx.game.manip.bags.find((b) => b.tokenId === t.def.id && b.dev)
    if (!bag)
      return [
        [L('token'), ticker(t.def.ticker)],
        [L('launch.status'), status],
        [L('launch.launchBag'), L('none')],
      ]
    const drop = curvePrice(sellCurve(t.state.curve, bag.tokens, t.feeBps).curve) / curvePrice(t.state.curve) - 1
    return [
      [L('token'), ticker(t.def.ticker)],
      [L('launch.launchBag'), L('tokens', { n: fmtCompact(bag.tokens, lang()) })],
      [L('launch.priceAfterSelling'), fmtPct(drop * 100, lang(), 0)],
      [L('launch.countsAsRug'), drop <= RUG_DROP - 1 ? L('yes') : L('no')],
    ]
  },
}

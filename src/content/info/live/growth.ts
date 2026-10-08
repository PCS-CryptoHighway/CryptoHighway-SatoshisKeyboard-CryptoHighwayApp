import { DEMO } from '@ch/sk-core/config/demo-params'
import { KEY_PER_KEYS, fmtAmount, fmtClock, fmtCompact, fmtDuration, fmtInt, fmtLeverageText, fmtPct, fmtPercent, fmtPrice, fmtSignedUsd, fmtUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { CURVE, curvePrice, feeBpsAt, graduationProgress, marketCap, sellCurve } from '@ch/sk-core/rules/bonding-curve'
import { DAY_MS, nextCutoffAt, utcMidnight } from '@ch/sk-core/rules/competition'
import { FIRST_WEEK, QUESTS, nextMilestone, streakGold } from '@ch/sk-core/rules/growth'
import { displayName, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { RUG_DROP, recentChange, tokenStatus } from '@ch/sk-core/rules/launchpad'
import { MANIP_BY_ID, basePrice, bookAt, positionPnl, priceNow, recentAlarms } from '@ch/sk-core/rules/manip-market'
import { networkFeeInH2O } from '@ch/sk-core/rules/nft'
import { trialPhase, visiblePath } from '@ch/sk-core/rules/trial'
import { fmtDaysT } from '../../../i18n/days'
import { pathCheck, questSnapshot } from '../../../store/progress'
import { feedTokens, findTokenDef, tokenStateAt } from '../../../store/tokens'
import { lang, liveT } from './lt'
import type { LiveCtx, LiveMap, LiveRows } from './types'
import { fmtAgoT } from '../../../i18n/ago'

// Live values for the trial, streak, quests, invite, gift, manipulation and launch sheets.

const L = liveT('liveGrowth')

const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10)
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
const unitOf = (id: string) => L(`unit.${id}`, { n: int(KEY_PER_KEYS) })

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
    [L('gift.waiting'), L('gift.waitingValue', { n: int(waiting.length), h2o: fmtAmount(waiting.reduce((n, g) => n + g.h2o, 0), lang(), 2) })],
    [L('gift.nextReturn'), waiting.length > 0 ? fmtDuration(Math.min(...waiting.map((g) => g.expiresAt)) - now) : L('gift.nothingWaiting')],
  ]
}

export const GROWTH_LIVE: LiveMap = {
  'trial.path': ({ game, now }) => {
    const started = game.trialStartedAt
    const phase = trialPhase(started, now)
    if (started == null || !phase) return [[L('trial.trial'), L('trial.startsWithStrike')]]
    const check = pathCheck(game)
    const minutes = ((game.trialEndedAt ?? now) - started) / 60_000
    const steps = visiblePath()
    return [
      [L('trial.remaining'), game.trialEndedAt != null ? L('ended') : fmtClock(phase.remaining)],
      [L('trial.nextUnlock'), phase.next ? L('trial.nextUnlockValue', { tier: tierName(phase.next.tier), clock: fmtClock(phase.next.atMs - phase.elapsed) }) : L('trial.noneLeft')],
      [L('trial.stepsDone'), ofMax(steps.filter((s) => s.done(check, minutes)).length, steps.length)],
    ]
  },
  'trial.unlock': ({ game, now }) => {
    const trial = game.keyboards.filter((k) => k.trialEndsAt != null && k.trialEndsAt > now).pop()
    if (!trial || trial.trialEndsAt == null) return [[L('trial.keyboard'), L('trial.noneNow')]]
    return [
      [L('keyboard'), displayName(trial)],
      [L('leverage'), fmtLeverageText(leverageOf(trial.tier, trial.plus), lang())],
      [L('trial.left'), fmtClock(trial.trialEndsAt - now)],
    ]
  },
  'trial.end': ({ game, now }) => {
    const trials = new Set(game.keyboards.filter((k) => k.trialEndsAt != null).map((k) => k.id))
    const closing = game.positions.filter((p) => trials.has(p.keyboardId)).length + game.manip.positions.filter((p) => trials.has(p.keyboardId)).length
    return [
      [L('trial.endsIn'), game.trialStartedAt == null ? L('trial.notStarted') : game.trialEndedAt != null ? L('ended') : fmtClock(game.trialStartedAt + DEMO.trial.durationMs - now)],
      [L('trial.keyboards'), int(trials.size)],
      [L('trial.positionsClosing'), int(closing)],
      [L('trial.ownKeyboards'), int(game.keyboards.length - trials.size)],
    ]
  },
  'streak.page': (ctx) => {
    const { kept, days } = streakNow(ctx)
    const next = nextMilestone(days)
    return [
      [L('streak.streak'), fmtDaysT(days)],
      [L('streak.keptToday'), kept ? L('yes') : L('notYet')],
      [L('streak.dayEndsIn'), fmtDuration(utcMidnight(ctx.now) + DAY_MS - ctx.now)],
      [L('streak.nextMilestone'), next ? day(next.day) : L('allReached')],
    ]
  },
  'streak.gold': (ctx) => {
    const { kept, days } = streakNow(ctx)
    return [
      [L('streak.today'), kept ? L('streak.todayPaid', { n: int(streakGold(days)) }) : L('streak.todayOnFirst', { n: int(streakGold(days + 1)) })],
      [kept ? L('streak.tomorrow') : L('streak.tomorrowIfKept'), goldInt(streakGold(kept ? days + 1 : days + 2))],
      [L('streak.mostInADay'), goldInt(DEMO.streak.capGold)],
    ]
  },
  'streak.milestones': (ctx) => {
    const { days } = streakNow(ctx)
    const next = nextMilestone(days)
    const reached = ctx.game.streakMilestones
    return [
      [L('streak.reached'), reached.length > 0 ? reached.map((d) => day(d)).join(', ') : L('noneYet')],
      [L('next'), next ? L('streak.nextValue', { day: day(next.day), left: fmtDaysT(next.day - days) }) : L('allReached')],
    ]
  },
  'quests.page': ({ game }) => {
    const snapshot = questSnapshot(game)
    const open = QUESTS.filter((q) => !game.questsClaimed.includes(q.id))
    const ready = open.filter((q) => q.value(snapshot) >= q.goal)
    return [
      [L('quests.claimed'), ofMax(QUESTS.length - open.length, QUESTS.length)],
      [L('quests.ready'), L('quests.readyValue', { n: int(ready.length), gold: int(ready.reduce((n, q) => n + q.gold, 0)) })],
      [L('quests.stillToEarn'), goldInt(open.reduce((n, q) => n + q.gold, 0))],
    ]
  },
  'week.page': ({ game }) => {
    const snapshot = questSnapshot(game)
    const next = FIRST_WEEK.find((d) => !d.done(snapshot))
    return [
      [L('week.done'), ofMax(FIRST_WEEK.filter((d) => d.done(snapshot)).length, FIRST_WEEK.length)],
      [L('next'), next ? L('week.nextValue', { day: day(next.day), title: L(`week.task.${next.day}`) }) : L('week.allDone')],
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
  'gift.page': (ctx) => [
    [L('gift.networkFee'), L('h2o', { n: fmtAmount(networkFeeInH2O(ctx.quote('SOLUSDT')?.price ?? DEMO.nft.solUsdFallback, DEMO.nft.h2oUsd, DEMO.nft.marginPct), lang(), 2) })],
    [L('gift.yourH2o'), L('h2o', { n: fmtAmount(ctx.game.balances.h2o, lang(), 2) })],
    ...giftsWaiting(ctx),
  ],
  'gift.code': (ctx) => giftsWaiting(ctx),
  'notify.page': ({ game, now }) => {
    const latest = game.notices[0]
    return [
      [L('notify.switch'), game.notifyOptIn ? L('on') : L('off')],
      [L('notify.unread'), int(game.notices.filter((n) => !n.read).length)],
      [L('latest'), latest ? L('notify.latestValue', { title: latest.title, ago: fmtAgoT(now - latest.at) }) : L('noneYet')],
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

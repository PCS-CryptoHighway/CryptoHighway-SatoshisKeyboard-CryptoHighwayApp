import { DEMO } from '@ch/sk-core/config/demo-params'
import { KEY_PER_KEYS, fmtAmount, fmtKeys, fmtNum } from '@ch/sk-core/core/format'
import { createRng } from '@ch/sk-core/core/rng'
import { sha256Hex } from '@ch/sk-core/core/sha256'
import { arcadeBoard } from '@ch/sk-core/rules/arcade'
import { callSim } from '../sim/bridge'
import { DAY_MS, closesMonth, closesWeek, monthKey, weekKey } from '@ch/sk-core/rules/competition'
import { teamNames, type CraftBoards, type LaneBoard } from '@ch/sk-core/rules/craft-field'
import type { Tier } from '@ch/sk-core/rules/keyboard'
import { demoMintAddress } from '@ch/sk-core/rules/nft'
import { protectionFor } from '@ch/sk-core/rules/legend'
import { manipBoard } from '@ch/sk-core/rules/manip-board'
import { lfaBoard } from '@ch/sk-core/rules/lfa'
import { mergeFallBoard } from '@ch/sk-core/rules/merge-fall'
import { arenaBoard } from '@ch/sk-core/rules/arena'
import { laneReward, rentInKeys } from '@ch/sk-core/rules/rewards'
import { getQuote } from './prices'
import { useGame, utcDayKey, type CutoffRecord, type RewardLine } from './store'

type PeriodLanes = { tradeAvg: LaneBoard; account: LaneBoard }

const toKey = (keys: number) => Math.round(keys * KEY_PER_KEYS)
// The record's `summary` is the Server's English line byte for byte (w-odul-kalan C1): Server Blok 105 builds it with
// kesimOzetMetni in English, KEYS from keysMetni (four places, iOS rounding) = fmtKeys. No screen draws `summary` (they
// draw `rewardSummary` in the app language). The two-place copy of Blok 103 closed in Blok 112. Server Blok 113 (KARAR 84,
// F-2): the line names the gold GIVEN, the whole number the wallet gets (kesim.rules goldTamSayi = Math.round); `gold`
// (the rule's two-place result) stays the record's number and the digest's.

// Pure: final boards in, the lines and totals that land in the wallet out.
export function buildCutoffRecord(a: {
  id: string
  cutoffAt: number
  windowStart: number
  scheduled: boolean
  craft: CraftBoards | null
  play: { rank: number | null; value: number | null }
  // The Arcade board pays H2O and gold like every Play module.
  arcade?: { rank: number | null }
  // So does manipulation mode's.
  manip?: { rank: number | null }
  lfa?: { rank: number | null }
  mergeFall?: { rank: number | null }
  arena?: { rank: number | null }
  weekly: PeriodLanes | null
  monthly: PeriodLanes | null
  firstKeysPaid: boolean
  solUsd: number
  craftTrades: number
  forced?: boolean
  // The player holds Satoshi's Keyboard: its 1 KEYS shield comes out of this reward.
  keeper?: boolean
}): CutoffRecord {
  const lines: RewardLine[] = []
  const lane = (id: string, label: string, board: LaneBoard | undefined) => {
    const you = board?.you ?? null
    lines.push({ lane: id, label, rank: you?.rank ?? null, value: you?.value ?? null, key: toKey(board?.yourReward ?? 0), h2o: 0, gold: 0, share: null })
  }
  lane('tradeAvg', 'Craft · trade PnL average', a.craft?.tradeAvg)
  lane('account', 'Craft · account %', a.craft?.account)
  const team = a.craft?.team
  lines.push({
    lane: 'team',
    label: team?.you ? `Craft · team ${team.you.name}` : 'Craft · team',
    rank: team?.you?.rank ?? null,
    value: team?.you?.score ?? null,
    key: toKey(team?.yourReward ?? 0),
    h2o: 0,
    gold: 0,
    share: team?.you ? team.yourShare : null,
  })
  const playRank = a.play.rank
  lines.push({
    lane: 'play',
    label: 'Play · cryptomarket',
    rank: playRank,
    value: a.play.value,
    key: 0,
    h2o: playRank ? Math.round(laneReward(playRank, DEMO.rewards.playH2OPool) * 100) / 100 : 0,
    gold: playRank ? Math.round(laneReward(playRank, DEMO.rewards.playGoldPool) * 100) / 100 : 0,
    share: null,
  })
  if (a.arcade?.rank) {
    const rank = a.arcade.rank
    lines.push({ lane: 'arcade', label: 'Play · Arcade', rank, value: null, key: 0, h2o: Math.round(laneReward(rank, DEMO.rewards.arcadeH2OPool) * 100) / 100, gold: Math.round(laneReward(rank, DEMO.rewards.arcadeGoldPool) * 100) / 100, share: null })
  }
  if (a.manip?.rank) {
    const rank = a.manip.rank
    lines.push({ lane: 'manip', label: 'Play · manipulation mode', rank, value: null, key: 0, h2o: Math.round(laneReward(rank, DEMO.rewards.manipH2OPool) * 100) / 100, gold: Math.round(laneReward(rank, DEMO.rewards.manipGoldPool) * 100) / 100, share: null })
  }
  if (a.lfa?.rank) {
    const rank = a.lfa.rank
    lines.push({ lane: 'lfa', label: 'Play · LFK', rank, value: null, key: 0, h2o: Math.round(laneReward(rank, DEMO.rewards.lfaH2OPool) * 100) / 100, gold: Math.round(laneReward(rank, DEMO.rewards.lfaGoldPool) * 100) / 100, share: null })
  }
  if (a.mergeFall?.rank) {
    const rank = a.mergeFall.rank
    lines.push({ lane: 'mergeFall', label: 'Play · Merge Fall', rank, value: null, key: 0, h2o: Math.round(laneReward(rank, DEMO.rewards.mergeH2OPool) * 100) / 100, gold: Math.round(laneReward(rank, DEMO.rewards.mergeGoldPool) * 100) / 100, share: null })
  }
  if (a.arena?.rank) {
    const rank = a.arena.rank
    lines.push({ lane: 'arena', label: 'Play · PvP Arena', rank, value: null, key: 0, h2o: Math.round(laneReward(rank, DEMO.rewards.arenaH2OPool) * 100) / 100, gold: Math.round(laneReward(rank, DEMO.rewards.arenaGoldPool) * 100) / 100, share: null })
  }
  if (a.weekly) {
    lane('weeklyTradeAvg', 'Weekly · trade PnL average', a.weekly.tradeAvg)
    lane('weeklyAccount', 'Weekly · account %', a.weekly.account)
  }
  if (a.monthly) {
    lane('monthlyTradeAvg', 'Monthly · trade PnL average', a.monthly.tradeAvg)
    lane('monthlyAccount', 'Monthly · account %', a.monthly.account)
  }

  const grossKey = lines.reduce((n, l) => n + l.key, 0)
  const rentKey = !a.firstKeysPaid && grossKey > 0 ? Math.min(grossKey, toKey(rentInKeys(a.solUsd, DEMO.rewards.keysUsd))) : 0
  const afterRent = grossKey - rentKey
  const shield = a.keeper ? protectionFor(afterRent) : { protected: false, feeKey: 0 }
  const totalKey = afterRent - shield.feeKey
  const h2o = Math.round(lines.reduce((n, l) => n + l.h2o, 0) * 100) / 100
  const gold = Math.round(lines.reduce((n, l) => n + l.gold, 0) * 100) / 100
  const goldGiven = Math.round(gold)
  const parts = [totalKey > 0 ? `+${fmtKeys(totalKey, 'en')}` : '', h2o > 0 ? `+${fmtAmount(h2o, 'en', 2)} H2O` : '', goldGiven > 0 ? `+${fmtAmount(goldGiven, 'en', 0)} gold` : ''].filter(Boolean)
  const digest = sha256Hex(`${a.id}:${totalKey}:${h2o}:${gold}`)

  return {
    id: a.id,
    cutoffAt: a.cutoffAt,
    windowStart: a.windowStart,
    scheduled: a.scheduled,
    lines,
    grossKey,
    rentKey,
    totalKey,
    h2o,
    gold,
    summary: parts.length ? parts.join(' · ') : 'No rank in a paid top 100 this time.',
    txSignature: demoMintAddress(`${digest}:a`) + demoMintAddress(`${digest}:b`),
    confirmMs: 400 + (parseInt(digest.slice(0, 4), 16) % 1_600),
    tradeAvg: a.craft?.tradeAvg.you?.value ?? null,
    account: a.craft?.account.you?.value ?? null,
    craftTrades: a.craftTrades,
    forced: a.forced ?? false,
    protectionKey: shield.feeKey,
    keeper: a.keeper ? (shield.protected ? 'protected' : 'vulnerable') : null,
  }
}

// Presenter override: slots the player into the paid top 3 so the payout can be shown live. Never lowers a real rank.
export function presenterTopRanks(craft: CraftBoards, player: { handle: string; tier: Tier; plus: number; teamId?: number | null; teamName?: string }, seed: string): CraftBoards {
  const rng = createRng(`${seed}:presenter-top`)
  const slot = (lane: LaneBoard): LaneBoard => {
    const rank = rng.int(2, 3)
    if (lane.you && lane.you.rank <= rank) return lane
    const above = lane.rows[rank - 2]?.value ?? 5
    const below = lane.rows[rank - 1]?.value ?? above - 1
    const base = lane.you ?? { handle: player.handle, tier: player.tier, plus: player.plus, trades: 1, you: true }
    return { ...lane, you: { ...base, rank, value: (above + below) / 2 }, yourReward: laneReward(rank) }
  }
  const team = craft.team
  const teamRank = rng.int(2, 3)
  // With no closed trade in the window the board has no row for the player's team yet.
  const yours = team.you ?? (player.teamId != null && player.teamName ? { rank: Number.POSITIVE_INFINITY, teamId: player.teamId, name: player.teamName, score: 0, members: 6, you: true } : null)
  let forcedTeam = team
  if (yours && yours.rank > teamRank) {
    const above = team.rows[teamRank - 2]?.score ?? 3
    const below = team.rows[teamRank - 1]?.score ?? above - 0.5
    const share = Math.max(team.yourShare, rng.range(0.2, 0.34))
    forcedTeam = { ...team, you: { ...yours, rank: teamRank, score: (above + below) / 2 }, yourShare: share, yourReward: laneReward(teamRank) * share }
  }
  return { ...craft, tradeAvg: slot(craft.tradeAvg), account: slot(craft.account), team: forcedTeam }
}

let running = false

// Freezes the boards, computes every reward the player earned and sends it to their wallet.
export async function runCutoff(cutoffAt: number, scheduled: boolean): Promise<void> {
  if (running) return
  running = true
  try {
    const s = useGame.getState()
    const windowStart = s.competition.windowStart
    if (!s.wallet) {
      useGame.setState((st) => ({ competition: { ...st.competition, windowStart: cutoffAt } }))
      return
    }
    const kb = s.keyboards.find((k) => k.id === s.equippedId && k.trialEndsAt == null) ?? s.keyboards.find((k) => k.trialEndsAt == null)
    const tier = kb?.tier ?? 'standard'
    const plus = kb?.plus ?? 0
    const inWindow = s.history.filter((t) => !t.waived && t.closedAt >= windowStart && t.closedAt <= cutoffAt)
    const craftTrades = inWindow.filter((t) => t.mode === 'ranked')
    const playTrades = inWindow.filter((t) => (t.mode ?? 'fun') === 'fun')

    const forced = s.forceCutoffTop
    const rawCraft = await callSim('craftBoards', {
      seed: s.worldSeed,
      windowStart,
      now: cutoffAt,
      top: 3,
      player: {
        handle: s.wallet.handle,
        tier,
        plus,
        startBalance: s.competition.startBalance,
        teamId: s.competition.teamId,
        trades: craftTrades.map((t) => ({ pnlPct: t.pnlPct, pnlNet: t.pnlNet, notional: t.size, closedAt: t.closedAt })),
      },
    })
    const craft = forced ? presenterTopRanks(rawCraft, { handle: s.wallet.handle, tier, plus, teamId: s.competition.teamId, teamName: s.competition.teamId != null ? teamNames(s.worldSeed)[s.competition.teamId] : undefined }, `${s.worldSeed}:${cutoffAt}`) : rawCraft

    let play: { rank: number | null; value: number | null } = { rank: null, value: null }
    if (playTrades.length > 0) {
      const pnlPct = (playTrades.reduce((n, t) => n + t.pnlNet, 0) / Math.max(1, s.competition.startBalance)) * 100
      const board = await callSim('playBoard', {
        seed: s.worldSeed,
        dayKey: utcDayKey(windowStart),
        dayStart: windowStart,
        now: cutoffAt,
        playersLive: DEMO.field.playersLive,
        you: { handle: s.wallet.handle, tier, plus, pnlPct },
        top: 1,
      })
      play = { rank: board.you?.rank ?? null, value: pnlPct }
    }
    if (forced) {
      const rng = createRng(`${s.worldSeed}:${cutoffAt}:presenter-play`)
      play = { rank: rng.int(4, 9), value: Math.max(play.value ?? 0, rng.range(4, 9)) }
    }

    const arcadeRounds = s.arcade.filter((e) => e.settlement && e.closeAt > windowStart && e.closeAt <= cutoffAt)
    let arcade: { rank: number | null } = { rank: null }
    if (arcadeRounds.length > 0) {
      const profit = arcadeRounds.reduce((n, e) => n + (e.settlement?.profit ?? 0), 0)
      const board = arcadeBoard({ seed: s.worldSeed, dayKey: utcDayKey(windowStart), dayStart: windowStart, now: cutoffAt, you: { handle: s.wallet.handle, profit, rounds: arcadeRounds.length }, top: 1 })
      arcade = { rank: board.you?.rank ?? null }
    }

    const manipDay = s.manip.realized.filter((r) => r.at > windowStart && r.at <= cutoffAt)
    let manip: { rank: number | null } = { rank: null }
    if (manipDay.length > 0) {
      const pnlPct = (manipDay.reduce((n, r) => n + r.pnl, 0) / Math.max(1, s.competition.startBalance)) * 100
      const equipped = s.keyboards.find((k) => k.id === s.equippedId)
      const board = manipBoard({ seed: s.worldSeed, dayKey: utcDayKey(windowStart), dayStart: windowStart, now: cutoffAt, you: { handle: s.wallet.handle, tier: equipped?.tier ?? tier, plus: equipped?.plus ?? plus, pnlPct, orders: manipDay.length }, top: 1 })
      manip = { rank: board.you?.rank ?? null }
    }

    const lfaDay = s.lfa.runs.filter((r) => r.at > windowStart && r.at <= cutoffAt)
    let lfa: { rank: number | null } = { rank: null }
    if (lfaDay.length > 0) {
      const equipped = s.keyboards.find((k) => k.id === s.equippedId)
      const best = Math.max(...lfaDay.map((r) => r.score))
      const board = lfaBoard({ seed: s.worldSeed, dayKey: utcDayKey(windowStart), dayStart: windowStart, now: cutoffAt, you: { handle: s.wallet.handle, tier: equipped?.tier ?? tier, plus: equipped?.plus ?? plus, score: best, runs: lfaDay.length }, top: 1 })
      lfa = { rank: board.you?.rank ?? null }
    }

    const mergeDay = s.mergeFall.games.filter((g) => g.at > windowStart && g.at <= cutoffAt)
    let mergeFall: { rank: number | null } = { rank: null }
    if (mergeDay.length > 0) {
      const equipped = s.keyboards.find((k) => k.id === s.equippedId)
      const best = Math.max(...mergeDay.map((g) => g.score))
      const board = mergeFallBoard({ seed: s.worldSeed, dayKey: utcDayKey(windowStart), dayStart: windowStart, now: cutoffAt, you: { handle: s.wallet.handle, tier: equipped?.tier ?? tier, plus: equipped?.plus ?? plus, score: best, games: mergeDay.length }, top: 1 })
      mergeFall = { rank: board.you?.rank ?? null }
    }

    const arenaDay = [...s.arena.duels, ...s.arena.royales].filter((m) => m.at > windowStart && m.at <= cutoffAt)
    let arena: { rank: number | null } = { rank: null }
    if (arenaDay.length > 0) {
      const equipped = s.keyboards.find((k) => k.id === s.equippedId)
      const points = arenaDay.reduce((n, m) => n + m.points, 0)
      const board = arenaBoard({ seed: s.worldSeed, dayKey: utcDayKey(windowStart), dayStart: windowStart, now: cutoffAt, you: { handle: s.wallet.handle, tier: equipped?.tier ?? tier, plus: equipped?.plus ?? plus, points, matches: arenaDay.length }, top: 1 })
      arena = { rank: board.you?.rank ?? null }
    }

    const periodLanes = async (key: string, days: number, since: number, pool: number): Promise<PeriodLanes> => {
      const past = s.cutoffs.filter((c) => c.windowStart >= since)
      const trades = past.reduce((n, c) => n + c.craftTrades, 0) + craftTrades.length
      const account = past.reduce((n, c) => n + (c.account ?? 0), 0) + (craft.account.you?.value ?? 0)
      const weighted = past.reduce((n, c) => n + (c.tradeAvg ?? 0) * c.craftTrades, 0) + (craft.tradeAvg.you?.value ?? 0) * craftTrades.length
      const player = (value: number) => (trades > 0 ? { handle: s.wallet!.handle, tier, plus, value, trades } : null)
      const [tradeAvg, acct] = await Promise.all([
        callSim('periodBoard', { seed: s.worldSeed, periodKey: key, days, lane: 'tradeAvg', pool, player: player(trades ? weighted / trades : 0), top: 3 }),
        callSim('periodBoard', { seed: s.worldSeed, periodKey: key, days, lane: 'account', pool, player: player(account), top: 3 }),
      ])
      return { tradeAvg, account: acct }
    }

    const weekly = scheduled && closesWeek(cutoffAt) ? await periodLanes(weekKey(cutoffAt - DAY_MS), 7, cutoffAt - 7 * DAY_MS, DEMO.rewards.weeklyPool) : null
    const monthStart = Date.parse(`${monthKey(cutoffAt - DAY_MS)}-01T00:00:00Z`)
    const monthly = scheduled && closesMonth(cutoffAt) ? await periodLanes(monthKey(cutoffAt - DAY_MS), Math.round((cutoffAt - monthStart) / DAY_MS), monthStart, DEMO.rewards.monthlyPool) : null

    const record = buildCutoffRecord({
      id: `cutoff-${windowStart}-${cutoffAt}`,
      cutoffAt,
      windowStart,
      scheduled,
      craft,
      play,
      arcade,
      manip,
      lfa,
      mergeFall,
      arena,
      weekly,
      monthly,
      firstKeysPaid: s.competition.firstKeysPaid,
      solUsd: getQuote('SOLUSDT')?.price ?? DEMO.nft.solUsdFallback,
      craftTrades: craftTrades.length,
      forced,
      keeper: s.legend.chain[0]?.you === true,
    })
    useGame.getState().applyCutoff(record)
    if (forced) useGame.setState({ forceCutoffTop: false })
  } finally {
    running = false
  }
}

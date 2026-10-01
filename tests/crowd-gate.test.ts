import { beforeEach, describe, expect, it, vi } from 'vitest'

// KARAR 21, "product" project (vitest.config.ts): __SK_SIM_CROWD__ is false exactly as in a build and the dev server.
// Every crowd generator answers empty, the crowd source gives no number, and the store starts nothing that needs
// another player. The rules of the same generators are tested in the "rules" project.

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { SIM_CROWD } = await import('@ch/sk-core/rules/crowd')
const { CROWD_SOURCE, crowdCount, useCrowd } = await import('../src/store/crowd')
const { playBoard, strikeField } = await import('@ch/sk-core/rules/field')
const { craftBoards, periodBoard } = await import('@ch/sk-core/rules/craft-field')
const { arcadeBoard, crowdPools, makeRound, settleRound, withStake } = await import('@ch/sk-core/rules/arcade')
const { arenaBoard, duelOpponent, leagueLadder, royaleBots, royaleSchedule } = await import('@ch/sk-core/rules/arena')
const { manipBoard } = await import('@ch/sk-core/rules/manip-board')
const { lfaBoard } = await import('@ch/sk-core/rules/lfa')
const { mergeFallBoard } = await import('@ch/sk-core/rules/merge-fall')
const { crowdReact, reactTo, slotMessage } = await import('@ch/sk-core/rules/chat')
const { CHAT_AFTER_LOSS, CHAT_AFTER_WIN } = await import('@ch/sk-core/rules/handles')
const { contenders, rivalHandle, worldKeepers } = await import('@ch/sk-core/rules/legend')
const { hallOfChampions, palOwners, pastResults, proposals, seatChanges } = await import('@ch/sk-core/rules/community')
const { botPosition } = await import('@ch/sk-core/rules/social')
const { recentLaunches } = await import('@ch/sk-core/rules/launchpad')
const { pushHandle, pushesBetween } = await import('@ch/sk-core/rules/manip-market')
const { seedBook, slotOpen, startFlow, whaleLiquidation } = await import('@ch/sk-core/rules/perps-flow')
const { runSim } = await import('@ch/sk-core/rules/run')
const { feedTokens, findTokenDef } = await import('../src/store/tokens')
const { useGame } = await import('../src/store/store')

const T0 = Date.parse('2026-09-15T12:03:20Z')
const DAY = 86_400_000
const SEEDS = ['a', 'crowd-gate', 'k9', 'world-7']
const dayStart = Date.parse('2026-09-15T00:00:00Z')

// A generated handle looks like "@adjective_noun" (sim/handles.ts makeHandle).
const HANDLE = /@[a-z]+_[a-z]+\d*/

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value)
  else if (Array.isArray(value)) for (const v of value) strings(v, out)
  else if (value && typeof value === 'object') for (const v of Object.values(value)) strings(v, out)
  return out
}

const you = { handle: 'me', tier: 'standard' as const, plus: 0 }

describe('KARAR 21: the crowd generators are off outside the test runner', () => {
  it('runs with the generators off and the crowd source at none', () => {
    expect(SIM_CROWD).toBe(false)
    expect(CROWD_SOURCE).toBe('none')
  })

  it('shows no player count, even if a number were stored', () => {
    expect(crowdCount()).toBeNull()
    useCrowd.setState({ online: 3_000 })
    expect(crowdCount()).toBeNull()
    useCrowd.setState({ online: null })
  })

  it('makes no board, no rank and no total', () => {
    for (const seed of SEEDS) {
      const board = { seed, dayKey: '2026-09-15', dayStart, now: dayStart + DAY / 2, top: 20 }
      expect(playBoard({ ...board, playersLive: 3_000, you: { ...you, pnlPct: 4 } })).toEqual({ rows: [], you: null, total: null })
      expect(arcadeBoard({ ...board, you: { handle: 'me', profit: 50, rounds: 3 } })).toEqual({ rows: [], you: null, total: null })
      expect(arenaBoard({ ...board, you: { ...you, points: 90, matches: 2 } })).toEqual({ rows: [], you: null, total: null })
      expect(manipBoard({ ...board, you: { ...you, pnlPct: 2, orders: 3 } })).toEqual({ rows: [], you: null, total: null })
      expect(lfaBoard({ ...board, you: { ...you, score: 9_000, runs: 2 } })).toEqual({ rows: [], you: null, total: null })
      expect(mergeFallBoard({ ...board, you: { ...you, score: 5_000, games: 2 } })).toEqual({ rows: [], you: null, total: null })
      expect(strikeField({ seed, minuteKey: 29_000_000, marketMovePct: 0.2, playerPnlPct: 1, playersLive: 3_000 })).toBeNull()
      const empty = { rows: [], you: null, ghost: null, ranked: null, yourReward: 0 }
      expect(periodBoard({ seed, periodKey: '2026-W38', days: 7, lane: 'account', pool: 1_250, player: { ...you, value: 3, trades: 4 }, top: 20 })).toEqual(empty)
    }
  })

  it('keeps the player’s own Ranked values while nobody is ranked (KARAR 21 (d))', () => {
    const trades = [
      { pnlPct: 2, pnlNet: 200, notional: 10_000, closedAt: dayStart + 1_000 },
      { pnlPct: -1, pnlNet: -100, notional: 10_000, closedAt: dayStart + 2_000 },
    ]
    const b = craftBoards({ seed: 'k9', windowStart: dayStart, now: dayStart + 10_000, player: { ...you, trades, startBalance: 10_000, teamId: 17 }, top: 20 })
    for (const lane of [b.tradeAvg, b.account, b.volume, b.winRate]) expect(lane).toEqual({ rows: [], you: null, ghost: null, ranked: null, yourReward: 0 })
    expect(b.team).toMatchObject({ rows: [], you: null, ranked: null, topFive: [], yourReward: 0 })
    expect(b.own).toEqual({ tradeAvg: 0.5, account: 1 })
  })

  it('answers every worker request empty', () => {
    const base = { seed: 'k9', dayKey: '2026-09-15', dayStart, now: dayStart + 1_000, playersLive: 3_000, you: null }
    expect(runSim({ kind: 'playBoard', ...base })).toEqual({ rows: [], you: null, total: null })
    expect(runSim({ kind: 'strikeField', seed: 'k9', minuteKey: 1, marketMovePct: 0.1, playerPnlPct: 0, playersLive: 3_000 })).toBeNull()
    expect(runSim({ kind: 'periodBoard', seed: 'k9', periodKey: 'all-time', days: 30, lane: 'tradeAvg', pool: 0, player: null })).toMatchObject({ rows: [], ranked: null })
    expect(runSim({ kind: 'craftBoards', seed: 'k9', windowStart: dayStart, now: dayStart + 1, player: null })).toMatchObject({ tradeAvg: { rows: [], ranked: null } })
  })

  it('puts no other player in the chat, and no voice after a First Strike', () => {
    const world = { seed: 'k9', markets: ['BTC', 'ETH'] as const, keeper: { handle: '@cold_whale', no: 3 } }
    for (let slot = 0; slot < 400; slot++) expect(slotMessage(world, slot)).toBeNull()
    expect(reactTo(world, { kind: 'move', market: 'BTC', pct: 2 }, 'me', T0, 's')).toEqual([])
    expect(reactTo(world, { kind: 'you-said', text: 'gm' }, 'me', T0, 's')).toEqual([])
    expect(reactTo(world, { kind: 'liquidation', market: 'SOL', side: 'long', leverage: 50, sizeUsd: 2_000_000, lossUsd: 40_000 }, 'me', T0, 's')).toEqual([])
    const mine = [{ id: 'you-1', at: T0, kind: 'you' as const, handle: 'me', tier: 'standard' as const, text: 'gm', reactions: {}, mine: [] }]
    for (let slot = 0; slot < 200; slot++) expect(crowdReact('k9', mine, slot)).toEqual(mine)
    expect(CHAT_AFTER_WIN).toEqual([])
    expect(CHAT_AFTER_LOSS).toEqual([])
  })

  it('has no keeper, owner, champion, past vote or rival before real players', () => {
    for (const seed of SEEDS) {
      expect(worldKeepers(seed, T0)).toEqual([])
      expect(contenders(seed, T0)).toEqual([])
      expect(rivalHandle(seed, T0)).toBeNull()
      expect(palOwners(seed, Math.floor(T0 / DAY))).toEqual([])
      expect(seatChanges(seed, Math.floor(T0 / DAY), 14)).toEqual([])
      const hall = hallOfChampions(seed, T0, 60)
      expect(hall.seasons).toEqual([])
      expect(hall.live.season).toBe(1)
      const champs = { tradeAvg: '@champion', account: '@champion', designs: ['A', 'B'] as [string, string] }
      const list = proposals(seed, T0, champs)
      for (const p of list) for (const o of p.options) {
        expect(o.botKey).toBe(0)
        expect(o.by).toBeNull()
      }
      expect(pastResults(seed, T0, champs)).toEqual([])
    }
  })

  it('matches no opponent, seats nobody in a royale, holds no one else’s position', () => {
    for (const seed of SEEDS) {
      expect(duelOpponent(seed, 'duel-1', 1_200)).toBeNull()
      expect(royaleBots(seed, T0)).toEqual([])
      expect(leagueLadder(seed, 1_200)).toEqual([{ handle: 'you', elo: 1_200, you: true }])
      expect(botPosition(seed, '@cold_whale', 'paragon', 3, T0)).toBeNull()
    }
  })

  it('adds no crowd stake, launch, push, big position or whale', () => {
    const round = makeRound('BTC', T0 + 30_000, 60_000)
    for (const seed of SEEDS) {
      expect(crowdPools(seed, round, T0, 1)).toEqual({ up: 0, down: 0 })
      expect(recentLaunches(seed, T0, 90 * 60_000)).toEqual([])
      expect(feedTokens(seed, T0, [])).toEqual([])
      expect(findTokenDef(seed, 'bot-12345', [])).toBeNull()
      expect(pushesBetween(seed, T0 - DAY, T0)).toEqual([])
      expect(pushHandle(seed, { instrumentId: 'MEME', at: T0 } as never)).toBeNull()
      const prices = { BTC: 100_000, ETH: 4_000, SOL: 150, JUP: 1 }
      expect(seedBook(seed, prices, T0)).toEqual([])
      expect(slotOpen(seed, 12, prices)).toBeNull()
      expect(startFlow(seed, prices, T0).book).toEqual([])
      expect(whaleLiquidation(seed, 'SOL', 150, T0)).toBeNull()
    }
  })

  it('settles a round alone like the game server: nobody on the winning side, every stake back (D1)', () => {
    const alone = withStake({ up: 0, down: 0 }, 'up', 100)
    expect(settleRound(alone, 'up', 100, 100, 99)).toEqual({ outcome: 'refund', winningSide: 'down', payout: 100, profit: 0, jackpot: false })
    expect(settleRound(alone, 'up', 100, 100, 101)).toMatchObject({ outcome: 'win', payout: 100, profit: 0 })
    expect(settleRound(alone, 'up', 100, 100, 100)).toMatchObject({ outcome: 'refund', winningSide: null })
    expect(settleRound({ up: 100, down: 300 }, 'up', 100, 100, 99)).toMatchObject({ outcome: 'loss', payout: 0, profit: -100 })
  })

  it('never lets a generated handle out of any generator', () => {
    const seen: string[] = []
    const round = makeRound('ETH', T0 + 10_000, 300_000)
    for (const seed of SEEDS) {
      for (let d = 0; d < 5; d++) {
        const now = T0 + d * DAY
        const board = { seed, dayKey: `k-${d}`, dayStart: now - DAY / 2, now, top: 50 }
        strings(playBoard({ ...board, playersLive: 3_000, you: null }), seen)
        strings(arcadeBoard({ ...board, you: null }), seen)
        strings(arenaBoard({ ...board, you: null }), seen)
        strings(manipBoard({ ...board, you: null }), seen)
        strings(lfaBoard({ ...board, you: null }), seen)
        strings(mergeFallBoard({ ...board, you: null }), seen)
        strings(strikeField({ seed, minuteKey: d, marketMovePct: 0.3, playerPnlPct: 0, playersLive: 3_000 }), seen)
        strings(craftBoards({ seed, windowStart: now - DAY / 2, now, player: null, top: 50 }), seen)
        strings(periodBoard({ seed, periodKey: `p-${d}`, days: 7, lane: 'tradeAvg', pool: 1, player: null, top: 50 }), seen)
        strings(worldKeepers(seed, now), seen)
        strings(contenders(seed, now), seen)
        strings(palOwners(seed, Math.floor(now / DAY)), seen)
        strings(hallOfChampions(seed, now, 60), seen)
        strings(royaleBots(seed, royaleSchedule(now).startsAt), seen)
        strings(duelOpponent(seed, `d-${d}`, 1_300), seen)
        strings(leagueLadder(seed, 1_300 + d * 40), seen)
        strings(recentLaunches(seed, now, 90 * 60_000), seen)
        strings(crowdPools(seed, round, now), seen)
        for (let s = 0; s < 60; s++) strings(slotMessage({ seed, markets: ['BTC'], keeper: null }, d * 100 + s), seen)
      }
    }
    expect(seen.filter((s) => HANDLE.test(s))).toEqual([])
  })
})

describe('KARAR 21 in the store: nothing that needs another player starts, and no gold is taken', () => {
  beforeEach(() => {
    memory.clear()
    useGame.setState(useGame.getInitialState(), true)
    useGame.setState({ worldSeed: 'crowd-gate' })
    useGame.getState().connectWallet('passkey', T0)
    useGame.getState().markStreak(T0)
  })

  it('finds no duel opponent', () => {
    const gold = useGame.getState().balances.gold
    expect(useGame.getState().startDuel({ market: 'BTC', durationMs: 60_000, price: 100_000, now: T0 })).toBe('no-opponent')
    expect(useGame.getState().arena.duel).toBeNull()
    expect(useGame.getState().balances.gold).toBe(gold)
  })

  it('sells no royale seat', () => {
    const gold = useGame.getState().balances.gold
    expect(useGame.getState().joinRoyale(T0)).toBe('no-players')
    expect(useGame.getState().arena.royale).toBeNull()
    expect(useGame.getState().balances.gold).toBe(gold)
  })

  it('refunds a seat kept from before and runs no royale with nobody in it', () => {
    const { startsAt, market } = royaleSchedule(T0)
    const gold = useGame.getState().balances.gold
    const seat = { id: `royale-${startsAt}-1`, slot: startsAt, startsAt, market, startPrice: null, balance: 1_000, keyboardId: useGame.getState().equippedId!, leverage: 1, gold: 5, position: null, trades: 0, intervalMs: 60_000, nextOutAt: startsAt + 60_000, outs: [], yourPlace: null, finished: false, recorded: false, winner: null }
    useGame.setState((s) => ({ arena: { ...s.arena, royale: seat } }))
    const r = useGame.getState().royaleTick(100_000, startsAt + 5 * 60_000)
    expect(r).toEqual({ outs: [], record: null })
    expect(useGame.getState().arena.royale).toBeNull()
    expect(useGame.getState().arena.royales).toEqual([])
    expect(useGame.getState().balances.gold).toBe(gold + 5)
  })

  it('lets the first claim of Satoshi’s Keyboard come from nobody', () => {
    useGame.setState((s) => ({
      keyboards: [...s.keyboards, { ...s.keyboards[0]!, id: 'pal-1', tier: 'pal', serial: 7, legend: false, trialEndsAt: null }],
      balances: { ...s.balances, key: 30_000_000 },
    }))
    expect(useGame.getState().claimThrone({ keyboardId: 'pal-1', fromHandle: '', fromNo: 0, now: T0 })).toBe('ok')
    const keeper = useGame.getState().legend.chain[0]!
    expect(keeper).toMatchObject({ no: 1, you: true })
    expect(keeper.how).toBe('First to pay 21,000,000 key with a Primal Ancient Legendary')
  })
})

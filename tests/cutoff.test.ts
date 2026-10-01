import { describe, expect, it, vi } from 'vitest'

// The cutoff module imports the store, which touches browser storage; keep it inert here.
vi.mock('../src/store/store', () => ({ useGame: { getState: () => ({}), setState: () => {} }, utcDayKey: (ms: number) => new Date(ms).toISOString().slice(0, 10) }))
vi.mock('../src/store/prices', () => ({ getQuote: () => undefined }))
vi.mock('../src/sim/bridge', () => ({ callSim: async () => null }))

const { buildCutoffRecord, presenterTopRanks } = await import('../src/store/cutoff')
const { KEY_PER_KEYS } = await import('@ch/sk-core/core/format')
const { laneReward, rentInKeys } = await import('@ch/sk-core/rules/rewards')

function lane(rank: number | null, reward: number) {
  return { rows: [], you: rank ? { rank, handle: '@me', tier: 'paragon' as const, plus: 3, value: 4.2, trades: 3, you: true } : null, ghost: null, ranked: 1_501, yourReward: reward }
}

const craft = {
  now: 0,
  tradeAvg: lane(1, laneReward(1)),
  account: lane(150, 0),
  volume: lane(null, 0),
  winRate: lane(null, 0),
  team: { rows: [], you: { rank: 2, teamId: 17, name: 'Night Shift', score: 3, members: 9, you: true }, ranked: 170, topFive: [], yourShare: 0.25, yourReward: laneReward(2) * 0.25 },
}

const base = { id: 'c1', cutoffAt: 86_400_000, windowStart: 0, scheduled: true, craft, play: { rank: 10, value: 3 }, weekly: null, monthly: null, solUsd: 150, craftTrades: 3 }

describe('cutoff record', () => {
  it('adds every paid lane and takes the token account rent from the first KEYS reward', () => {
    const r = buildCutoffRecord({ ...base, firstKeysPaid: false })
    const gross = Math.round(laneReward(1) * KEY_PER_KEYS) + Math.round(laneReward(2) * 0.25 * KEY_PER_KEYS)
    expect(r.grossKey).toBe(gross)
    expect(r.rentKey).toBe(Math.round(rentInKeys(150, 1) * KEY_PER_KEYS))
    expect(r.totalKey).toBe(gross - r.rentKey)
    expect(r.h2o).toBeGreaterThan(0)
    expect(r.gold).toBeGreaterThan(0)
    expect(r.txSignature.length).toBeGreaterThan(80)
  })

  it('charges no rent once the KEYS account exists', () => {
    const r = buildCutoffRecord({ ...base, firstKeysPaid: true })
    expect(r.rentKey).toBe(0)
    expect(r.totalKey).toBe(r.grossKey)
  })

  it('pays nothing and says so when the player has no paid rank', () => {
    const r = buildCutoffRecord({ ...base, firstKeysPaid: false, craft: null, play: { rank: null, value: null } })
    expect(r.totalKey).toBe(0)
    expect(r.rentKey).toBe(0)
    expect(r.summary).toContain('No rank')
  })
})

describe('presenter top 3 override', () => {
  const rows = [9, 7, 5].map((value, i) => ({ rank: i + 1, handle: `@bot${i}`, tier: 'standard' as const, plus: 0, value, trades: 4, you: false }))
  const board = (you: number | null) => ({
    rows,
    you: you ? { rank: you, handle: '@me', tier: 'paragon' as const, plus: 3, value: -0.3, trades: 1, you: true } : null,
    ghost: null,
    ranked: 1_200,
    yourReward: 0,
  })
  const teamRows = [4, 3, 2].map((score, i) => ({ rank: i + 1, teamId: i, name: `T${i}`, score, members: 8, you: false }))
  const boards = {
    now: 0,
    tradeAvg: board(900),
    account: board(null),
    volume: board(null),
    winRate: board(null),
    team: { rows: teamRows, you: { rank: 25, teamId: 17, name: 'Iron Anvils', score: 0.6, members: 9, you: true }, ranked: 170, topFive: [], yourShare: 0, yourReward: 0 },
  }
  const player = { handle: '@me', tier: 'paragon' as const, plus: 3 }

  it('puts the player into the paid top 3 with a value between the neighbours', () => {
    const f = presenterTopRanks(boards, player, 'seed')
    for (const lane of [f.tradeAvg, f.account]) {
      const you = lane.you!
      expect([2, 3]).toContain(you.rank)
      expect(you.value).toBeLessThan(rows[you.rank - 2]!.value)
      expect(you.value).toBeGreaterThan(rows[you.rank - 1]!.value)
      expect(lane.yourReward).toBeCloseTo(laneReward(you.rank))
    }
    expect([2, 3]).toContain(f.team.you!.rank)
    expect(f.team.yourShare).toBeGreaterThanOrEqual(0.2)
    expect(f.team.yourReward).toBeCloseTo(laneReward(f.team.you!.rank) * f.team.yourShare)
  })

  it('never lowers a real rank', () => {
    expect(presenterTopRanks({ ...boards, tradeAvg: board(1) }, player, 'seed').tradeAvg.you!.rank).toBe(1)
  })

  it('builds the team row from the player’s team when the board has none', () => {
    const f = presenterTopRanks({ ...boards, team: { ...boards.team, you: null } }, { ...player, teamId: 17, teamName: 'Iron Anvils' }, 'seed')
    expect(f.team.you?.name).toBe('Iron Anvils')
    expect([2, 3]).toContain(f.team.you!.rank)
    expect(f.team.yourReward).toBeGreaterThan(0)
  })
})

describe('keeper shield at the cutoff', () => {
  it('takes 1 KEYS out of the reward before it is sent', () => {
    const plain = buildCutoffRecord({ ...base, firstKeysPaid: true })
    const kept = buildCutoffRecord({ ...base, firstKeysPaid: true, keeper: true })
    expect(kept.keeper).toBe('protected')
    expect(kept.protectionKey).toBe(100_000_000)
    expect(kept.totalKey).toBe(plain.totalKey - 100_000_000)
  })

  it('leaves the keeper without a shield when no Craft reward landed', () => {
    const none = { ...craft, tradeAvg: lane(500, 0), team: { ...craft.team, you: null, yourShare: 0, yourReward: 0 } }
    const r = buildCutoffRecord({ ...base, craft: none, firstKeysPaid: true, keeper: true })
    expect(r.grossKey).toBe(0)
    expect(r.keeper).toBe('vulnerable')
    expect(r.protectionKey).toBe(0)
  })
})

describe('Arcade lane at the cutoff', () => {
  it('pays H2O and gold on the Arcade board curve', () => {
    const r = buildCutoffRecord({ ...base, firstKeysPaid: true, arcade: { rank: 3 } })
    const line = r.lines.find((l) => l.lane === 'arcade')
    expect(line?.key).toBe(0)
    expect(line?.h2o).toBeGreaterThan(0)
    expect(line?.gold).toBeGreaterThan(0)
    expect(buildCutoffRecord({ ...base, firstKeysPaid: true }).lines.some((l) => l.lane === 'arcade')).toBe(false)
  })
})


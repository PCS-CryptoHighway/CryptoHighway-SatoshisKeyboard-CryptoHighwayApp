// Demo values for numbers the design leaves open. Their info sheets label them as demo values.

export const DEMO = {
  starterPack: { usd: 10_000, gold: 300, h2o: 40 },
  firstStrike: {
    margin: 1_000,
    durationMs: 15_000,
    offerRingMs: 15_000,
    market: 'BTC',
    trial: { tier: 'paragon', plus: 30 },
    rewardGold: { win: 50, loss: 25 },
  },
  trial: {
    durationMs: 30 * 60_000,
    unlocks: [
      { tier: 'paragon', plus: 30, atMs: 0 },
      { tier: 'ancient', plus: 150, atMs: 10 * 60_000 },
      { tier: 'legendary', plus: 250, atMs: 20 * 60_000 },
    ],
  },
  arcade: { entryGold: 1, roundMs: 60_000, callLeadMs: 12_000, stakes: [10, 50, 100, 500], defaultStake: 100 },
  field: { playersLive: 3_000 },
  session: { keyTtlMs: 24 * 60 * 60_000 },
  cutoffUtcHour: 0,
} as const

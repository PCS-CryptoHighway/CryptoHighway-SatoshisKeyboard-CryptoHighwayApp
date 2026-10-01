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
    // From the guide, later: each trial keyboard comes back for five minutes, once a day.
    replayMs: 5 * 60_000,
    endWarnMs: 30_000,
    unlocks: [
      { tier: 'paragon', plus: 30, atMs: 0 },
      { tier: 'ancient', plus: 150, atMs: 10 * 60_000 },
      { tier: 'legendary', plus: 250, atMs: 20 * 60_000 },
    ],
  },
  arcade: { entryGold: 1, roundMs: 60_000, callLeadMs: 12_000, stakes: [10, 50, 100, 500], defaultStake: 100 },
  forge: {
    // KEYS curve calibrated so a player who is always in the top two reaches Primal Ancient Legendary in ~317 days.
    targetDaysToPal: 317,
    topTwoDailyKeys: 90,
    keysRatio: 1.00137,
    goldBase: 10,
    usdBase: 100,
    growth: 1.0025,
    chanceBps: { standard: 9_000, paragon: 7_500, ancient: 6_000, legendary: 5_000, 'ancient-legendary': 4_000, primal: 3_000, pal: 0 },
    transformChanceBps: 5_000,
    seedRotateEvery: 20,
    kit: { copy: 3, boost: 1 },
  },
  nft: { mintSol: 0.003, h2oUsd: 0.1, marginPct: 5, solUsdFallback: 150 },
  packs: { giftPackValueGold: 200 },
  // Craft lanes pay 625 KEYS a day each (design doc). Play pools and weekly or monthly KEYS are demo values.
  rewards: { playH2OPool: 1_000, playGoldPool: 500, arcadeH2OPool: 400, arcadeGoldPool: 250, manipH2OPool: 400, manipGoldPool: 250, lfaH2OPool: 400, lfaGoldPool: 250, mergeH2OPool: 400, mergeGoldPool: 250, arenaH2OPool: 400, arenaGoldPool: 250, weeklyPool: 1_250, monthlyPool: 2_500, keysUsd: 1 },
  // Daily Streak gold grows with the streak; the design leaves the amounts open.
  streak: { baseGold: 10, stepGold: 2, capGold: 60 },
  invite: { inviterGold: 100, inviteeGold: 100, joinAfterMs: 6_000, playAfterMs: 14_000 },
  gift: { expiryMs: 72 * 3_600_000, claimAfterMs: 9_000 },
  // Manipulation mode: a position costs 1 gold per 1x and no H2O (design doc). Margins, fees and schedules are demo values.
  manipulation: {
    margins: [100, 500, 1_000, 5_000],
    liquidationLossPct: 90,
    launchFeeGold: 20,
    devBuys: [0, 250, 1_000, 5_000],
    buys: [50, 250, 1_000, 5_000],
    vestPcts: [0, 10, 20, 50, 80],
    vestCliffDays: 7,
    vestDays: 30,
    feedWindowMs: 90 * 60_000,
  },
  seasons: { lengthDays: 60, championKeys: 5_000, disputeDays: 7 },
  field: { playersLive: 3_000 },
  session: { keyTtlMs: 24 * 60 * 60_000 },
  cutoffUtcHour: 0,
} as const

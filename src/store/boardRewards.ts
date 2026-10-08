// Board reward pools, lane by lane (DERSLER KARAR 76 b). The game server pays from `KULVARLAR`
// (Server sk-kesim/kesim.rules.ts); this is the same table, the one place the web reads a board reward from, and
// tests/w-tahta-odul.test.ts compares it with the Server's source (a difference is red). Next step (Server slice):
// the board row carries its own `reward` and this copy goes.
import { DEMO } from '@ch/sk-core/config/demo-params'
import { KEY_PER_KEYS } from '@ch/sk-core/core/format'
import { LANE_POOL_KEYS, laneReward } from '@ch/sk-core/rules/rewards'
import type { ServerLane } from '../api/sk'

export type LaneReward = { tip: 'keys'; pool: number } | { tip: 'h2o-gold'; h2oPool: number; goldPool: number }

const R = DEMO.rewards
export const BOARD_REWARDS: Readonly<Record<ServerLane, LaneReward>> = {
  tradeAvg: { tip: 'keys', pool: LANE_POOL_KEYS },
  account: { tip: 'keys', pool: LANE_POOL_KEYS },
  team: { tip: 'keys', pool: LANE_POOL_KEYS },
  play: { tip: 'h2o-gold', h2oPool: R.playH2OPool, goldPool: R.playGoldPool },
  arcade: { tip: 'h2o-gold', h2oPool: R.arcadeH2OPool, goldPool: R.arcadeGoldPool },
  manip: { tip: 'h2o-gold', h2oPool: R.manipH2OPool, goldPool: R.manipGoldPool },
  lfa: { tip: 'h2o-gold', h2oPool: R.lfaH2OPool, goldPool: R.lfaGoldPool },
  mergeFall: { tip: 'h2o-gold', h2oPool: R.mergeH2OPool, goldPool: R.mergeGoldPool },
  arena: { tip: 'h2o-gold', h2oPool: R.arenaH2OPool, goldPool: R.arenaGoldPool },
  weeklyTradeAvg: { tip: 'keys', pool: R.weeklyPool },
  weeklyAccount: { tip: 'keys', pool: R.weeklyPool },
  monthlyTradeAvg: { tip: 'keys', pool: R.monthlyPool },
  monthlyAccount: { tip: 'keys', pool: R.monthlyPool },
}

// A KEYS lane's pool and a Fun lane's H2O pool (0 when the lane pays the other way).
export const keysPool = (lane: ServerLane): number => {
  const r = BOARD_REWARDS[lane]
  return r.tip === 'keys' ? r.pool : 0
}
export const h2oPool = (lane: ServerLane): number => {
  const r = BOARD_REWARDS[lane]
  return r.tip === 'h2o-gold' ? r.h2oPool : 0
}

// What a rank on a lane pays, as the Server's cutoff line pays it (kesim.rules buildCutoffRecord): KEYS in key units;
// a Fun lane pays H2O AND gold, each rounded to cents (tests/w-tahta-odul.test.ts O4).
export type RankReward = { key: number; h2o: number; gold: number }
const cents = (n: number) => Math.round(n * 100) / 100
export const rankReward = (lane: ServerLane, rank: number): RankReward => {
  const r = BOARD_REWARDS[lane]
  if (r.tip === 'keys') return { key: Math.round(laneReward(rank, r.pool) * KEY_PER_KEYS), h2o: 0, gold: 0 }
  return { key: 0, h2o: cents(laneReward(rank, r.h2oPool)), gold: cents(laneReward(rank, r.goldPool)) }
}

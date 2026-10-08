// Red anchor (W-tr-lfk-odul part 2): no lane table yet; the screens keep their own pools.
import type { ServerLane } from '../api/sk'

export type LaneReward = { tip: 'keys'; pool: number } | { tip: 'h2o-gold'; h2oPool: number; goldPool: number }
export const BOARD_REWARDS = {} as Readonly<Record<ServerLane, LaneReward>>

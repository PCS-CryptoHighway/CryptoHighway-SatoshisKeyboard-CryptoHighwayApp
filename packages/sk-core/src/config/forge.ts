import { calibrateKeysFirst, type ForgeParams } from '../rules/forge'
import { DEMO } from './demo-params'

const f = DEMO.forge

export const FORGE_PARAMS: ForgeParams = {
  keysFirst: calibrateKeysFirst(f.targetDaysToPal, f.topTwoDailyKeys, f.keysRatio),
  keysRatio: f.keysRatio,
  goldBase: f.goldBase,
  usdBase: f.usdBase,
  growth: f.growth,
  chanceBps: f.chanceBps,
  transformChanceBps: f.transformChanceBps,
}

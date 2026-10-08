// A board rank's reward as one line (Leaderboards, Arcade).
import { fmtAmount, fmtKeys } from '@ch/sk-core/core/format'
import { currentLang } from '../i18n/lang'
import type { RankReward } from '../store/boardRewards'

export const boardRewardText = (r: RankReward): string => {
  if (r.key > 0) return fmtKeys(r.key, currentLang(), 2)
  return r.h2o > 0 ? `${fmtAmount(r.h2o, currentLang(), 1)} H2O` : ''
}

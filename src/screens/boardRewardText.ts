// A board rank's reward as one line (Leaderboards rows and the player's own place, the Arcade board): KEYS, or a Fun
// lane's H2O and gold together, the two the Server pays (store/boardRewards.ts rankReward).
import { fmtAmount, fmtKeys } from '@ch/sk-core/core/format'
import { t } from '../i18n'
import { currentLang } from '../i18n/lang'
import type { RankReward } from '../store/boardRewards'

export const boardRewardText = (r: RankReward): string => {
  if (r.key > 0) return fmtKeys(r.key, currentLang(), 2)
  if (r.h2o <= 0 && r.gold <= 0) return ''
  return t('common:reward.h2oGold', { h2o: fmtAmount(r.h2o, currentLang(), 2), gold: fmtAmount(r.gold, currentLang(), 2) })
}

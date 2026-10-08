// A board rank's reward as one line (Leaderboards rows and the player's own place, the Arcade board): KEYS, or a Fun
// lane's H2O and gold together, the two the Server pays (store/boardRewards.ts rankReward). The lines are the Server's
// `boards` / `kesimKayit` groups (Blok 112), the same the cutoff record draws.
import { fmtAmount, fmtKeys } from '@ch/sk-core/core/format'
import { t } from '../i18n'
import { currentLang } from '../i18n/lang'
import type { RankReward } from '../store/boardRewards'

export const boardRewardText = (r: RankReward): string => {
  if (r.key > 0) return fmtKeys(r.key, currentLang())
  if (r.h2o <= 0 && r.gold <= 0) return ''
  return t('boards:odul.h2oGold', { p1: fmtAmount(r.h2o, currentLang(), 2), p2: fmtAmount(r.gold, currentLang(), 2) })
}

// The same reward as stacked lines, for a narrow row (the Arcade board at phone width keeps the handle's room).
export const boardRewardLines = (r: RankReward): string[] => {
  if (r.key > 0) return [fmtKeys(r.key, currentLang())]
  if (r.h2o <= 0 && r.gold <= 0) return []
  return [t('kesimKayit:h2oDeger', { p1: fmtAmount(r.h2o, currentLang(), 2) }), t('kesimKayit:goldDeger', { p1: fmtAmount(r.gold, currentLang(), 2) })]
}

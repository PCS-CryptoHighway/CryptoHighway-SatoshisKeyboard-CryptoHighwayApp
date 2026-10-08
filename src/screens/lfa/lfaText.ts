// LFK item text in the page language (W-tr-lfk-odul). sk-core keeps the rules and numbers; its English tables
// (`LFA_BASES` labels and power sentences, `LFA_AFFIXES` labels, `RARITY_LABEL`) are not drawn: the words come from
// the catalog, as on iOS (`SKLfkMetin.t("lfk.base.lens.passive")`). Item and power names stay as they are (game names,
// English in every language, iOS too). A server item whose base or affix this build does not know keeps the
// server's own label.
import { LFA_AFFIXES, LFA_BASE_BY_ID } from '@ch/sk-core/rules/lfa'
import type { Rarity } from '@ch/sk-core/rules/cosmetics'
import { t } from '../../i18n'
import { currentLang } from '../../i18n/lang'
import { fmtInt, fmtPercent } from '@ch/sk-core/core/format'

const isBase = (id: string) => id in LFA_BASE_BY_ID
const isAffix = (id: string) => id in LFA_AFFIXES

export const passiveLabel = (baseId: string, fallback: string): string => (isBase(baseId) ? t(`lfk:base.${baseId}.passive`) : fallback)
export const affixLabel = (affix: string, fallback: string): string => (isAffix(affix) ? t(`lfk:affix.${affix}`) : fallback)
export const activeDescribe = (baseId: string): string => (isBase(baseId) ? t(`lfk:base.${baseId}.describe`) : '')
export const rarityLabel = (r: Rarity): string => t(`common:rarity.${r}`)

// "+6% drop chance" / "+80 ms combo window".
export const statLine = (unit: string, value: number, label: string): string =>
  `${unit === 'ms' ? `+${fmtInt(value, currentLang())} ms` : `+${fmtPercent(value, currentLang(), { min: 0, max: 2 })}`} ${label}`

type Stat = { label: string; unit: string; value: number }
type ServerItemText = { baseId: string; affix: string; passive: Stat; secondary: Stat }

// A server item's passive line (named by its base) and secondary line (named by its affix).
export const serverPassiveText = ({ baseId, passive: s }: ServerItemText): string => statLine(s.unit, s.value, passiveLabel(baseId, s.label))
export const serverSecondaryText = ({ affix, secondary: s }: ServerItemText): string => statLine(s.unit, s.value, affixLabel(affix, s.label))

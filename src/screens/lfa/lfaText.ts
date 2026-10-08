// Red anchor (W-tr-lfk-odul): today's behaviour — sk-core's English tables, whatever the page language.
import { LFA_AFFIXES, LFA_BASE_BY_ID } from '@ch/sk-core/rules/lfa'
import { RARITY_LABEL, type Rarity } from '@ch/sk-core/rules/cosmetics'

const isBase = (id: string): id is keyof typeof LFA_BASE_BY_ID => id in LFA_BASE_BY_ID
const isAffix = (id: string): id is keyof typeof LFA_AFFIXES => id in LFA_AFFIXES
export const passiveLabel = (baseId: string, fallback: string) => (isBase(baseId) ? LFA_BASE_BY_ID[baseId].passive.label : fallback)
export const affixLabel = (affix: string, fallback: string) => (isAffix(affix) ? LFA_AFFIXES[affix].label : fallback)
export const activeDescribe = (baseId: string) => (isBase(baseId) ? LFA_BASE_BY_ID[baseId].active.describe : '')
export const rarityLabel = (r: Rarity) => RARITY_LABEL[r]
type Stat = { label: string; unit: string; value: number }
export const serverStatText = (it: { passive: Stat; secondary: Stat }, which: 'passive' | 'secondary') => `+${it[which].value} ${it[which].label}`

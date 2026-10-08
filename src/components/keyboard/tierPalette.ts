import type { Tier } from '@ch/sk-core/rules/keyboard'
import { TIER_COLORS } from '../../theme/tiers'
import { t } from '../../i18n'
import type { Lang } from '../../i18n/lang'

// One silhouette for every tier. Only material and light change: the returning power shows as light.
// What each look is, in words, is a catalog line (`forge:tier.look.<tier>`, Blok 112): the Forge ladder, the Inventory
// card, the trial ceremony and the art's accessible name draw it through tierLookLine.

export type TierLook = {
  caseTop: string
  caseBottom: string
  caseEdge: string
  cap: string
  capEdge: string
  dish: string
  legend: string
  glow: string
  glowBase: number
}

// The one Satoshi's Keyboard: nothing leaks any more, the whole case holds the light.
export const LEGEND_LOOK: TierLook = {
  ...TIER_COLORS.legend,
  glowBase: 0.85,
}

export const TIER_LOOK: Record<Tier, TierLook> = {
  standard: {
    ...TIER_COLORS.standard,
    glowBase: 0,
  },
  paragon: {
    ...TIER_COLORS.paragon,
    glowBase: 0.25,
  },
  ancient: {
    ...TIER_COLORS.ancient,
    glowBase: 0.42,
  },
  legendary: {
    ...TIER_COLORS.legendary,
    glowBase: 0.34,
  },
  'ancient-legendary': {
    ...TIER_COLORS['ancient-legendary'],
    glowBase: 0.58,
  },
  primal: {
    ...TIER_COLORS.primal,
    glowBase: 0.36,
  },
  pal: {
    ...TIER_COLORS.pal,
    glowBase: 0.72,
  },
}

// The tier's look in words, in the page language (or `lng`: the art's accessible name stays English with its lang="en").
export const tierLookLine = (tier: Tier | 'legend', lng?: Lang): string => t(`forge:tier.look.${tier}`, lng ? { lng } : undefined)

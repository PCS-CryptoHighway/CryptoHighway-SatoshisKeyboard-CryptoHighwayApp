import type { Tier } from '@ch/sk-core/rules/keyboard'
import { TIER_COLORS } from '../../theme/tiers'

// One silhouette for every tier. Only material and light change: the returning power shows as light.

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
  describe: string
}

// The one Satoshi's Keyboard: nothing leaks any more, the whole case holds the light.
export const LEGEND_LOOK: TierLook = {
  ...TIER_COLORS.legend,
  glowBase: 0.85, describe: 'Whole again: gold light under every key, and a slow beam crossing the case.',
}

export const TIER_LOOK: Record<Tier, TierLook> = {
  standard: {
    ...TIER_COLORS.standard,
    glowBase: 0, describe: 'Faded plastic, no light.',
  },
  paragon: {
    ...TIER_COLORS.paragon,
    glowBase: 0.25, describe: 'A metal edge and a faint amber glow between the keys.',
  },
  ancient: {
    ...TIER_COLORS.ancient,
    glowBase: 0.42, describe: 'Worn dark metal with a steady light.',
  },
  legendary: {
    ...TIER_COLORS.legendary,
    glowBase: 0.34, describe: 'Lines of code engraved in the metal; the light reads out of the lines.',
  },
  'ancient-legendary': {
    ...TIER_COLORS['ancient-legendary'],
    glowBase: 0.58, describe: 'The same lines set into dark metal, with steady, strong light from the grooves.',
  },
  primal: {
    ...TIER_COLORS.primal,
    glowBase: 0.36, describe: 'Light pulsing like a heartbeat through the cracks.',
  },
  pal: {
    ...TIER_COLORS.pal,
    glowBase: 0.72, describe: 'It can barely hold what is inside; embers leak from every seam.',
  },
}

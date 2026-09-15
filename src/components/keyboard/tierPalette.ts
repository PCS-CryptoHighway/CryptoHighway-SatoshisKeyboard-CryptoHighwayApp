import type { Tier } from '../../sim/keyboard'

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
  caseTop: '#1b1406', caseBottom: '#0b0803', caseEdge: '#ffd27a', cap: '#15100a', capEdge: '#ffb000', dish: '#1f170b', legend: '#fff1c9',
  glow: '#ffc233', glowBase: 0.85, describe: 'Whole again: gold light under every key, and a slow beam crossing the case.',
}

export const TIER_LOOK: Record<Tier, TierLook> = {
  standard: {
    caseTop: '#2c2822', caseBottom: '#1f1c18', caseEdge: '#3a352d', cap: '#3b362e', capEdge: '#2a2620', dish: '#433d34', legend: '#6b6255',
    glow: '#ffb000', glowBase: 0, describe: 'Faded plastic, no light.',
  },
  paragon: {
    caseTop: '#2f2a24', caseBottom: '#1c1915', caseEdge: '#b3a07a', cap: '#342f29', capEdge: '#6f624a', dish: '#3c362f', legend: '#a08b62',
    glow: '#ffb000', glowBase: 0.25, describe: 'A metal edge and a faint amber glow between the keys.',
  },
  ancient: {
    caseTop: '#24262a', caseBottom: '#121315', caseEdge: '#5b5e63', cap: '#26282c', capEdge: '#45484d', dish: '#2e3034', legend: '#e8c27a',
    glow: '#ffc766', glowBase: 0.42, describe: 'Worn dark metal with a steady light.',
  },
  legendary: {
    caseTop: '#2c2924', caseBottom: '#17140f', caseEdge: '#8c7446', cap: '#2a2620', capEdge: '#6e5a36', dish: '#332d24', legend: '#ffcf70',
    glow: '#ffb000', glowBase: 0.34, describe: 'Lines of code engraved in the metal; the light reads out of the lines.',
  },
  'ancient-legendary': {
    caseTop: '#161615', caseBottom: '#0b0b0a', caseEdge: '#6b5a38', cap: '#1b1a18', capEdge: '#4d4130', dish: '#22201c', legend: '#ffd98f',
    glow: '#ffbe3d', glowBase: 0.58, describe: 'The same lines set into dark metal, with steady, strong light from the grooves.',
  },
  primal: {
    caseTop: '#1c130e', caseBottom: '#0e0907', caseEdge: '#7a3a1c', cap: '#20160f', capEdge: '#5c2f18', dish: '#281b12', legend: '#ff9a4d',
    glow: '#ff7a1f', glowBase: 0.36, describe: 'Light pulsing like a heartbeat through the cracks.',
  },
  pal: {
    caseTop: '#140c08', caseBottom: '#070403', caseEdge: '#ff5a1f', cap: '#1a0f09', capEdge: '#a8431a', dish: '#231208', legend: '#ffd27a',
    glow: '#ff5a1f', glowBase: 0.72, describe: 'It can barely hold what is inside; embers leak from every seam.',
  },
}

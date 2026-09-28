import type { Tier } from '../sim/keyboard'
import { THEME, type ThemeId } from './theme'

// Keyboard materials per theme. One silhouette for every tier; only material and light change.
// 'amber' is the prototype byte for byte. 'ch' keeps each value's lightness and moves the metal
// to navy-teal (hue 200): mint light for the plain tiers, gold heartbeat in Primal's cracks,
// fire at PAL's seams, gold for the one Satoshi's Keyboard.

export type TierColors = {
  caseTop: string
  caseBottom: string
  caseEdge: string
  cap: string
  capEdge: string
  dish: string
  legend: string
  glow: string
}

export type TierColorSet = Record<Tier | 'legend', TierColors>

export const TIER_COLORS_BY_THEME: Record<ThemeId, TierColorSet> = {
  ch: {
    standard: { caseTop: '#20292e', caseBottom: '#171d20', caseEdge: '#2a373d', cap: '#2b383e', capEdge: '#1e272c', dish: '#313f46', legend: '#4f6671', glow: '#2DD4A8' },
    paragon: { caseTop: '#222c31', caseBottom: '#141a1d', caseEdge: '#77a1b6', cap: '#263137', capEdge: '#486371', dish: '#2c393f', legend: '#5f9ea3', glow: '#2DD4A8' },
    ancient: { caseTop: '#20292e', caseBottom: '#101517', caseEdge: '#4e6570', cap: '#222b30', capEdge: '#3c4d56', dish: '#28343a', legend: '#8ce7cf', glow: '#5fe3bf' },
    legendary: { caseTop: '#212a2f', caseBottom: '#0f1417', caseEdge: '#427690', cap: '#1e272c', capEdge: '#335c71', dish: '#232e34', legend: '#7fe9cb', glow: '#2DD4A8' },
    'ancient-legendary': { caseTop: '#121719', caseBottom: '#090b0c', caseEdge: '#355b6e', cap: '#151b1e', capEdge: '#2f444e', dish: '#192125', legend: '#a6f0da', glow: '#3ee0b4' },
    primal: { caseTop: '#0d181d', caseBottom: '#070c0e', caseEdge: '#2c556b', cap: '#0e1b21', capEdge: '#224252', dish: '#112129', legend: '#ffd98a', glow: '#FFC24B' },
    pal: { caseTop: '#081014', caseBottom: '#030607', caseEdge: '#ff8a3d', cap: '#0a1419', capEdge: '#a8562a', dish: '#0c191f', legend: '#ffd2a8', glow: '#ff8a3d' },
    legend: { caseTop: '#0a1317', caseBottom: '#04080a', caseEdge: '#ffe3a3', cap: '#0b2130', capEdge: '#FFC24B', dish: '#0c181e', legend: '#fff4d6', glow: '#FFC24B' },
  },
  amber: {
    standard: { caseTop: '#2c2822', caseBottom: '#1f1c18', caseEdge: '#3a352d', cap: '#3b362e', capEdge: '#2a2620', dish: '#433d34', legend: '#6b6255', glow: '#ffb000' },
    paragon: { caseTop: '#2f2a24', caseBottom: '#1c1915', caseEdge: '#b3a07a', cap: '#342f29', capEdge: '#6f624a', dish: '#3c362f', legend: '#a08b62', glow: '#ffb000' },
    ancient: { caseTop: '#24262a', caseBottom: '#121315', caseEdge: '#5b5e63', cap: '#26282c', capEdge: '#45484d', dish: '#2e3034', legend: '#e8c27a', glow: '#ffc766' },
    legendary: { caseTop: '#2c2924', caseBottom: '#17140f', caseEdge: '#8c7446', cap: '#2a2620', capEdge: '#6e5a36', dish: '#332d24', legend: '#ffcf70', glow: '#ffb000' },
    'ancient-legendary': { caseTop: '#161615', caseBottom: '#0b0b0a', caseEdge: '#6b5a38', cap: '#1b1a18', capEdge: '#4d4130', dish: '#22201c', legend: '#ffd98f', glow: '#ffbe3d' },
    primal: { caseTop: '#1c130e', caseBottom: '#0e0907', caseEdge: '#7a3a1c', cap: '#20160f', capEdge: '#5c2f18', dish: '#281b12', legend: '#ff9a4d', glow: '#ff7a1f' },
    pal: { caseTop: '#140c08', caseBottom: '#070403', caseEdge: '#ff5a1f', cap: '#1a0f09', capEdge: '#a8431a', dish: '#231208', legend: '#ffd27a', glow: '#ff5a1f' },
    legend: { caseTop: '#1b1406', caseBottom: '#0b0803', caseEdge: '#ffd27a', cap: '#15100a', capEdge: '#ffb000', dish: '#1f170b', legend: '#fff1c9', glow: '#ffc233' },
  },
}

export const TIER_COLORS: TierColorSet = TIER_COLORS_BY_THEME[THEME]

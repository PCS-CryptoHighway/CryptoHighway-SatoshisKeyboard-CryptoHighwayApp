// The keyboard ladder from the design doc. Leverage is equipment: the equipped keyboard fixes it.
// Each + adds 0.1x. At the end of a band no + is pressed; the keyboard transforms into the next tier,
// the transformation adds no leverage and the counter resets (Ancient +1 is 10.1x).

import { fmtLeverageText, type MoneyLang } from '../core/format'

export type Tier = 'standard' | 'paragon' | 'ancient' | 'legendary' | 'ancient-legendary' | 'primal' | 'pal'

export type TierBand = { id: Tier; name: string; from: number; to: number; levels: number }

export const TIERS: readonly TierBand[] = [
  { id: 'standard', name: 'Standard', from: 1, to: 2, levels: 10 },
  { id: 'paragon', name: 'Paragon', from: 2, to: 10, levels: 80 },
  { id: 'ancient', name: 'Ancient', from: 10, to: 25, levels: 150 },
  { id: 'legendary', name: 'Legendary', from: 25, to: 50, levels: 250 },
  { id: 'ancient-legendary', name: 'Ancient Legendary', from: 50, to: 125, levels: 750 },
  { id: 'primal', name: 'Primal', from: 125, to: 250, levels: 1_250 },
  { id: 'pal', name: 'Primal Ancient Legendary', from: 250, to: 250, levels: 0 },
]

export const TIER_BY_ID = Object.fromEntries(TIERS.map((t) => [t.id, t])) as Record<Tier, TierBand>

// 1x to 250x in 0.1x steps.
export const TOTAL_LEVELS = TIERS.reduce((n, t) => n + t.levels, 0)

// Every level and transformation from the Paragon transformation to the PAL transformation costs KEYS.
export const KEYS_STEPS = TIERS.filter((t) => t.id !== 'standard').reduce((n, t) => n + t.levels, 0) + (TIERS.length - 1)

export function leverageOf(tier: Tier, plus: number): number {
  return Math.round((TIER_BY_ID[tier].from + 0.1 * plus) * 10) / 10
}

export function tierName(tier: Tier): string {
  return TIER_BY_ID[tier].name
}

// No abbreviations on screen.
export function keyboardName(tier: Tier, plus: number): string {
  return tier === 'pal' ? "Satoshi's Keyboard Primal Ancient Legendary" : `Satoshi's Keyboard ${tierName(tier)} +${plus}`
}

// The one Satoshi's Keyboard carries no suffix at all.
export function displayName(kb: { tier: Tier; plus: number; legend?: boolean }): string {
  return kb.legend ? "Satoshi's Keyboard" : keyboardName(kb.tier, kb.plus)
}

export function nextTier(tier: Tier): Tier | null {
  const i = TIERS.findIndex((t) => t.id === tier)
  return i >= 0 && i < TIERS.length - 1 ? TIERS[i + 1].id : null
}

// Mode names are Fun and Ranked in the product (decision v19). The prototype
// said 'play' and 'craft'; the numbers did not change, the name did. Values
// in already-stored records are converted by store.ts's migration (version 4).
export type Mode = 'fun' | 'ranked'

// One battery is one position. Play: leverage × 1 gold. Craft: leverage × 1 gold + leverage × 1 H2O.
export function batteryCost(mode: Mode, leverage: number): { gold: number; h2o: number } {
  return { gold: leverage, h2o: mode === 'ranked' ? leverage : 0 }
}

// KARAR 62: EN 1.0x · TR 1,0x (one decimal, small ASCII x after the number) — core/format fmtLeverageText.
export function fmtLeverage(x: number, lang: MoneyLang): string {
  return fmtLeverageText(x, lang, 1)
}

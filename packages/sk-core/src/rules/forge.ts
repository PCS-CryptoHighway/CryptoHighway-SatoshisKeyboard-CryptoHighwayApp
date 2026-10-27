import { KEY_PER_KEYS } from '../core/format'
import { TIERS, TIER_BY_ID, tierName, type Tier } from './keyboard'

// Forge: gold + virtual $ + the same item (or a Copy Scroll) + a Boost Scroll = 100% success.
// Without a Boost Scroll the chance drops. On failure the item never burns; only materials and costs go.
// Standard's 10 levels need no KEYS. From the Paragon transformation on, every step also costs KEYS,
// each step a fixed ratio more than the one before.

export type ForgeItemKind = 'keyboard' | 'master'
export type Forgeable = { tier: Tier; plus: number }

export type ForgeStep =
  | { type: 'level'; from: Forgeable; to: Forgeable; index: number }
  | { type: 'transform'; from: Forgeable; to: Forgeable; index: number }
  | { type: 'max' }

export type ForgeParams = {
  keysFirst: number
  keysRatio: number
  goldBase: number
  usdBase: number
  growth: number
  chanceBps: Record<Tier, number>
  transformChanceBps: number
}

export const STANDARD_STEPS = TIER_BY_ID.standard.levels

const tierIndex = (tier: Tier) => TIERS.findIndex((t) => t.id === tier)

// Levels gained since Standard +0. A transformation keeps the level: Standard +10 and Paragon +0 are both 10.
export function globalLevel(item: Forgeable): number {
  let n = 0
  for (const t of TIERS) {
    if (t.id === item.tier) return n + item.plus
    n += t.levels
  }
  return n
}

// Steps already taken: every level plus every transformation.
export function stepsTaken(item: Forgeable): number {
  return globalLevel(item) + tierIndex(item.tier)
}

export const TOTAL_STEPS = stepsTaken({ tier: 'pal', plus: 0 })

export function nextStep(item: Forgeable): ForgeStep {
  if (item.tier === 'pal') return { type: 'max' }
  const index = stepsTaken(item)
  if (item.plus < TIER_BY_ID[item.tier].levels) return { type: 'level', from: item, to: { tier: item.tier, plus: item.plus + 1 }, index }
  return { type: 'transform', from: item, to: { tier: TIERS[tierIndex(item.tier) + 1].id, plus: 0 }, index }
}

// Sum of the KEYS curve over every KEYS step, as a multiple of the first step.
function keysCurveMultiple(ratio: number): number {
  const n = TOTAL_STEPS - STANDARD_STEPS
  return (Math.pow(ratio, n) - 1) / (ratio - 1)
}

// First-step KEYS so that keyboard plus Master (two full curves) take targetDays at dailyKeys.
export function calibrateKeysFirst(targetDays: number, dailyKeys: number, ratio: number): number {
  return (targetDays * dailyKeys) / (2 * keysCurveMultiple(ratio))
}

export type StepCost = { gold: number; usd: number; key: number }

export function stepCost(step: ForgeStep, p: ForgeParams): StepCost {
  if (step.type === 'max') return { gold: 0, usd: 0, key: 0 }
  const keys = step.index >= STANDARD_STEPS ? p.keysFirst * Math.pow(p.keysRatio, step.index - STANDARD_STEPS) : 0
  return {
    gold: Math.round(p.goldBase * Math.pow(p.growth, step.index)),
    usd: Math.round(p.usdBase * Math.pow(p.growth, step.index)),
    key: Math.round(keys * KEY_PER_KEYS),
  }
}

// Success chance in basis points. A Boost Scroll makes it certain.
export function chanceBps(step: ForgeStep, p: ForgeParams, boost: boolean): number {
  if (step.type === 'max') return 0
  if (boost) return 10_000
  return step.type === 'transform' ? p.transformChanceBps : p.chanceBps[step.from.tier]
}

// Quantum Reforge Master: no item levels above the Master's level, and no tier above the Master's tier.
// The Master cap as a code (the Server's engel.rules MASTER_* codes, same rule): a client words it in its own language.
export type CapBlocker = { code: 'MASTER_MISSING' } | { code: 'MASTER_LEVEL'; level: number } | { code: 'MASTER_TIER'; tier: Tier }

export function capBlocker(kind: ForgeItemKind, step: ForgeStep, master: Forgeable | null): CapBlocker | null {
  if (kind === 'master' || step.type === 'max') return null
  if (!master) return { code: 'MASTER_MISSING' }
  if (step.type === 'level' && globalLevel(step.to) > globalLevel(master)) return { code: 'MASTER_LEVEL', level: globalLevel(master) }
  if (step.type === 'transform' && tierIndex(master.tier) < tierIndex(step.to.tier)) return { code: 'MASTER_TIER', tier: step.to.tier }
  return null
}

export function capProblem(kind: ForgeItemKind, step: ForgeStep, master: Forgeable | null): string | null {
  const b = capBlocker(kind, step, master)
  if (!b) return null
  if (b.code === 'MASTER_MISSING') return 'You need a Quantum Reforge Master to reforge.'
  if (b.code === 'MASTER_LEVEL') return `Your Master is at level ${b.level}. Reforge the Master first: no item goes above its level, so strike the Master, then the item.`
  return `A ${tierName(b.tier)} keyboard needs a ${tierName(b.tier)} Master first.`
}

// KEYS to take one item from the Paragon transformation to Primal Ancient Legendary.
export function keysForFullCurve(p: ForgeParams): number {
  return p.keysFirst * keysCurveMultiple(p.keysRatio)
}

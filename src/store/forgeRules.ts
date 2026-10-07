import { DEMO } from '@ch/sk-core/config/demo-params'
import { FORGE_PARAMS } from '@ch/sk-core/config/forge'
import { fmtAmount, fmtKeys } from '@ch/sk-core/core/format'
import { capProblem, chanceBps, nextStep, stepCost, type ForgeItemKind, type ForgeStep, type StepCost } from '@ch/sk-core/rules/forge'
import { mintCostH2O } from '@ch/sk-core/rules/nft'
import type { Position } from '@ch/sk-core/rules/perps'
import type { Balances, Keyboard, Master, Scrolls } from './store'

export type ForgeArgs = { kind: ForgeItemKind; id: string; boost: boolean; material: 'copy' | string; solUsd: number }

type Snapshot = { keyboards: Keyboard[]; masters: Master[]; scrolls: Scrolls; balances: Balances; positions: Position[] }

export type ForgePreview = {
  item: Keyboard | Master | null
  step: ForgeStep | null
  cost: StepCost
  chance: number
  minting: boolean
  mintH2O: number
  duplicate: Keyboard | null
  problem: string | null
}

const NO_COST: StepCost = { gold: 0, usd: 0, key: 0 }

// Everything the forge checks before a strike. The screen shows it; the store enforces it.
export function previewForge(s: Snapshot, a: ForgeArgs): ForgePreview {
  const item = (a.kind === 'keyboard' ? s.keyboards.find((k) => k.id === a.id) : s.masters.find((m) => m.id === a.id)) ?? null
  const base: ForgePreview = { item, step: null, cost: NO_COST, chance: 0, minting: false, mintH2O: 0, duplicate: null, problem: null }
  if (!item) return { ...base, problem: 'Pick an item to forge.' }
  if ('trialEndsAt' in item && item.trialEndsAt != null) return { ...base, problem: 'Trial keyboards can’t be forged.' }
  const step = nextStep(item)
  if (step.type === 'max') return { ...base, step, problem: 'Primal Ancient Legendary is the top of the ladder.' }

  const cost = stepCost(step, FORGE_PARAMS)
  const chance = chanceBps(step, FORGE_PARAMS, a.boost)
  const minting = step.type === 'transform' && step.to.tier === 'paragon' && !item.nft
  const mintH2O = minting ? mintCostH2O(DEMO.nft.mintSol, a.solUsd, DEMO.nft.h2oUsd, DEMO.nft.marginPct) : 0
  const duplicate =
    a.material === 'copy' ? null : (s.keyboards.find((k) => k.id === a.material && k.id !== a.id && k.tier === item.tier && k.plus === item.plus && k.trialEndsAt == null) ?? null)

  const problem =
    capProblem(a.kind, step, s.masters[0] ?? null) ??
    (a.boost && s.scrolls.boost + s.scrolls.boostNft < 1 ? 'No Boost Scroll left. Open a Scroll Pack or forge without one.' : null) ??
    (a.material === 'copy' && s.scrolls.copy + s.scrolls.copyNft < 1 ? 'No Copy Scroll left. Use an identical item or open a Scroll Pack.' : null) ??
    (a.material !== 'copy' && !duplicate ? 'That item isn’t an identical copy.' : null) ??
    (duplicate && s.positions.some((p) => p.keyboardId === duplicate.id) ? 'That copy carries an open position.' : null) ??
    (s.balances.gold + 1e-9 < cost.gold ? `This step needs ${fmtAmount(cost.gold, 'en')} gold.` : null) ??
    (s.balances.usd + 1e-9 < cost.usd ? `This step needs $${fmtAmount(cost.usd, 'en')} in virtual dollars.` : null) ??
    (s.balances.key < cost.key ? `This step needs ${fmtKeys(cost.key, 'en', 4)}.` : null) ??
    (s.balances.h2o + 1e-9 < mintH2O ? `Minting the Core NFT needs ${fmtAmount(mintH2O, 'en', 1)} H2O.` : null)

  return { item, step, cost, chance, minting, mintH2O, duplicate, problem }
}
